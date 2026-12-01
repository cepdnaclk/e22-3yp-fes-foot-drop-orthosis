/**
 * @file lsm6ds3.h
 * @brief ESP-IDF v5.x+ i2c_master driver interface for the ST LSM6DS3 6-DOF IMU.
 */

#ifndef STRIDEX_LSM6DS3_H
#define STRIDEX_LSM6DS3_H

#include <stdbool.h>
#include <stdint.h>

#include "driver/i2c_master.h"
#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

/** LSM6DS3 key register addresses and device ID */
#define LSM6DS3_REG_WHO_AM_I    (0x0FU)
#define LSM6DS3_WHO_AM_I_VAL    (0x69U)
#define LSM6DS3_REG_CTRL1_XL    (0x10U)
#define LSM6DS3_REG_CTRL2_G     (0x11U)
#define LSM6DS3_REG_CTRL3_C     (0x12U)
#define LSM6DS3_REG_OUT_TEMP_L  (0x20U)
#define LSM6DS3_REG_OUTX_L_G    (0x22U)
#define LSM6DS3_REG_OUTX_L_XL   (0x28U)

/**
 * @brief LSM6DS3 output data rate (ODR) options.
 */
typedef enum {
    LSM6DS3_ODR_POWER_DOWN = 0x00,
    LSM6DS3_ODR_52_HZ      = 0x03,
    LSM6DS3_ODR_104_HZ     = 0x04,
    LSM6DS3_ODR_208_HZ     = 0x05,  /**< Recommended for 200 Hz gait pipeline */
    LSM6DS3_ODR_416_HZ     = 0x06
} lsm6ds3_odr_t;

/**
 * @brief Accelerometer full-scale range options.
 */
typedef enum {
    LSM6DS3_ACCEL_FS_2G  = 0x00,
    LSM6DS3_ACCEL_FS_4G  = 0x02,
    LSM6DS3_ACCEL_FS_8G  = 0x03,
    LSM6DS3_ACCEL_FS_16G = 0x01
} lsm6ds3_accel_fs_t;

/**
 * @brief Gyroscope full-scale range options.
 */
typedef enum {
    LSM6DS3_GYRO_FS_250_DPS  = 0x00,
    LSM6DS3_GYRO_FS_500_DPS  = 0x01,
    LSM6DS3_GYRO_FS_1000_DPS = 0x02,
    LSM6DS3_GYRO_FS_2000_DPS = 0x03
} lsm6ds3_gyro_fs_t;

/**
 * @brief Configuration for attaching one LSM6DS3 sensor to a shared I2C master bus.
 */
typedef struct {
    i2c_master_bus_handle_t i2c_bus;    /**< Shared I2C master bus owned by main */
    uint16_t i2c_addr;                  /**< 0x6A (shank) or 0x6B (foot) */
    uint32_t scl_speed_hz;              /**< Bus clock (e.g., BOARD_I2C_FREQ_HZ) */
    lsm6ds3_odr_t accel_odr;
    lsm6ds3_accel_fs_t accel_fs;
    lsm6ds3_odr_t gyro_odr;
    lsm6ds3_gyro_fs_t gyro_fs;
} lsm6ds3_config_t;

/**
 * @brief Runtime handle for a single LSM6DS3 IMU instance.
 */
typedef struct {
    i2c_master_dev_handle_t i2c_dev;
    uint16_t i2c_addr;
    float accel_lsb_to_g;
    float gyro_lsb_to_dps;
    bool initialized;
} lsm6ds3_handle_t;

/**
 * @brief Raw 16-bit signed 6-DOF sensor counts.
 */
typedef struct {
    int16_t accel[3];                   /**< Raw X, Y, Z accelerometer counts */
    int16_t gyro[3];                    /**< Raw X, Y, Z gyroscope counts */
    int16_t temp_raw;
    int64_t timestamp_us;
} lsm6ds3_raw_sample_t;

/**
 * @brief Engineering-unit 6-DOF sensor sample.
 */
typedef struct {
    float accel_g[3];                   /**< Acceleration in g [X, Y, Z] */
    float gyro_dps[3];                  /**< Angular rate in deg/s [X, Y, Z] */
    float temp_c;                       /**< Die temperature in Celsius */
    int64_t timestamp_us;
} lsm6ds3_scaled_sample_t;

esp_err_t lsm6ds3_init(lsm6ds3_handle_t *handle, const lsm6ds3_config_t *config);
esp_err_t lsm6ds3_deinit(lsm6ds3_handle_t *handle);
esp_err_t lsm6ds3_verify_who_am_i(lsm6ds3_handle_t *handle, uint8_t *out_id);
esp_err_t lsm6ds3_read_raw(lsm6ds3_handle_t *handle, lsm6ds3_raw_sample_t *out_raw);
esp_err_t lsm6ds3_read_scaled(lsm6ds3_handle_t *handle, lsm6ds3_scaled_sample_t *out_scaled);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_LSM6DS3_H */
