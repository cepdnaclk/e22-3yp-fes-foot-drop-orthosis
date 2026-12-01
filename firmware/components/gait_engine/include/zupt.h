/**
 * @file zupt.h
 * @brief Stance-phase Zero Velocity Update (ZUPT) detector and online gyroscope
 *        drift bias reset interface.
 */

#ifndef STRIDEX_ZUPT_H
#define STRIDEX_ZUPT_H

#include <stdbool.h>
#include <stdint.h>

#include "esp_err.h"
#include "fsr_driver.h"
#include "lsm6ds3.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief ZUPT stationarity detection thresholds.
 */
typedef struct {
    float gyro_norm_max_dps;        /**< Max angular rate norm for stationary stance */
    float accel_dev_max_g;          /**< Max | ||a|| - 1g | deviation */
    uint32_t min_stationary_samples;/**< Consecutive samples required to confirm ZUPT */
    float bias_lpf_alpha;           /**< Exponential moving average weight for gyro bias */
} zupt_config_t;

/**
 * @brief ZUPT evaluation result for the current 200 Hz tick.
 */
typedef struct {
    bool is_stationary;
    float estimated_gyro_bias_dps[3];
} zupt_result_t;

/**
 * @brief Runtime state for stance-phase ZUPT detector.
 */
typedef struct {
    zupt_config_t cfg;
    uint32_t stationary_count;
    float running_gyro_bias_dps[3];
} zupt_ctx_t;

esp_err_t zupt_init(zupt_ctx_t *ctx, const zupt_config_t *cfg);
esp_err_t zupt_update(zupt_ctx_t *ctx,
                      const lsm6ds3_scaled_sample_t *foot_imu,
                      const fsr_frame_t *fsr,
                      zupt_result_t *out_result);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_ZUPT_H */
