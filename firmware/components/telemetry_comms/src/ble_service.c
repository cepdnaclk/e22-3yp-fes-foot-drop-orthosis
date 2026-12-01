/**
 * @file ble_service.c
 * @brief Phase 1 stub implementation for Core 0 NimBLE 5.x GATT server.
 */

#include "ble_service.h"

#include <string.h>

#include "esp_log.h"

static const char *TAG = "ble_service";

static ble_service_config_t s_cfg;
static bool s_initialized = false;
static bool s_connected = false;

esp_err_t ble_service_init(const ble_service_config_t *config)
{
    if (config == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    s_cfg = *config;
    s_connected = false;
    s_initialized = true;

    /* TODO(Phase 2): Initialize NimBLE host pinned to Core 0, register custom GATT
     * telemetry notify & command write characteristics, and start BLE advertising. */
    ESP_LOGI(TAG, "Stub init (device_name=%s)",
             (s_cfg.device_name != NULL) ? s_cfg.device_name : "StrideX-FES");
    return ESP_OK;
}

esp_err_t ble_service_deinit(void)
{
    s_connected = false;
    s_initialized = false;
    return ESP_OK;
}

esp_err_t ble_service_notify_telemetry(const telemetry_frame_t *frame)
{
    if ((!s_initialized) || (frame == NULL)) {
        return (frame == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }
    if (!s_connected) {
        return ESP_OK;
    }

    /* TODO(Phase 2): Send binary telemetry_frame_t via ble_gatts_notify_custom(). */
    return ESP_OK;
}

bool ble_service_is_connected(void)
{
    return s_connected;
}
