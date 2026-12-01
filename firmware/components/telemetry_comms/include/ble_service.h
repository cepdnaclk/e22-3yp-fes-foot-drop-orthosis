/**
 * @file ble_service.h
 * @brief NimBLE 5.x GATT server interface pinned to Core 0 for 50 Hz binary
 *        telemetry notifications and remote clinician parameter commands.
 *
 * Memory Policy: NimBLE host allocations reside in 8 MB Octal PSRAM via
 * CONFIG_BT_NIMBLE_MEM_ALLOC_MODE_EXTERNAL=y so Core 1 internal SRAM stays free.
 */

#ifndef STRIDEX_BLE_SERVICE_H
#define STRIDEX_BLE_SERVICE_H

#include <stdbool.h>

#include "esp_err.h"
#include "telemetry_protocol.h"

#ifdef __cplusplus
extern "C" {
#endif

/** Callback invoked on Core 0 when a decoded command arrives via BLE GATT write. */
typedef void (*ble_cmd_rx_cb_t)(const telemetry_cmd_t *cmd);

/**
 * @brief Configuration for the StrideX NimBLE GATT server.
 */
typedef struct {
    const char *device_name;        /**< Advertised BLE GAP name (e.g., "StrideX-FES") */
    ble_cmd_rx_cb_t cmd_rx_cb;      /**< Optional callback for incoming GATT commands */
} ble_service_config_t;

esp_err_t ble_service_init(const ble_service_config_t *config);
esp_err_t ble_service_deinit(void);
esp_err_t ble_service_notify_telemetry(const telemetry_frame_t *frame);
bool ble_service_is_connected(void);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_BLE_SERVICE_H */
