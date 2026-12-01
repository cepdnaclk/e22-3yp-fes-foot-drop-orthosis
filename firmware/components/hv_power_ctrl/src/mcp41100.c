/**
 * @file mcp41100.c
 * @brief Phase 1 stub implementation for MCP41100 8-bit SPI digital pot.
 */

#include "mcp41100.h"

#include <string.h>

#include "esp_log.h"
#include "system_limits.h"

static const char *TAG = "mcp41100";

esp_err_t mcp41100_init(mcp41100_handle_t *handle, const mcp41100_config_t *config)
{
    if ((handle == NULL) || (config == NULL)) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(handle, 0, sizeof(*handle));
    handle->current_wiper = config->safe_boot_wiper;
    handle->initialized = true;
    handle->shutdown_active = false;

    /* TODO(Phase 2): spi_bus_add_device() and immediately transmit MCP41100_CMD_WRITE_POT0
     * with config->safe_boot_wiper to override the 0x80 POR mid-scale wiper state. */
    ESP_LOGI(TAG, "Stub init (CS=%d, safe_boot_wiper=0x%02X)", (int)config->cs_gpio, config->safe_boot_wiper);
    return ESP_OK;
}

esp_err_t mcp41100_deinit(mcp41100_handle_t *handle)
{
    if (handle == NULL) {
        return ESP_ERR_INVALID_ARG;
    }
    handle->initialized = false;
    handle->spi_dev = NULL;
    return ESP_OK;
}

esp_err_t mcp41100_set_wiper(mcp41100_handle_t *handle, uint8_t wiper_code)
{
    if ((handle == NULL) || (!handle->initialized)) {
        return ESP_ERR_INVALID_STATE;
    }

    handle->current_wiper = wiper_code;
    handle->shutdown_active = false;
    /* TODO(Phase 2): Transmit 16-bit SPI command [MCP41100_CMD_WRITE_POT0, wiper_code]. */
    return ESP_OK;
}

esp_err_t mcp41100_shutdown(mcp41100_handle_t *handle)
{
    if ((handle == NULL) || (!handle->initialized)) {
        return ESP_ERR_INVALID_STATE;
    }

    handle->shutdown_active = true;
    /* TODO(Phase 2): Transmit 16-bit SPI command [MCP41100_CMD_SHUTDOWN_POT0, 0x00]. */
    return ESP_OK;
}
