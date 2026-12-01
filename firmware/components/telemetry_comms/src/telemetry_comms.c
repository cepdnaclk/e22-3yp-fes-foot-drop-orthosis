/**
 * @file telemetry_comms.c
 * @brief Phase 1 stub implementation for Core 0 telemetry framing & command routing.
 */

#include "telemetry_comms.h"

#include <stddef.h>

#include "esp_log.h"

static const char *TAG = "telemetry_comms";

static telemetry_comms_config_t s_cfg;
static uint32_t s_seq_counter = 0U;
static bool s_initialized = false;

esp_err_t telemetry_comms_init(const telemetry_comms_config_t *config)
{
    if (config == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    s_cfg = *config;
    s_seq_counter = 0U;

    esp_err_t err = ble_service_init(&config->ble_cfg);
    if (err != ESP_OK) {
        return err;
    }
    err = uart_cli_init(&config->cli_cfg);
    if (err != ESP_OK) {
        return err;
    }

    s_initialized = true;
    ESP_LOGI(TAG, "Stub init complete (BLE + UART CLI ready)");
    return ESP_OK;
}

esp_err_t telemetry_comms_publish_frame(telemetry_frame_t *frame)
{
    if ((!s_initialized) || (frame == NULL)) {
        return (frame == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }

    frame->sync_word = TELEMETRY_SYNC_WORD;
    frame->version = TELEMETRY_PROTOCOL_VERSION;
    frame->seq_num = s_seq_counter++;
    frame->crc16 = telemetry_comms_crc16((const uint8_t *)frame,
                                         (uint32_t)offsetof(telemetry_frame_t, crc16));

    return ble_service_notify_telemetry(frame);
}

esp_err_t telemetry_comms_poll_cli(uint32_t timeout_ms)
{
    if (!s_initialized) {
        return ESP_ERR_INVALID_STATE;
    }

    telemetry_cmd_t cmd = {0};
    esp_err_t err = uart_cli_poll_command(&cmd, timeout_ms);
    if ((err == ESP_OK) && (cmd.opcode != TELEM_CMD_NOP) && (s_cfg.cmd_out_queue != NULL)) {
        (void)xQueueSend(s_cfg.cmd_out_queue, &cmd, 0);
    }
    return err;
}

uint16_t telemetry_comms_crc16(const uint8_t *data, uint32_t len)
{
    if (data == NULL) {
        return 0U;
    }
    (void)len;
    /* TODO(Phase 2): Compute CRC-16/CCITT-FALSE (poly 0x1021, init 0xFFFF). */
    return 0U;
}
