/**
 * @file mcp4921.c
 * @brief Phase 1 stub implementation for MCP4921 12-bit SPI DAC.
 */

#include "mcp4921.h"

#include <string.h>

#include "esp_log.h"
#include "system_limits.h"

static const char *TAG = "mcp4921";

esp_err_t mcp4921_init(mcp4921_handle_t *handle, const mcp4921_config_t *config)
{
    if ((handle == NULL) || (config == NULL) || (config->vref_mv <= 0.0f)) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(handle, 0, sizeof(*handle));
    handle->ldac_gpio = config->ldac_gpio;
    handle->vref_mv = config->vref_mv;
    handle->vref_buffered = config->vref_buffered;
    handle->current_code = 0U;
    handle->initialized = true;
    handle->shutdown_active = false;

    /* TODO(Phase 2): spi_bus_add_device(), configure optional LDAC GPIO, and write code 0 (0 mA). */
    ESP_LOGI(TAG, "Stub init (CS=%d, LDAC=%d, Vref=%.1f mV)",
             (int)config->cs_gpio, (int)config->ldac_gpio, config->vref_mv);
    return ESP_OK;
}

esp_err_t mcp4921_deinit(mcp4921_handle_t *handle)
{
    if (handle == NULL) {
        return ESP_ERR_INVALID_ARG;
    }
    handle->current_code = 0U;
    handle->initialized = false;
    handle->spi_dev = NULL;
    return ESP_OK;
}

esp_err_t mcp4921_set_raw(mcp4921_handle_t *handle, uint16_t code_12bit)
{
    if ((handle == NULL) || (!handle->initialized)) {
        return ESP_ERR_INVALID_STATE;
    }

    if (code_12bit > DAC_MCP4921_MAX_SAFE_CODE) {
        ESP_LOGW(TAG, "DAC code %u exceeds hard safe ceiling %u; clamping",
                 (unsigned)code_12bit, (unsigned)DAC_MCP4921_MAX_SAFE_CODE);
        code_12bit = DAC_MCP4921_MAX_SAFE_CODE;
    }

    handle->current_code = code_12bit;
    handle->shutdown_active = false;
    /* TODO(Phase 2): Transmit 16-bit SPI word [cfg_nibble | code_12bit] and pulse LDAC if used. */
    return ESP_OK;
}

esp_err_t mcp4921_set_voltage_mv(mcp4921_handle_t *handle, float voltage_mv)
{
    if ((handle == NULL) || (!handle->initialized)) {
        return ESP_ERR_INVALID_STATE;
    }

    if (voltage_mv < 0.0f) {
        voltage_mv = 0.0f;
    } else if (voltage_mv > DAC_MCP4921_MAX_OUT_MV) {
        voltage_mv = DAC_MCP4921_MAX_OUT_MV;
    }

    const float scaled = (voltage_mv / handle->vref_mv) * (float)(1U << DAC_MCP4921_RESOLUTION_BITS);
    uint16_t code = (uint16_t)scaled;
    return mcp4921_set_raw(handle, code);
}

esp_err_t mcp4921_shutdown(mcp4921_handle_t *handle)
{
    if ((handle == NULL) || (!handle->initialized)) {
        return ESP_ERR_INVALID_STATE;
    }

    handle->current_code = 0U;
    handle->shutdown_active = true;
    /* TODO(Phase 2): Transmit 16-bit SPI word with MCP4921_CFG_ACTIVE cleared. */
    return ESP_OK;
}
