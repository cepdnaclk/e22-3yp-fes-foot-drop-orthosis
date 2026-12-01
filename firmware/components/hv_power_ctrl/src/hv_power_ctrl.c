/**
 * @file hv_power_ctrl.c
 * @brief Phase 1 stub coordinator for MCP41100 HV boost trim + MCP4921 DAC.
 */

#include "hv_power_ctrl.h"

#include <string.h>

#include "board_pinout.h"
#include "esp_log.h"
#include "mcp41100.h"
#include "mcp4921.h"
#include "system_limits.h"

static const char *TAG = "hv_power_ctrl";

typedef struct {
    hv_power_ctrl_config_t cfg;
    mcp41100_handle_t digipot;
    mcp4921_handle_t dac;
    hv_power_status_t status;
} hv_power_ctx_t;

static DRAM_ATTR hv_power_ctx_t s_ctx;

esp_err_t hv_power_ctrl_init(const hv_power_ctrl_config_t *config)
{
    if (config == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(&s_ctx, 0, sizeof(s_ctx));
    s_ctx.cfg = *config;

    /* Step 1 (Safety Invariant): Drive PIN_HV_BOOST_EN LOW before SPI init. */
    /* TODO(Phase 2): Configure boost_en_gpio as output and force HV_BOOST_DISABLE_LEVEL. */
    s_ctx.status.boost_enabled = false;
    s_ctx.status.mcp41100_safe_min_programmed = false;

    /* Step 2: Override MCP41100 mid-scale POR state (0x80) to safe 45.0 V min. */
    const mcp41100_config_t pot_cfg = {
        .spi_host = config->spi_host,
        .cs_gpio = config->cs_mcp41100_gpio,
        .clock_speed_hz = SPI_CLOCK_MCP41100_HZ,
        .safe_boot_wiper = MCP41100_WIPER_MIN_CODE,
    };
    esp_err_t err = mcp41100_init(&s_ctx.digipot, &pot_cfg);
    if (err != ESP_OK) {
        return err;
    }
    s_ctx.status.mcp41100_safe_min_programmed = true;
    s_ctx.status.target_compliance_v = HV_COMPLIANCE_MIN_V;
    s_ctx.status.last_wiper_code = s_ctx.digipot.current_wiper;

    /* Step 3: Clamp MCP4921 current sink DAC to 0.0 mA. */
    const mcp4921_config_t dac_cfg = {
        .spi_host = config->spi_host,
        .cs_gpio = config->cs_mcp4921_gpio,
        .ldac_gpio = config->ldac_mcp4921_gpio,
        .clock_speed_hz = SPI_CLOCK_MCP4921_HZ,
        .vref_mv = DAC_MCP4921_VREF_MV,
        .vref_buffered = true,
    };
    err = mcp4921_init(&s_ctx.dac, &dac_cfg);
    if (err != ESP_OK) {
        return err;
    }
    s_ctx.status.target_current_ma = STIM_CURRENT_MIN_MA;
    s_ctx.status.last_dac_code = 0U;
    s_ctx.status.initialized = true;

    ESP_LOGI(TAG, "Stub init complete (boost=OFF, Vcomp=%.1f V safe min, Iset=0.0 mA)",
             s_ctx.status.target_compliance_v);
    return ESP_OK;
}

esp_err_t hv_power_ctrl_deinit(void)
{
    if (!s_ctx.status.initialized) {
        return ESP_OK;
    }
    (void)hv_power_ctrl_force_safe_idle();
    (void)mcp4921_deinit(&s_ctx.dac);
    (void)mcp41100_deinit(&s_ctx.digipot);
    s_ctx.status.initialized = false;
    return ESP_OK;
}

esp_err_t hv_power_ctrl_set_boost_enable(bool enable)
{
    if (!s_ctx.status.initialized) {
        return ESP_ERR_INVALID_STATE;
    }
    if (enable && !s_ctx.status.mcp41100_safe_min_programmed) {
        ESP_LOGE(TAG, "Refusing HV boost enable: MCP41100 safe 45V min not programmed");
        return ESP_ERR_INVALID_STATE;
    }

    s_ctx.status.boost_enabled = enable;
    /* TODO(Phase 2): gpio_set_level(s_ctx.cfg.boost_en_gpio, enable ? HV_BOOST_ENABLE_LEVEL : HV_BOOST_DISABLE_LEVEL); */
    return ESP_OK;
}

esp_err_t hv_power_ctrl_set_compliance_voltage_v(float voltage_v)
{
    if (!s_ctx.status.initialized) {
        return ESP_ERR_INVALID_STATE;
    }
    if ((voltage_v < HV_COMPLIANCE_MIN_V) || (voltage_v > HV_COMPLIANCE_MAX_V)) {
        return ESP_ERR_INVALID_ARG;
    }

    s_ctx.status.target_compliance_v = voltage_v;
    /* TODO(Phase 2): Convert voltage_v using calibrated feedback resistor transfer function,
     * lock spi_bus_mutex, and call mcp41100_set_wiper(). */
    return ESP_OK;
}

esp_err_t hv_power_ctrl_set_target_current_ma(float current_ma)
{
    if (!s_ctx.status.initialized) {
        return ESP_ERR_INVALID_STATE;
    }
    if ((current_ma < STIM_CURRENT_MIN_MA) || (current_ma > STIM_CURRENT_MAX_MA)) {
        return ESP_ERR_INVALID_ARG;
    }

    const float dac_mv = current_ma * STIM_SHUNT_RESISTANCE_OHM;
    /* TODO(Phase 2): Acquire spi_bus_mutex before SPI write. */
    esp_err_t err = mcp4921_set_voltage_mv(&s_ctx.dac, dac_mv);
    if (err == ESP_OK) {
        s_ctx.status.target_current_ma = current_ma;
        s_ctx.status.last_dac_code = s_ctx.dac.current_code;
    }
    return err;
}

esp_err_t hv_power_ctrl_force_safe_idle(void)
{
    s_ctx.status.boost_enabled = false;
    /* TODO(Phase 2): Immediately drive PIN_HV_BOOST_EN LOW, DAC -> 0 mA, MCP41100 -> 45 V min. */
    if (s_ctx.status.initialized) {
        (void)mcp4921_set_raw(&s_ctx.dac, 0U);
        (void)mcp41100_set_wiper(&s_ctx.digipot, MCP41100_WIPER_MIN_CODE);
        s_ctx.status.target_current_ma = STIM_CURRENT_MIN_MA;
        s_ctx.status.target_compliance_v = HV_COMPLIANCE_MIN_V;
        s_ctx.status.last_dac_code = 0U;
        s_ctx.status.last_wiper_code = MCP41100_WIPER_MIN_CODE;
    }
    return ESP_OK;
}

void IRAM_ATTR hv_power_ctrl_disable_boost_isr(void)
{
    /* TODO(Phase 2): Directly drive PIN_HV_BOOST_EN to HV_BOOST_DISABLE_LEVEL via
     * IRAM-safe gpio_ll_set_level(&GPIO, PIN_HV_BOOST_EN, HV_BOOST_DISABLE_LEVEL). */
    s_ctx.status.boost_enabled = false;
}

esp_err_t hv_power_ctrl_get_status(hv_power_status_t *out_status)
{
    if (out_status == NULL) {
        return ESP_ERR_INVALID_ARG;
    }
    *out_status = s_ctx.status;
    return ESP_OK;
}
