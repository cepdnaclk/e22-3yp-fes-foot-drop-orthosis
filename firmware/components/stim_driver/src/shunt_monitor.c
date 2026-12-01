/**
 * @file shunt_monitor.c
 * @brief Phase 1 stub implementation for 10.0 Ohm shunt current sense (ADC1).
 */

#include "shunt_monitor.h"

#include <string.h>

#include "esp_log.h"
#include "esp_timer.h"
#include "system_limits.h"

static const char *TAG = "shunt_monitor";

static shunt_monitor_config_t s_cfg;
static bool s_initialized = false;

esp_err_t shunt_monitor_init(const shunt_monitor_config_t *config)
{
    if ((config == NULL) || (config->shunt_ohms <= 0.0f)) {
        return ESP_ERR_INVALID_ARG;
    }

    s_cfg = *config;
    s_initialized = true;

    /* TODO(Phase 2): Call adc_oneshot_config_channel() on shared s_cfg.adc_unit
     * for ADC_CH_SHUNT_CURR with BOARD_ADC_ATTEN_SHUNT. */
    ESP_LOGI(TAG, "Stub init (ch=%d, R_shunt=%.1f Ohm)", (int)s_cfg.channel, s_cfg.shunt_ohms);
    return ESP_OK;
}

esp_err_t shunt_monitor_sample(shunt_sample_t *out_sample)
{
    if ((out_sample == NULL) || (!s_initialized)) {
        return (out_sample == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }

    memset(out_sample, 0, sizeof(*out_sample));
    out_sample->timestamp_us = esp_timer_get_time();

    /* TODO(Phase 2): Acquire adc_mutex, read ADC1 channel, apply calibration,
     * compute current = voltage_mv / shunt_ohms, flag overcurrent_detected. */
    return ESP_OK;
}

esp_err_t shunt_monitor_verify_pulse(float target_ma, shunt_sample_t *out_sample)
{
    if (out_sample == NULL) {
        return ESP_ERR_INVALID_ARG;
    }
    (void)target_ma;

    /* TODO(Phase 2): Sample during active pulse plateau and check tracking error,
     * overcurrent (>= STIM_OVERCURRENT_FAULT_MA), and open-circuit collapse. */
    return shunt_monitor_sample(out_sample);
}
