/**
 * @file telemetry_comms.h
 * @brief Core 0 communications facade combining BLE 5.x (NimBLE) telemetry
 *        streaming and UART0 CLI command parsing.
 */

#ifndef STRIDEX_TELEMETRY_COMMS_H
#define STRIDEX_TELEMETRY_COMMS_H

#include <stdint.h>

#include "ble_service.h"
#include "esp_err.h"
#include "freertos/FreeRTOS.h"
#include "freertos/queue.h"
#include "telemetry_protocol.h"
#include "uart_cli.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
    ble_service_config_t ble_cfg;
    uart_cli_config_t cli_cfg;
    QueueHandle_t cmd_out_queue;    /**< Queue delivering telemetry_cmd_t to Core 1 */
} telemetry_comms_config_t;

esp_err_t telemetry_comms_init(const telemetry_comms_config_t *config);
esp_err_t telemetry_comms_publish_frame(telemetry_frame_t *frame);
esp_err_t telemetry_comms_poll_cli(uint32_t timeout_ms);
uint16_t telemetry_comms_crc16(const uint8_t *data, uint32_t len);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_TELEMETRY_COMMS_H */
