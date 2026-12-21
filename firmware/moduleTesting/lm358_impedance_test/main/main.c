/**
 * @file main.c
 * @brief Standalone bench test for LM358N (DIP-8, non-inverting) + 10 Ohm
 *        low-side shunt impedance estimation on ESP32-S3.
 *
 * Circuit summary (low-side non-inverting amplifier):
 *   +35 V DC PSU -> R_load (dummy skin) -> 10 Ohm shunt -> Common GND
 *   LM358N (DIP-8):
 *     Pin 8 (VCC)  -> ESP32-S3 5V (gives clean ~0 - 3.4 V output swing)
 *     Pin 4 (GND)  -> Common GND
 *     Pin 3 (IN1+) -> Top leg of 10 Ohm shunt
 *     Pin 2 (IN1-) -> Junction of Rf (33 kOhm to Pin 1) and Rg (10 kOhm to GND)
 *     Pin 1 (OUT1) -> ESP32-S3 GPIO1 (ADC1_CH0) [optional 1 kOhm series resistor]
 *     Unused Op-Amp B: Pin 5 (IN2+) -> GND, Pin 6 (IN2-) -> Pin 7 (OUT2)
 *
 *   Gain G = 1 + (Rf / Rg) = 1 + (33k / 10k) = 4.3 V/V
 *   Sensitivity = R_shunt * G = 10 Ohm * 4.3 = 43.0 mV/mA
 *
 * Interactive monitor commands (type in `idf.py monitor` and press Enter):
 *   v <volts>  Set exact DMM-measured PSU voltage (e.g. "v 34.92")
 *   g <gain>   Set op-amp gain G = 1 + Rf/Rg if using other resistors (e.g. "g 3.2")
 *   s <ohms>   Set shunt resistance if not 10.0 Ohm (e.g. "s 10.0")
 *   z          Capture current ADC reading as zero-current offset (PSU OFF)
 *   r          Reset zero-current offset back to 0.0 mV
 *   h          Print command help
 */

#include <ctype.h>
#include <math.h>
#include <stdbool.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "esp_adc/adc_cali.h"
#include "esp_adc/adc_cali_scheme.h"
#include "esp_adc/adc_oneshot.h"
#include "esp_check.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"

/* ========================================================================== */
/* Hardware & Measurement Configuration                                       */
/* ========================================================================== */

#define TEST_ADC_UNIT               ADC_UNIT_1
#define TEST_ADC_CHANNEL            ADC_CHANNEL_0      /* GPIO1 on ESP32-S3 (PIN_SHUNT_CURR_ADC) */
#define TEST_ADC_ATTEN              ADC_ATTEN_DB_12    /* Full ~0-3100 mV calibrated range */
#define TEST_ADC_BITWIDTH           ADC_BITWIDTH_12

#define DEFAULT_SHUNT_OHM           (10.0f)            /* 10 Ohm low-side shunt (much better SNR for LM358N) */
#define AMP_RF_OHM                  (33000.0f)         /* Feedback resistor Pin 1 -> Pin 2 */
#define AMP_RG_OHM                  (10000.0f)         /* Ground resistor Pin 2 -> GND */
#define DEFAULT_AMP_GAIN_VV         (1.0f + (AMP_RF_OHM / AMP_RG_OHM)) /* 4.3 V/V */

#define DEFAULT_HV_VOLTS            (35.0f)            /* Initial bench PSU voltage (V) */
#define ADC_OVERSAMPLE_COUNT        (64)               /* Samples averaged per reading */
#define MEAS_PERIOD_MS              (500)              /* Print cadence (ms) */

#define OPEN_CIRCUIT_CURR_MA        (0.5f)             /* Below 0.5 mA -> treat as open load */
#define ADC_SATURATED_MV            (3050.0f)          /* Near ESP32-S3 DB_12 linear ceiling */

static const char *TAG = "lm358_test";

/* Shared runtime parameters (guarded by s_state_mutex) */
static SemaphoreHandle_t s_state_mutex = NULL;
static float s_hv_volts = DEFAULT_HV_VOLTS;
static float s_shunt_ohm = DEFAULT_SHUNT_OHM;
static float s_amp_gain = DEFAULT_AMP_GAIN_VV;
static float s_zero_offset_mv = 0.0f;
static float s_last_adc_mv = 0.0f;

static bool adc_calibration_init(adc_unit_t unit,
                                 adc_channel_t channel,
                                 adc_atten_t atten,
                                 adc_bitwidth_t bitwidth,
                                 adc_cali_handle_t *out_handle)
{
    adc_cali_handle_t handle = NULL;
    esp_err_t ret = ESP_FAIL;
    bool calibrated = false;

#if ADC_CALI_SCHEME_CURVE_FITTING_SUPPORTED
    if (!calibrated) {
        adc_cali_curve_fitting_config_t cali_cfg = {
            .unit_id = unit,
            .chan = channel,
            .atten = atten,
            .bitwidth = bitwidth,
        };
        ret = adc_cali_create_scheme_curve_fitting(&cali_cfg, &handle);
        if (ret == ESP_OK) {
            calibrated = true;
            ESP_LOGI(TAG, "ADC calibration: curve fitting enabled");
        }
    }
#endif

#if ADC_CALI_SCHEME_LINE_FITTING_SUPPORTED
    if (!calibrated) {
        adc_cali_line_fitting_config_t cali_cfg = {
            .unit_id = unit,
            .atten = atten,
            .bitwidth = bitwidth,
        };
        ret = adc_cali_create_scheme_line_fitting(&cali_cfg, &handle);
        if (ret == ESP_OK) {
            calibrated = true;
            ESP_LOGI(TAG, "ADC calibration: line fitting enabled");
        }
    }
#endif

    if (!calibrated) {
        ESP_LOGW(TAG, "ADC eFuse calibration unavailable (err=%s); using linear fallback",
                 esp_err_to_name(ret));
    }

    *out_handle = handle;
    return calibrated;
}

static void print_help(void)
{
    ESP_LOGI(TAG, "Commands: 'v <V>' set V_hv | 'g <gain>' set op-amp gain | 's <ohm>' set shunt | 'z' zero-cal | 'r' reset zero | 'h' help");
}

static void handle_console_line(const char *line)
{
    while (*line != '\0' && isspace((unsigned char)*line)) {
        line++;
    }
    if (*line == '\0') {
        return;
    }

    char cmd = (char)tolower((unsigned char)line[0]);
    char *endptr = NULL;

    if (cmd == 'v') {
        float new_v = strtof(line + 1, &endptr);
        if (endptr == (line + 1) || !isfinite(new_v) || new_v <= 0.0f || new_v > 200.0f) {
            ESP_LOGW(TAG, "Invalid voltage. Usage: v 35.0 (range 0.1 - 200.0 V)");
            return;
        }
        xSemaphoreTake(s_state_mutex, portMAX_DELAY);
        s_hv_volts = new_v;
        xSemaphoreGive(s_state_mutex);
        ESP_LOGI(TAG, "Updated V_hv = %.2f V", new_v);
    } else if (cmd == 'g') {
        float new_g = strtof(line + 1, &endptr);
        if (endptr == (line + 1) || !isfinite(new_g) || new_g < 1.0f || new_g > 500.0f) {
            ESP_LOGW(TAG, "Invalid gain. Usage: g 4.3 (G = 1 + Rf/Rg)");
            return;
        }
        xSemaphoreTake(s_state_mutex, portMAX_DELAY);
        s_amp_gain = new_g;
        float sens = s_shunt_ohm * s_amp_gain;
        xSemaphoreGive(s_state_mutex);
        ESP_LOGI(TAG, "Updated Gain = %.3f V/V (sensitivity = %.2f mV/mA)", new_g, sens);
    } else if (cmd == 's') {
        float new_s = strtof(line + 1, &endptr);
        if (endptr == (line + 1) || !isfinite(new_s) || new_s <= 0.01f || new_s > 1000.0f) {
            ESP_LOGW(TAG, "Invalid shunt. Usage: s 10.0");
            return;
        }
        xSemaphoreTake(s_state_mutex, portMAX_DELAY);
        s_shunt_ohm = new_s;
        float sens = s_shunt_ohm * s_amp_gain;
        xSemaphoreGive(s_state_mutex);
        ESP_LOGI(TAG, "Updated R_shunt = %.3f Ohm (sensitivity = %.2f mV/mA)", new_s, sens);
    } else if (cmd == 'z') {
        xSemaphoreTake(s_state_mutex, portMAX_DELAY);
        s_zero_offset_mv = s_last_adc_mv;
        float captured = s_zero_offset_mv;
        xSemaphoreGive(s_state_mutex);
        ESP_LOGI(TAG, "Zero-current offset captured: %.2f mV", captured);
    } else if (cmd == 'r') {
        xSemaphoreTake(s_state_mutex, portMAX_DELAY);
        s_zero_offset_mv = 0.0f;
        xSemaphoreGive(s_state_mutex);
        ESP_LOGI(TAG, "Zero-current offset reset to 0.00 mV");
    } else if (cmd == 'h' || cmd == '?') {
        print_help();
    } else {
        ESP_LOGW(TAG, "Unknown command '%c'. Type 'h' for help.", cmd);
    }
}

static void console_cmd_task(void *arg)
{
    (void)arg;
    char buf[64];
    size_t idx = 0;

    while (true) {
        int ch = fgetc(stdin);
        if (ch == EOF) {
            clearerr(stdin);
            vTaskDelay(pdMS_TO_TICKS(50));
            continue;
        }

        if (ch == '\r' || ch == '\n') {
            if (idx > 0) {
                buf[idx] = '\0';
                handle_console_line(buf);
                idx = 0;
            }
        } else if (idx < (sizeof(buf) - 1U)) {
            buf[idx++] = (char)ch;
        }
    }
}

void app_main(void)
{
    s_state_mutex = xSemaphoreCreateMutex();
    ESP_ERROR_CHECK(s_state_mutex != NULL ? ESP_OK : ESP_ERR_NO_MEM);

    adc_oneshot_unit_handle_t adc_handle = NULL;
    adc_oneshot_unit_init_cfg_t unit_cfg = {
        .unit_id = TEST_ADC_UNIT,
        .ulp_mode = ADC_ULP_MODE_DISABLE,
    };
    ESP_ERROR_CHECK(adc_oneshot_new_unit(&unit_cfg, &adc_handle));

    adc_oneshot_chan_cfg_t chan_cfg = {
        .atten = TEST_ADC_ATTEN,
        .bitwidth = TEST_ADC_BITWIDTH,
    };
    ESP_ERROR_CHECK(adc_oneshot_config_channel(adc_handle, TEST_ADC_CHANNEL, &chan_cfg));

    adc_cali_handle_t cali_handle = NULL;
    bool calibrated = adc_calibration_init(TEST_ADC_UNIT,
                                           TEST_ADC_CHANNEL,
                                           TEST_ADC_ATTEN,
                                           TEST_ADC_BITWIDTH,
                                           &cali_handle);

    xTaskCreate(console_cmd_task, "console_cmd", 3072, NULL, 5, NULL);

    ESP_LOGI(TAG, "============================================================");
    ESP_LOGI(TAG, " LM358N Low-Side Shunt & Skin Impedance Bench Test");
    ESP_LOGI(TAG, " ADC Input : GPIO1 (ADC1_CH0), 12-bit, DB_12, %d-sample avg", ADC_OVERSAMPLE_COUNT);
    ESP_LOGI(TAG, " Shunt/Gain: %.2f Ohm x %.2f V/V = %.2f mV/mA",
             DEFAULT_SHUNT_OHM, DEFAULT_AMP_GAIN_VV, DEFAULT_SHUNT_OHM * DEFAULT_AMP_GAIN_VV);
    ESP_LOGI(TAG, " Default HV: %.2f V DC", DEFAULT_HV_VOLTS);
    ESP_LOGI(TAG, "============================================================");
    print_help();

    while (true) {
        int64_t raw_sum = 0;
        int64_t mv_sum = 0;
        int valid_samples = 0;

        for (int i = 0; i < ADC_OVERSAMPLE_COUNT; i++) {
            int raw = 0;
            if (adc_oneshot_read(adc_handle, TEST_ADC_CHANNEL, &raw) == ESP_OK) {
                raw_sum += raw;
                if (calibrated) {
                    int mv = 0;
                    if (adc_cali_raw_to_voltage(cali_handle, raw, &mv) == ESP_OK) {
                        mv_sum += mv;
                    }
                } else {
                    mv_sum += (int64_t)((raw * 3300) / 4095);
                }
                valid_samples++;
            }
        }

        if (valid_samples == 0) {
            ESP_LOGE(TAG, "ADC read failed");
            vTaskDelay(pdMS_TO_TICKS(MEAS_PERIOD_MS));
            continue;
        }

        float raw_avg = (float)raw_sum / (float)valid_samples;
        float v_adc_mv = (float)mv_sum / (float)valid_samples;

        xSemaphoreTake(s_state_mutex, portMAX_DELAY);
        s_last_adc_mv = v_adc_mv;
        float hv_volts = s_hv_volts;
        float shunt_ohm = s_shunt_ohm;
        float amp_gain = s_amp_gain;
        float zero_mv = s_zero_offset_mv;
        xSemaphoreGive(s_state_mutex);

        float v_net_mv = v_adc_mv - zero_mv;
        if (v_net_mv < 0.0f) {
            v_net_mv = 0.0f;
        }

        float transimpedance = shunt_ohm * amp_gain;
        float curr_ma = v_net_mv / transimpedance;

        if (v_adc_mv >= ADC_SATURATED_MV) {
            ESP_LOGW(TAG,
                     "Raw=%4.0f | V_adc=%6.1f mV | I>=%5.1f mA | STATUS: ADC SATURATED (check R_load / reduce G or V_hv)",
                     raw_avg, v_adc_mv, curr_ma);
        } else if (curr_ma < OPEN_CIRCUIT_CURR_MA) {
            ESP_LOGI(TAG,
                     "Raw=%4.0f | V_adc=%6.1f mV (zero=%4.1f mV) | I=%5.2f mA | STATUS: OPEN / NO LOAD",
                     raw_avg, v_adc_mv, zero_mv, curr_ma);
        } else {
            float r_total_ohm = (hv_volts * 1000.0f) / curr_ma;
            float r_load_ohm = r_total_ohm - shunt_ohm;
            if (r_load_ohm < 0.0f) {
                r_load_ohm = 0.0f;
            }

            ESP_LOGI(TAG,
                     "Raw=%4.0f | V_adc=%6.1f mV (net %6.1f mV) | I=%6.2f mA | V_hv=%5.2f V | R_load=%7.1f Ohm",
                     raw_avg, v_adc_mv, v_net_mv, curr_ma, hv_volts, r_load_ohm);
        }

        vTaskDelay(pdMS_TO_TICKS(MEAS_PERIOD_MS));
    }
}
