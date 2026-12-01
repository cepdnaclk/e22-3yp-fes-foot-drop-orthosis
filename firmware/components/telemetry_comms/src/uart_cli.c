/**
 * @file uart_cli.c
 * @brief Phase 1 stub implementation for Core 0 UART0 CLI command parser.
 */

#include "uart_cli.h"

#include <string.h>

#include "esp_log.h"

static const char *TAG = "uart_cli";

static uart_cli_config_t s_cfg;
static bool s_initialized = false;

esp_err_t uart_cli_init(const uart_cli_config_t *config)
{
    if (config == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    s_cfg = *config;
    s_initialized = true;

    /* TODO(Phase 2): Install UART driver with RX ring buffer (allocated in PSRAM if large)
     * and parse interactive CLI commands (estop, diag, set_ma, set_pw, arm, status). */
    ESP_LOGI(TAG, "Stub init (UART%d @ %d baud)", s_cfg.uart_num, s_cfg.baud_rate);
    return ESP_OK;
}

esp_err_t uart_cli_poll_command(telemetry_cmd_t *out_cmd, uint32_t timeout_ms)
{
    if ((!s_initialized) || (out_cmd == NULL)) {
        return (out_cmd == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }
    (void)timeout_ms;

    memset(out_cmd, 0, sizeof(*out_cmd));
    out_cmd->opcode = TELEM_CMD_NOP;
    /* TODO(Phase 2): Read line from UART RX and decode into telemetry_cmd_t. */
    return ESP_ERR_TIMEOUT;
}

esp_err_t uart_cli_print_telemetry(const telemetry_frame_t *frame)
{
    if ((!s_initialized) || (frame == NULL)) {
        return (frame == NULL) ? ESP_ERR_INVALID_ARG : ESP_ERR_INVALID_STATE;
    }
    /* TODO(Phase 2): Optional formatted CLI/CSV telemetry output when enabled. */
    return ESP_OK;
}
