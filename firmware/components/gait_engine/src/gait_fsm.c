/**
 * @file gait_fsm.c
 * @brief Phase 1 stub implementation for the 5-state gait phase FSM.
 */

#include "gait_fsm.h"

#include <string.h>

#include "esp_log.h"

static const char *TAG = "gait_fsm";

esp_err_t gait_fsm_init(gait_fsm_ctx_t *ctx, const gait_fsm_config_t *cfg)
{
    if ((ctx == NULL) || (cfg == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(ctx, 0, sizeof(*ctx));
    ctx->cfg = *cfg;
    ctx->current_phase = GAIT_PHASE_LOADING_RESPONSE;

    ESP_LOGD(TAG, "Stub init (dwell=%lu ms, swing_timeout=%.0f ms)",
             (unsigned long)cfg->min_phase_dwell_ms, cfg->swing_timeout_ms);
    return ESP_OK;
}

gait_phase_t gait_fsm_update(gait_fsm_ctx_t *ctx,
                             const fsr_frame_t *fsr,
                             const orientation_euler_t *shank_euler,
                             const orientation_euler_t *foot_euler,
                             float foot_pitch_rate_dps,
                             int64_t now_us)
{
    if (ctx == NULL) {
        return GAIT_PHASE_LOADING_RESPONSE;
    }
    (void)fsr;
    (void)shank_euler;
    (void)foot_euler;
    (void)foot_pitch_rate_dps;
    (void)now_us;

    /* TODO(Phase 2): Implement 5-state transition logic (HEEL_STRIKE -> LOADING_RESPONSE ->
     * TERMINAL_STANCE -> PRE_SWING_TOE_OFF -> SWING -> HEEL_STRIKE) with swing timeout. */
    return ctx->current_phase;
}

const char *gait_phase_to_str(gait_phase_t phase)
{
    switch (phase) {
        case GAIT_PHASE_HEEL_STRIKE:        return "HEEL_STRIKE";
        case GAIT_PHASE_LOADING_RESPONSE:   return "LOADING_RESPONSE";
        case GAIT_PHASE_TERMINAL_STANCE:    return "TERMINAL_STANCE";
        case GAIT_PHASE_PRE_SWING_TOE_OFF:  return "PRE_SWING_TOE_OFF";
        case GAIT_PHASE_SWING:              return "SWING";
        default:                            return "UNKNOWN";
    }
}
