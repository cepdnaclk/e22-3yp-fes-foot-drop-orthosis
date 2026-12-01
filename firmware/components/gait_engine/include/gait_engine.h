/**
 * @file gait_engine.h
 * @brief Top-level Core 1 200 Hz gait sensing pipeline combining dual IMU
 *        orientation filtering, stance-phase ZUPT, and the 5-state gait FSM.
 */

#ifndef STRIDEX_GAIT_ENGINE_H
#define STRIDEX_GAIT_ENGINE_H

#include <stdbool.h>
#include <stdint.h>

#include "esp_err.h"
#include "fsr_driver.h"
#include "gait_fsm.h"
#include "imu_driver.h"
#include "orientation_filter.h"
#include "zupt.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Configuration for the complete gait processing pipeline.
 */
typedef struct {
    orientation_filter_config_t shank_filter_cfg;
    orientation_filter_config_t foot_filter_cfg;
    zupt_config_t zupt_cfg;
    gait_fsm_config_t fsm_cfg;
    float target_dorsiflexion_deg;      /**< Desired ankle clearance angle during Swing */
} gait_engine_config_t;

/**
 * @brief Output produced each 200 Hz tick for stim_ctrl_task and telemetry.
 */
typedef struct {
    gait_phase_t phase;
    orientation_euler_t shank_euler;
    orientation_euler_t foot_euler;
    float ankle_dorsiflexion_deg;       /**< Relative sagittal angle (foot vs shank) */
    bool zupt_active;                   /**< True while foot is stationary in stance */
    bool stim_requested;                /**< True during Pre-Swing/Toe-Off and Swing assist */
    float stim_intensity_scale;         /**< Closed-loop modulation factor [0.0, 1.0] */
    uint32_t stride_count;
    int64_t timestamp_us;
} gait_output_t;

/**
 * @brief Initialize orientation filters, ZUPT detector, and 5-state gait FSM.
 */
esp_err_t gait_engine_init(const gait_engine_config_t *config);

/**
 * @brief Reset filter states and FSM back to safe stance state.
 */
esp_err_t gait_engine_reset(void);

/**
 * @brief Execute one deterministic 200 Hz sensor-fusion and gait FSM step.
 */
esp_err_t gait_engine_step(const dual_imu_frame_t *imu,
                           const fsr_frame_t *fsr,
                           float dt_sec,
                           gait_output_t *out);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_GAIT_ENGINE_H */
