/**
 * @file imu_driver.h
 * @brief Dual LSM6DS3 IMU subsystem managing the shank/tibia (0x6A) and
 *        foot dorsum (0x6B) 6-DOF sensors on the shared I2C master bus.
 */

#ifndef STRIDEX_IMU_DRIVER_H
#define STRIDEX_IMU_DRIVER_H

#include <stdbool.h>
#include <stdint.h>

#include "driver/i2c_master.h"
#include "esp_err.h"
#include "lsm6ds3.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Anatomical mounting identifier for the dual IMUs.
 */
typedef enum {
    IMU_ID_SHANK = 0,               /**< Tibia / shank sensor at I2C 0x6A */
    IMU_ID_FOOT  = 1,               /**< Foot dorsum sensor at I2C 0x6B */
    IMU_ID_COUNT = 2
} imu_id_t;

/**
 * @brief Per-sensor bias calibration offsets (stored in NVS or updated via ZUPT).
 */
typedef struct {
    float accel_bias_g[3];
    float gyro_bias_dps[3];
} imu_calibration_t;

/**
 * @brief Synchronized dual-IMU sample frame consumed by gait_engine at 200 Hz.
 */
typedef struct {
    lsm6ds3_scaled_sample_t shank;
    lsm6ds3_scaled_sample_t foot;
    int64_t frame_timestamp_us;
    bool shank_valid;
    bool foot_valid;
} dual_imu_frame_t;

/**
 * @brief Initialize both LSM6DS3 sensors (0x6A shank, 0x6B foot) on shared i2c_bus.
 */
esp_err_t imu_driver_init(i2c_master_bus_handle_t i2c_bus);

/**
 * @brief Release both I2C device handles.
 */
esp_err_t imu_driver_deinit(void);

/**
 * @brief Read both shank and foot IMUs and apply active calibration offsets.
 */
esp_err_t imu_driver_read_dual_frame(dual_imu_frame_t *out_frame);

/**
 * @brief Update static/ZUPT bias calibration for one IMU.
 */
esp_err_t imu_driver_set_calibration(imu_id_t id, const imu_calibration_t *cal);

/**
 * @brief Retrieve active bias calibration for one IMU.
 */
esp_err_t imu_driver_get_calibration(imu_id_t id, imu_calibration_t *out_cal);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_IMU_DRIVER_H */
