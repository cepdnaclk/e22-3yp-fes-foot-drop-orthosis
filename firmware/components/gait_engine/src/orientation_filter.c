/**
 * @file orientation_filter.c
 * @brief Phase 1 stub implementation for 6-DOF Complementary / Madgwick filter.
 */

#include "orientation_filter.h"

#include <string.h>

#include "esp_log.h"

static const char *TAG = "orient_filter";

esp_err_t orientation_filter_init(orientation_filter_t *ctx, const orientation_filter_config_t *cfg)
{
    if ((ctx == NULL) || (cfg == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(ctx, 0, sizeof(*ctx));
    ctx->cfg = *cfg;
    ctx->quat.w = 1.0f;

    ESP_LOGD(TAG, "Stub init (type=%d, alpha=%.3f, beta=%.3f)",
             (int)cfg->type, cfg->alpha, cfg->beta);
    return ESP_OK;
}

esp_err_t orientation_filter_update(orientation_filter_t *ctx,
                                    const lsm6ds3_scaled_sample_t *sample,
                                    float dt_sec)
{
    if ((ctx == NULL) || (sample == NULL) || (dt_sec <= 0.0f)) {
        return ESP_ERR_INVALID_ARG;
    }

    /* TODO(Phase 2): Implement Complementary / Madgwick quaternion update and Euler extraction. */
    return ESP_OK;
}

esp_err_t orientation_filter_reset_gyro_bias(orientation_filter_t *ctx, const float bias_dps[3])
{
    if ((ctx == NULL) || (bias_dps == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }

    memcpy(ctx->gyro_bias_dps, bias_dps, sizeof(ctx->gyro_bias_dps));
    return ESP_OK;
}
