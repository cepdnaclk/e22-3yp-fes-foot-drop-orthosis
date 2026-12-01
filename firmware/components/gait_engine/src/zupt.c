/**
 * @file zupt.c
 * @brief Phase 1 stub implementation for stance-phase Zero Velocity Update (ZUPT).
 */

#include "zupt.h"

#include <string.h>

#include "esp_log.h"

static const char *TAG = "zupt";

esp_err_t zupt_init(zupt_ctx_t *ctx, const zupt_config_t *cfg)
{
    if ((ctx == NULL) || (cfg == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(ctx, 0, sizeof(*ctx));
    ctx->cfg = *cfg;

    ESP_LOGD(TAG, "Stub init (gyro_max=%.1f dps, min_samples=%lu)",
             cfg->gyro_norm_max_dps, (unsigned long)cfg->min_stationary_samples);
    return ESP_OK;
}

esp_err_t zupt_update(zupt_ctx_t *ctx,
                      const lsm6ds3_scaled_sample_t *foot_imu,
                      const fsr_frame_t *fsr,
                      zupt_result_t *out_result)
{
    if ((ctx == NULL) || (foot_imu == NULL) || (fsr == NULL) || (out_result == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(out_result, 0, sizeof(*out_result));
    /* TODO(Phase 2): Detect foot-flat stationary stance via FSR contact + gyro/accel norms
     * and update running_gyro_bias_dps. */
    return ESP_OK;
}
