/**
 * @file gait_fsm.h
 * @brief Deterministic 5-state gait phase Finite State Machine driven by
 *        4x plantar FSR zones and shank/foot IMU kinematics.
 */

#ifndef STRIDEX_GAIT_FSM_H
#define STRIDEX_GAIT_FSM_H

#include <stdbool.h>
#include <stdint.h>

#include "esp_err.h"
#include "fsr_driver.h"
#include "orientation_filter.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief 5-state human gait cycle phase classification.
 */
typedef enum {
    GAIT_PHASE_HEEL_STRIKE = 0,         /**< Initial contact: heel FSR loads, trigger stim ramp-down */
    GAIT_PHASE_LOADING_RESPONSE,        /**< Foot flat / weight acceptance (ZUPT window) */
    GAIT_PHASE_TERMINAL_STANCE,         /**< Heel-off, forefoot load transfer */
    GAIT_PHASE_PRE_SWING_TOE_OFF,       /**< Forefoot/hallux unloading: trigger FES dorsiflexion */
    GAIT_PHASE_SWING                    /**< Foot airborne: maintain closed-loop dorsiflexion assist */
} gait_phase_t;

/**
 * @brief Timing and kinematic transition thresholds for the 5-state FSM.
 */
typedef struct {
    uint32_t min_phase_dwell_ms;        /**< Minimum debounce dwell time per state */
    float toe_off_pitch_rate_dps;       /**< Sagittal angular rate cue for Pre-Swing/Toe-Off */
    float swing_timeout_ms;             /**< Max swing duration fail-safe timeout */
} gait_fsm_config_t;

/**
 * @brief Runtime state for the 5-state gait FSM.
 */
typedef struct {
    gait_fsm_config_t cfg;
    gait_phase_t current_phase;
    int64_t phase_enter_time_us;
    uint32_t stride_count;
} gait_fsm_ctx_t;

esp_err_t gait_fsm_init(gait_fsm_ctx_t *ctx, const gait_fsm_config_t *cfg);
gait_phase_t gait_fsm_update(gait_fsm_ctx_t *ctx,
                             const fsr_frame_t *fsr,
                             const orientation_euler_t *shank_euler,
                             const orientation_euler_t *foot_euler,
                             float foot_pitch_rate_dps,
                             int64_t now_us);
const char *gait_phase_to_str(gait_phase_t phase);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_GAIT_FSM_H */
