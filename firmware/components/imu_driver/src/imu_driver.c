/**
 * @file imu_driver.c
 * @brief Phase 1 stub implementation for dual LSM6DS3 (0x6A shank, 0x6B foot).
 */

#include "imu_driver.h"

#include <string.h>

#include "board_pinout.h"
#include "esp_log.h"
#include "esp_timer.h"

static const char *TAG = "imu_driver";

static lsm6ds3_handle_t s_imus[IMU_ID_COUNT];
static imu_calibration_t s_cal[IMU_ID_COUNT];
static bool s_initialized = false;

esp_err_t imu_driver_init(i2c_master_bus_handle_t i2c_bus)
{
    memset(s_imus, 0, sizeof(s_imus));
    memset(s_cal, 0, sizeof(s_cal));

    const uint16_t addrs[IMU_ID_COUNT] = {
        [IMU_ID_SHANK] = IMU_I2C_ADDR_SHANK,
        [IMU_ID_FOOT]  = IMU_I2C_ADDR_FOOT,
    };

    for (int i = 0; i < IMU_ID_COUNT; ++i) {
        const lsm6ds3_config_t cfg = {
            .i2c_bus = i2c_bus,
            .i2c_addr = addrs[i],
            .scl_speed_hz = BOARD_I2C_FREQ_HZ,
            .accel_odr = LSM6DS3_ODR_208_HZ,
            .accel_fs = LSM6DS3_ACCEL_FS_8G,
            .gyro_odr = LSM6DS3_ODR_208_HZ,
            .gyro_fs = LSM6DS3_GYRO_FS_1000_DPS,
        };
        esp_err_t err = lsm6ds3_init(&s_imus[i], &cfg);
        if (err != ESP_OK) {
            return err;
        }
    }

    s_initialized = true;
    ESP_LOGI(TAG, "Stub init complete (Shank=0x%02X, Foot=0x%02X)",
             (unsigned)IMU_I2C_ADDR_SHANK, (unsigned)IMU_I2C_ADDR_FOOT);
    return ESP_OK;
}

esp_err_t imu_driver_deinit(void)
{
    for (int i = 0; i < IMU_ID_COUNT; ++i) {
        (void)lsm6ds3_deinit(&s_imus[i]);
    }
    s_initialized = false;
    return ESP_OK;
}

esp_err_t imu_driver_read_dual_frame(dual_imu_frame_t *out_frame)
{
    if ((out_frame == NULL) || (!s_initialized)) {
        return (out_frame == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }

    memset(out_frame, 0, sizeof(*out_frame));
    out_frame->frame_timestamp_us = esp_timer_get_time();
    out_frame->shank_valid = (lsm6ds3_read_scaled(&s_imus[IMU_ID_SHANK], &out_frame->shank) == ESP_OK);
    out_frame->foot_valid = (lsm6ds3_read_scaled(&s_imus[IMU_ID_FOOT], &out_frame->foot) == ESP_OK);

    /* TODO(Phase 2): Subtract s_cal[IMU_ID_*] accel/gyro biases from read samples. */
    return ESP_OK;
}

esp_err_t imu_driver_set_calibration(imu_id_t id, const imu_calibration_t *cal)
{
    if ((id >= IMU_ID_COUNT) || (cal == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }
    s_cal[id] = *cal;
    return ESP_OK;
}

esp_err_t imu_driver_get_calibration(imu_id_t id, imu_calibration_t *out_cal)
{
    if ((id >= IMU_ID_COUNT) || (out_cal == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }
    *out_cal = s_cal[id];
    return ESP_OK;
}
