/**
 * @file stim_ramp.h
 * @brief Trapezoidal stimulation amplitude envelope controller (ramp-up, hold,
 *        and <= 15 ms heel-strike ramp-down) for comfortable muscle recruitment.
 */

#ifndef STRIDEX_STIM_RAMP_H
#define STRIDEX_STIM_RAMP_H

#include <stdint.h>

#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Trapezoidal ramp envelope phases.
 */
typedef enum {
    STIM_RAMP_IDLE = 0,
    STIM_RAMP_UP,
    STIM_RAMP_HOLD,
    STIM_RAMP_DOWN
} stim_ramp_phase_t;

/**
 * @brief Ramp timing and target amplitude configuration.
 */
typedef struct {
    float target_current_ma;        /**< Plateau stimulation current (0..60 mA) */
    uint32_t ramp_up_ms;            /**< Rise duration from 0 to target (ms) */
    uint32_t ramp_down_ms;          /**< Fall duration from current level to 0 (ms) */
} stim_ramp_config_t;

/**
 * @brief Runtime state for a trapezoidal ramp generator.
 */
typedef struct {
    stim_ramp_config_t cfg;
    stim_ramp_phase_t phase;
    float current_ma;
    float elapsed_ms;
} stim_ramp_ctx_t;

/**
 * @brief Initialize ramp generator context to IDLE (0.0 mA).
 */
esp_err_t stim_ramp_init(stim_ramp_ctx_t *ctx, const stim_ramp_config_t *cfg);

/**
 * @brief Begin ramping up toward target_current_ma (e.g., on Pre-Swing/Toe-Off).
 */
esp_err_t stim_ramp_start(stim_ramp_ctx_t *ctx);

/**
 * @brief Begin ramping down toward 0.0 mA (e.g., on Heel-Strike).
 */
esp_err_t stim_ramp_release(stim_ramp_ctx_t *ctx);

/**
 * @brief Immediately abort ramp to 0.0 mA / IDLE (on fault or E-stop).
 */
void stim_ramp_abort(stim_ramp_ctx_t *ctx);

/**
 * @brief Advance the ramp envelope by dt_ms and return instantaneous current (mA).
 */
float stim_ramp_step(stim_ramp_ctx_t *ctx, float dt_ms);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_STIM_RAMP_H */
