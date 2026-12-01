/**
 * @file hv_power_ctrl.h
 * @brief High-level controller coordinating the shared-SPI MCP41100 compliance
 *        digipot (45V-160V) and MCP4921 current-sink DAC (0-60 mA).
 *
 * CRITICAL BOOT SAFETY INVARIANT:
 *   PIN_HV_BOOST_EN MUST be configured as an output driven LOW (boost disabled)
 *   before any SPI transaction, and MUST remain LOW until MCP41100 has been
 *   explicitly written to the safe HV_COMPLIANCE_MIN_V (45.0f V) setting —
 *   overriding its mid-scale (0x80) power-on-reset wiper state — and MCP4921
 *   has been initialized to 0.0f mA.
 */

#ifndef STRIDEX_HV_POWER_CTRL_H
#define STRIDEX_HV_POWER_CTRL_H

#include <stdbool.h>
#include <stdint.h>

#include "driver/gpio.h"
#include "driver/spi_master.h"
#include "esp_attr.h"
#include "esp_err.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Configuration for the HV compliance and current-sink power stage.
 */
typedef struct {
    spi_host_device_t spi_host;         /**< Pre-initialized SPI host (BOARD_SPI_HOST) */
    SemaphoreHandle_t spi_bus_mutex;    /**< Mutex serializing shared SPI bus access */
    gpio_num_t boost_en_gpio;           /**< Boost converter enable GPIO (PIN_HV_BOOST_EN) */
    gpio_num_t cs_mcp41100_gpio;        /**< MCP41100 CS GPIO */
    gpio_num_t cs_mcp4921_gpio;         /**< MCP4921 CS GPIO */
    gpio_num_t ldac_mcp4921_gpio;       /**< Optional MCP4921 LDAC GPIO (or GPIO_NUM_NC) */
} hv_power_ctrl_config_t;

/**
 * @brief Snapshot of the HV compliance rail and current-sink control state.
 */
typedef struct {
    bool initialized;
    bool mcp41100_safe_min_programmed;  /**< True only after 0x80 POR state is overridden to 45.0 V */
    bool boost_enabled;
    float target_compliance_v;          /**< Clamped to [HV_COMPLIANCE_MIN_V, HV_COMPLIANCE_MAX_V] */
    float target_current_ma;            /**< Clamped to [STIM_CURRENT_MIN_MA, STIM_CURRENT_MAX_MA] */
    uint8_t last_wiper_code;
    uint16_t last_dac_code;
} hv_power_status_t;

/**
 * @brief Initialize HV power control in guaranteed safe-idle state.
 *
 * Enforced sequence:
 *   1. Drive PIN_HV_BOOST_EN LOW (disabled).
 *   2. Initialize MCP41100 over SPI and write safe 45.0 V minimum compliance wiper.
 *   3. Initialize MCP4921 over SPI and clamp current sink DAC to 0.0 mA.
 *   4. Leave PIN_HV_BOOST_EN LOW until explicitly enabled via hv_power_ctrl_set_boost_enable().
 */
esp_err_t hv_power_ctrl_init(const hv_power_ctrl_config_t *config);

/**
 * @brief Force safe idle and release SPI device handles.
 */
esp_err_t hv_power_ctrl_deinit(void);

/**
 * @brief Enable or disable the 12V-to-160V Nixie boost converter.
 *
 * Returns ESP_ERR_INVALID_STATE if enable == true is requested before
 * MCP41100 has been confirmed programmed to HV_COMPLIANCE_MIN_V (45.0 V).
 */
esp_err_t hv_power_ctrl_set_boost_enable(bool enable);

/**
 * @brief Trim boost converter compliance voltage in [45.0f, 160.0f] V via MCP41100.
 */
esp_err_t hv_power_ctrl_set_compliance_voltage_v(float voltage_v);

/**
 * @brief Program low-side current sink setpoint in [0.0f, 60.0f] mA via MCP4921.
 */
esp_err_t hv_power_ctrl_set_target_current_ma(float current_ma);

/**
 * @brief Immediately disable boost rail, clamp DAC to 0 mA, and trim pot to 45 V.
 */
esp_err_t hv_power_ctrl_force_safe_idle(void);

/**
 * @brief IRAM-resident (IRAM_ATTR) fast kill: pulls PIN_HV_BOOST_EN LOW directly inside an ISR.
 *
 * Defined with IRAM_ATTR in hv_power_ctrl.c; safe to invoke from
 * PIN_CROWBAR_FAULT_IN and PIN_ESTOP_IN GPIO ISRs.
 */
void hv_power_ctrl_disable_boost_isr(void);

/**
 * @brief Read the current power stage status snapshot.
 */
esp_err_t hv_power_ctrl_get_status(hv_power_status_t *out_status);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_HV_POWER_CTRL_H */
