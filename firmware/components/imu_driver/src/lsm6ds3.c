/**
 * @file lsm6ds3.c
 * @brief Phase 1 stub implementation for ST LSM6DS3 over ESP-IDF i2c_master.
 */

#include "lsm6ds3.h"

#include <string.h>

#include "esp_log.h"
#include "esp_timer.h"

static const char *TAG = "lsm6ds3";

esp_err_t lsm6ds3_init(lsm6ds3_handle_t *handle, const lsm6ds3_config_t *config)
{
    if ((handle == NULL) || (config == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(handle, 0, sizeof(*handle));
    handle->i2c_addr = config->i2c_addr;
    handle->accel_lsb_to_g = 0.000244f;   /* Default placeholder for +/-8g */
    handle->gyro_lsb_to_dps = 0.035f;     /* Default placeholder for +/-1000 dps */
    handle->initialized = true;

    /* TODO(Phase 2): Call i2c_master_bus_add_device(), verify WHO_AM_I (0x69),
     * and program CTRL1_XL, CTRL2_G, CTRL3_C (BDU=1, IF_INC=1). */
    ESP_LOGI(TAG, "Stub init (addr=0x%02X, scl=%lu Hz)",
             (unsigned)config->i2c_addr, (unsigned long)config->scl_speed_hz);
    return ESP_OK;
}

esp_err_t lsm6ds3_deinit(lsm6ds3_handle_t *handle)
{
    if (handle == NULL) {
        return ESP_ERR_INVALID_ARG;
    }
    handle->initialized = false;
    handle->i2c_dev = NULL;
    return ESP_OK;
}

esp_err_t lsm6ds3_verify_who_am_i(lsm6ds3_handle_t *handle, uint8_t *out_id)
{
    if ((handle == NULL) || (!handle->initialized)) {
        return ESP_ERR_INVALID_STATE;
    }
    if (out_id != NULL) {
        *out_id = LSM6DS3_WHO_AM_I_VAL;
    }
    /* TODO(Phase 2): Read LSM6DS3_REG_WHO_AM_I via i2c_master_transmit_receive(). */
    return ESP_OK;
}

esp_err_t lsm6ds3_read_raw(lsm6ds3_handle_t *handle, lsm6ds3_raw_sample_t *out_raw)
{
    if ((handle == NULL) || (!handle->initialized) || (out_raw == NULL)) {
        return (out_raw == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }

    memset(out_raw, 0, sizeof(*out_raw));
    out_raw->timestamp_us = esp_timer_get_time();
    /* TODO(Phase 2): Burst-read 14 bytes starting at LSM6DS3_REG_OUT_TEMP_L. */
    return ESP_OK;
}

esp_err_t lsm6ds3_read_scaled(lsm6ds3_handle_t *handle, lsm6ds3_scaled_sample_t *out_scaled)
{
    if ((handle == NULL) || (!handle->initialized) || (out_scaled == NULL)) {
        return (out_scaled == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }

    memset(out_scaled, 0, sizeof(*out_scaled));
    out_scaled->timestamp_us = esp_timer_get_time();
    /* TODO(Phase 2): Call lsm6ds3_read_raw() and apply LSB scale factors. */
    return ESP_OK;
}
