/**
 * @file mcp4921.h
 * @brief Driver interface for the Microchip MCP4921 12-bit SPI DAC driving the
 *        low-side constant-current sink (LM358N + IRF640N + 10.0 Ohm shunt).
 */

#ifndef STRIDEX_MCP4921_H
#define STRIDEX_MCP4921_H

#include <stdbool.h>
#include <stdint.h>

#include "driver/gpio.h"
#include "driver/spi_master.h"
#include "esp_err.h"

#ifdef __cplusplus
extern "C" {
#endif

/** MCP4921 16-bit frame control bits [15:12] */
#define MCP4921_CFG_BUFFERED        (1U << 14)   /**< Vref input buffered */
#define MCP4921_CFG_GAIN_1X         (1U << 13)   /**< Output gain = 1x (Vout = Vref * D / 4096) */
#define MCP4921_CFG_ACTIVE          (1U << 12)   /**< Active mode (0 = shutdown / high-Z) */

/**
 * @brief Initialization configuration for MCP4921 on the shared SPI bus.
 */
typedef struct {
    spi_host_device_t spi_host;     /**< Pre-initialized SPI host (e.g., BOARD_SPI_HOST) */
    gpio_num_t cs_gpio;             /**< Chip-select GPIO (e.g., PIN_SPI_CS_MCP4921) */
    gpio_num_t ldac_gpio;           /**< Optional LDAC latch GPIO (GPIO_NUM_NC if tied low) */
    int clock_speed_hz;             /**< SPI clock rate in Hz (<= 20 MHz) */
    float vref_mv;                  /**< Precision reference voltage in mV (2500.0f) */
    bool vref_buffered;             /**< Enable internal Vref input buffer */
} mcp4921_config_t;

/**
 * @brief Runtime handle for an MCP4921 device instance.
 */
typedef struct {
    spi_device_handle_t spi_dev;
    gpio_num_t ldac_gpio;
    float vref_mv;
    bool vref_buffered;
    uint16_t current_code;
    bool initialized;
    bool shutdown_active;
} mcp4921_handle_t;

/**
 * @brief Attach MCP4921 to the shared SPI bus and clamp output to 0 mV (0 mA).
 */
esp_err_t mcp4921_init(mcp4921_handle_t *handle, const mcp4921_config_t *config);

/**
 * @brief Detach MCP4921 from the SPI bus after clamping output to 0 mV.
 */
esp_err_t mcp4921_deinit(mcp4921_handle_t *handle);

/**
 * @brief Write raw 12-bit DAC code (strictly clamped to DAC_MCP4921_MAX_SAFE_CODE).
 */
esp_err_t mcp4921_set_raw(mcp4921_handle_t *handle, uint16_t code_12bit);

/**
 * @brief Set DAC output voltage in millivolts (clamped to [0, DAC_MCP4921_MAX_OUT_MV]).
 */
esp_err_t mcp4921_set_voltage_mv(mcp4921_handle_t *handle, float voltage_mv);

/**
 * @brief Place MCP4921 output stage into shutdown mode (0 mA sink command).
 */
esp_err_t mcp4921_shutdown(mcp4921_handle_t *handle);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_MCP4921_H */
