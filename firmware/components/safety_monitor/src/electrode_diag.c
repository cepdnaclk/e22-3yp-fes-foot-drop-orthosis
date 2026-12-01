/**
 * @file electrode_diag.c
 * @brief Phase 1 stub implementation for AQV254 PhotoMOS + 50 kHz impedance check.
 */

#include "electrode_diag.h"

#include <string.h>

#include "board_pinout.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "system_limits.h"

static const char *TAG = "electrode_diag";

static electrode_diag_config_t s_cfg;
static bool s_initialized = false;
static bool s_relay_active = false;

esp_err_t electrode_diag_init(const electrode_diag_config_t *config)
{
    if (config == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    s_cfg = *config;
    s_relay_active = false;
    s_initialized = true;

    /* TODO(Phase 2):
     * 1. Configure relay_en_gpio as output driven to DIAG_ENABLE_INACTIVE_LEVEL.
     * 2. Configure LEDC timer/channel on probe_pwm_gpio for DIAG_PROBE_FREQ_HZ (50 kHz), initially stopped.
     * 3. Configure shared ADC1 sense_channel with BOARD_ADC_ATTEN_IMPEDANCE.
     */
    ESP_LOGI(TAG, "Stub init (AQV254=%d, 50kHz_PWM=%d, ADC_ch=%d)",
             (int)s_cfg.relay_en_gpio, (int)s_cfg.probe_pwm_gpio, (int)s_cfg.sense_channel);
    return ESP_OK;
}

esp_err_t electrode_diag_force_disconnect(void)
{
    s_relay_active = false;
    /* TODO(Phase 2): Stop LEDC 50 kHz PWM and drive PIN_DIAG_ENABLE to DIAG_ENABLE_INACTIVE_LEVEL. */
    return ESP_OK;
}

esp_err_t electrode_diag_measure(electrode_diag_result_t *out_result)
{
    if ((out_result == NULL) || (!s_initialized)) {
        return (out_result == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }

    memset(out_result, 0, sizeof(*out_result));
    out_result->contact_state = ELECTRODE_CONTACT_UNKNOWN;
    out_result->timestamp_us = esp_timer_get_time();

    /* TODO(Phase 2):
     * 1. Assert PIN_DIAG_ENABLE -> wait DIAG_RELAY_SETTLE_MS.
     * 2. Start 50 kHz LEDC excitation -> acquire adc_mutex -> sample ADC_CH_IMPEDANCE.
     * 3. Stop 50 kHz LEDC -> deassert PIN_DIAG_ENABLE -> wait DIAG_RELAY_SETTLE_MS.
     * 4. Convert sense voltage to impedance_ohm and classify OK / DEGRADED / OPEN / SHORT.
     */
    return ESP_OK;
}

bool electrode_diag_is_relay_active(void)
{
    return s_relay_active;
}
