/**
 * @file gait_engine.c
 * @brief Phase 1 stub implementation for the Core 1 200 Hz gait sensing pipeline.
 */

#include "gait_engine.h"

#include <string.h>

#include "esp_log.h"

static const char *TAG = "gait_engine";

typedef struct {
    gait_engine_config_t cfg;
    orientation_filter_t shank_filter;
    orientation_filter_t foot_filter;
    zupt_ctx_t zupt;
    gait_fsm_ctx_t fsm;
    bool initialized;
} gait_engine_ctx_t;

static gait_engine_ctx_t s_gait;

esp_err_t gait_engine_init(const gait_engine_config_t *config)
{
    if (config == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(&s_gait, 0, sizeof(s_gait));
    s_gait.cfg = *config;

    esp_err_t err = orientation_filter_init(&s_gait.shank_filter, &config->shank_filter_cfg);
    if (err != ESP_OK) {
        return err;
    }
    err = orientation_filter_init(&s_gait.foot_filter, &config->foot_filter_cfg);
    if (err != ESP_OK) {
        return err;
    }
    err = zupt_init(&s_gait.zupt, &config->zupt_cfg);
    if (err != ESP_OK) {
        return err;
    }
    err = gait_fsm_init(&s_gait.fsm, &config->fsm_cfg);
    if (err != ESP_OK) {
        return err;
    }

    s_gait.initialized = true;
    ESP_LOGI(TAG, "Stub init complete (target_dorsiflex=%.1f deg)", config->target_dorsiflexion_deg);
    return ESP_OK;
}

esp_err_t gait_engine_reset(void)
{
    if (!s_gait.initialized) {
        return ESP_ERR_INVALID_STATE;
    }
    const gait_engine_config_t saved_cfg = s_gait.cfg;
    return gait_engine_init(&saved_cfg);
}

esp_err_t gait_engine_step(const dual_imu_frame_t *imu,
                           const fsr_frame_t *fsr,
                           float dt_sec,
                           gait_output_t *out)
{
    if ((!s_gait.initialized) || (imu == NULL) || (fsr == NULL) || (out == NULL) || (dt_sec <= 0.0f)) {
        return (!s_gait.initialized) ? ESP_ERR_INVALID_STATE : ESP_ERR_INVALID_ARG;
    }

    memset(out, 0, sizeof(*out));
    out->timestamp_us = imu->frame_timestamp_us;

    (void)orientation_filter_update(&s_gait.shank_filter, &imu->shank, dt_sec);
    (void)orientation_filter_update(&s_gait.foot_filter, &imu->foot, dt_sec);

    zupt_result_t zupt_res = {0};
    (void)zupt_update(&s_gait.zupt, &imu->foot, fsr, &zupt_res);
    if (zupt_res.is_stationary) {
        (void)orientation_filter_reset_gyro_bias(&s_gait.foot_filter, zupt_res.estimated_gyro_bias_dps);
    }

    out->shank_euler = s_gait.shank_filter.euler;
    out->foot_euler = s_gait.foot_filter.euler;
    out->ankle_dorsiflexion_deg = out->foot_euler.pitch_deg - out->shank_euler.pitch_deg;
    out->zupt_active = zupt_res.is_stationary;
    out->phase = gait_fsm_update(&s_gait.fsm,
                                 fsr,
                                 &out->shank_euler,
                                 &out->foot_euler,
                                 imu->foot.gyro_dps[1],
                                 imu->frame_timestamp_us);
    out->stride_count = s_gait.fsm.stride_count;
    out->stim_requested = false;
    out->stim_intensity_scale = 0.0f;

    /* TODO(Phase 2): Compute closed-loop dorsiflexion PID intensity & stim_requested flag
     * during GAIT_PHASE_PRE_SWING_TOE_OFF and GAIT_PHASE_SWING. */
    return ESP_OK;
}
