/**
 * @file orientation_filter.h
 * @brief Complementary / Madgwick 6-DOF attitude estimation interface for
 *        sagittal pitch and coronal roll tracking of shank and foot IMUs.
 */

#ifndef STRIDEX_ORIENTATION_FILTER_H
#define STRIDEX_ORIENTATION_FILTER_H

#include "esp_err.h"
#include "lsm6ds3.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Selectable 6-DOF sensor fusion backend.
 */
typedef enum {
    ORIENT_FILTER_COMPLEMENTARY = 0,
    ORIENT_FILTER_MADGWICK
} orientation_filter_type_t;

/**
 * @brief Unit quaternion attitude representation.
 */
typedef struct {
    float w;
    float x;
    float y;
    float z;
} orientation_quat_t;

/**
 * @brief Euler orientation angles in degrees.
 */
typedef struct {
    float pitch_deg;    /**< Sagittal plane angle (flexion/extension) */
    float roll_deg;     /**< Coronal plane angle (inversion/eversion) */
    float yaw_deg;      /**< Transverse heading (unreferenced 6-DOF) */
} orientation_euler_t;

/**
 * @brief Filter tuning parameters.
 */
typedef struct {
    orientation_filter_type_t type;
    float alpha;        /**< Complementary filter weight (e.g., 0.98f) */
    float beta;         /**< Madgwick gradient descent gain (e.g., 0.04f) */
} orientation_filter_config_t;

/**
 * @brief Runtime state for one 6-DOF orientation filter instance.
 */
typedef struct {
    orientation_filter_config_t cfg;
    orientation_quat_t quat;
    orientation_euler_t euler;
    float gyro_bias_dps[3];
} orientation_filter_t;

esp_err_t orientation_filter_init(orientation_filter_t *ctx, const orientation_filter_config_t *cfg);
esp_err_t orientation_filter_update(orientation_filter_t *ctx,
                                    const lsm6ds3_scaled_sample_t *sample,
                                    float dt_sec);
esp_err_t orientation_filter_reset_gyro_bias(orientation_filter_t *ctx, const float bias_dps[3]);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_ORIENTATION_FILTER_H */
