/**
 * @file mcp41100.h
 * @brief Driver interface for the Microchip MCP41100 8-bit 100 kOhm SPI
 *        digital potentiometer trimming the 12V-to-160V Nixie boost feedback.
 */

#ifndef STRIDEX_MCP41100_H
#define STRIDEX_MCP41100_H

#include <stdbool.h>
#include <stdint.h>

#include "driver/gpio.h"
#include "driver/spi_master.h"
#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

/** MCP41100 SPI command bytes (Potentiometer 0) */
#define MCP41100_CMD_WRITE_POT0     (0x11U)
#define MCP41100_CMD_SHUTDOWN_POT0  (0x21U)

/**
 * @brief Initialization configuration for MCP41100 on the shared SPI bus.
 */
typedef struct {
    spi_host_device_t spi_host;     /**< Pre-initialized SPI host (e.g., BOARD_SPI_HOST) */
    gpio_num_t cs_gpio;             /**< Chip-select GPIO (e.g., PIN_SPI_CS_MCP41100) */
    int clock_speed_hz;             /**< SPI clock rate in Hz (<= 10 MHz) */
    uint8_t safe_boot_wiper;        /**< Wiper code corresponding to HV_COMPLIANCE_MIN_V (45 V) */
} mcp41100_config_t;

/**
 * @brief Runtime handle for an MCP41100 device instance.
 */
typedef struct {
    spi_device_handle_t spi_dev;
    uint8_t current_wiper;
    bool initialized;
    bool shutdown_active;
} mcp41100_handle_t;

/**
 * @brief Attach MCP41100 to the shared SPI bus and immediately override its
 *        mid-scale (0x80) POR state with config->safe_boot_wiper.
 */
esp_err_t mcp41100_init(mcp41100_handle_t *handle, const mcp41100_config_t *config);

/**
 * @brief Detach MCP41100 from the SPI bus.
 */
esp_err_t mcp41100_deinit(mcp41100_handle_t *handle);

/**
 * @brief Write an 8-bit wiper position (0..255) to Potentiometer 0.
 */
esp_err_t mcp41100_set_wiper(mcp41100_handle_t *handle, uint8_t wiper_code);

/**
 * @brief Enter MCP41100 software shutdown mode.
 */
esp_err_t mcp41100_shutdown(mcp41100_handle_t *handle);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_MCP41100_H */
