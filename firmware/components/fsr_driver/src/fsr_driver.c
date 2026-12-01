/**
 * @file fsr_driver.c
 * @brief Phase 1 stub implementation for 4x plantar FSR 402 sensors on ADC1.
 */

#include "fsr_driver.h"

#include <string.h>

#include "esp_log.h"
#include "esp_timer.h"

static const char *TAG = "fsr_driver";

static fsr_driver_config_t s_cfg;
static bool s_initialized = false;

esp_err_t fsr_driver_init(const fsr_driver_config_t *config)
{
    if (config == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    s_cfg = *config;
    s_initialized = true;

    /* TODO(Phase 2): Configure all 4 ADC1 channels (HEEL, MET5, MET1, HALLUX) via
     * adc_oneshot_config_channel() using BOARD_ADC_ATTEN_FSR. */
    ESP_LOGI(TAG, "Stub init (ch: heel=%d, met5=%d, met1=%d, hallux=%d)",
             (int)s_cfg.channels[FSR_ZONE_HEEL],
             (int)s_cfg.channels[FSR_ZONE_MET5],
             (int)s_cfg.channels[FSR_ZONE_MET1],
             (int)s_cfg.channels[FSR_ZONE_HALLUX]);
    return ESP_OK;
}

esp_err_t fsr_driver_read_frame(fsr_frame_t *out_frame)
{
    if ((out_frame == NULL) || (!s_initialized)) {
        return (out_frame == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }

    memset(out_frame, 0, sizeof(*out_frame));
    out_frame->timestamp_us = esp_timer_get_time();

    /* TODO(Phase 2): Lock adc_mutex, sample all 4 ADC1 channels, apply calibration,
     * normalize pressure, and evaluate Schmitt trigger hysteresis per zone. */
    return ESP_OK;
}

esp_err_t fsr_driver_set_thresholds(const fsr_thresholds_t *thresholds)
{
    if (thresholds == NULL) {
        return ESP_ERR_INVALID_ARG;
    }
    s_cfg.thresholds = *thresholds;
    return ESP_OK;
}
