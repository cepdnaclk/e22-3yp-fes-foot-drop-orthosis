/**
 * @file stim_ramp.c
 * @brief Phase 1 stub implementation for trapezoidal stimulation ramp controller.
 */

#include "stim_ramp.h"

#include <string.h>

#include "esp_log.h"
#include "system_limits.h"

static const char *TAG = "stim_ramp";

esp_err_t stim_ramp_init(stim_ramp_ctx_t *ctx, const stim_ramp_config_t *cfg)
{
    if ((ctx == NULL) || (cfg == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(ctx, 0, sizeof(*ctx));
    ctx->cfg = *cfg;
    ctx->phase = STIM_RAMP_IDLE;
    ctx->current_ma = STIM_CURRENT_MIN_MA;

    ESP_LOGD(TAG, "Stub init (target=%.1f mA, up=%lu ms, down=%lu ms)",
             cfg->target_current_ma,
             (unsigned long)cfg->ramp_up_ms,
             (unsigned long)cfg->ramp_down_ms);
    return ESP_OK;
}

esp_err_t stim_ramp_start(stim_ramp_ctx_t *ctx)
{
    if (ctx == NULL) {
        return ESP_ERR_INVALID_ARG;
    }
    ctx->phase = STIM_RAMP_UP;
    ctx->elapsed_ms = 0.0f;
    return ESP_OK;
}

esp_err_t stim_ramp_release(stim_ramp_ctx_t *ctx)
{
    if (ctx == NULL) {
        return ESP_ERR_INVALID_ARG;
    }
    ctx->phase = STIM_RAMP_DOWN;
    ctx->elapsed_ms = 0.0f;
    return ESP_OK;
}

void stim_ramp_abort(stim_ramp_ctx_t *ctx)
{
    if (ctx == NULL) {
        return;
    }
    ctx->phase = STIM_RAMP_IDLE;
    ctx->current_ma = STIM_CURRENT_MIN_MA;
    ctx->elapsed_ms = 0.0f;
}

float stim_ramp_step(stim_ramp_ctx_t *ctx, float dt_ms)
{
    if ((ctx == NULL) || (dt_ms < 0.0f)) {
        return STIM_CURRENT_MIN_MA;
    }
    /* TODO(Phase 2): Implement linear/S-curve trapezoidal interpolation for UP/HOLD/DOWN. */
    return ctx->current_ma;
}
