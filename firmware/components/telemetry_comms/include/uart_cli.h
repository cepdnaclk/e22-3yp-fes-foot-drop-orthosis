/**
 * @file uart_cli.h
 * @brief Core 0 UART0 command-line parser and bench diagnostic logger interface.
 */

#ifndef STRIDEX_UART_CLI_H
#define STRIDEX_UART_CLI_H

#include <stdint.h>

#include "driver/gpio.h"
#include "esp_err.h"
#include "telemetry_protocol.h"

#ifdef __cplusplus
extern "C" {
#endif

typedef struct {
    int uart_num;                   /**< BOARD_CLI_UART_NUM (UART_NUM_0) */
    int baud_rate;                  /**< BOARD_CLI_UART_BAUD (115200) */
    gpio_num_t tx_gpio;
    gpio_num_t rx_gpio;
} uart_cli_config_t;

esp_err_t uart_cli_init(const uart_cli_config_t *config);
esp_err_t uart_cli_poll_command(telemetry_cmd_t *out_cmd, uint32_t timeout_ms);
esp_err_t uart_cli_print_telemetry(const telemetry_frame_t *frame);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_UART_CLI_H */
