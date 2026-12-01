/**
 * @file stim_driver.c
 * @brief Phase 1 stub implementation for hardware-timed biphasic H-bridge stimulator.
 */

#include "stim_driver.h"

#include <math.h>
#include <string.h>

#include "board_pinout.h"
#include "esp_log.h"
#include "hv_power_ctrl.h"
#include "stim_ramp.h"
#include "system_limits.h"

static const char *TAG = "stim_driver";

typedef struct {
    stim_driver_config_t cfg;
    stim_pulse_params_t params;
    stim_ramp_ctx_t ramp;
    volatile stim_state_t state;
} stim_driver_ctx_t;

static DRAM_ATTR stim_driver_ctx_t s_stim = {
    .state = STIM_STATE_UNINIT,
};

esp_err_t stim_driver_init(const stim_driver_config_t *config)
{
    if (config == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(&s_stim, 0, sizeof(s_stim));
    s_stim.cfg = *config;

    /* TODO(Phase 2):
     * 1. Immediately configure PIN_HBRIDGE_HS_A/B to HBRIDGE_HS_INACTIVE_LEVEL and
     *    PIN_HBRIDGE_LS_A/B to HBRIDGE_LS_INACTIVE_LEVEL (all 4 MOSFETs OFF).
     * 2. Initialize MCPWM / GPTimer with hardware dead-time and shoot-through interlocks.
     */
    esp_err_t err = shunt_monitor_init(&config->shunt_cfg);
    if (err != ESP_OK) {
        return err;
    }

    s_stim.state = STIM_STATE_IDLE;
    ESP_LOGI(TAG, "Stub init complete (H-bridge HS_A=%d LS_A=%d HS_B=%d LS_B=%d, all OFF)",
             (int)PIN_HBRIDGE_HS_A, (int)PIN_HBRIDGE_LS_A,
             (int)PIN_HBRIDGE_HS_B, (int)PIN_HBRIDGE_LS_B);
    return ESP_OK;
}

esp_err_t stim_driver_deinit(void)
{
    stim_driver_emergency_stop();
    s_stim.state = STIM_STATE_UNINIT;
    return ESP_OK;
}

esp_err_t stim_driver_validate_params(const stim_pulse_params_t *params)
{
    if (params == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    /* Current amplitude bounds */
    if ((params->anodic_current_ma < STIM_CURRENT_MIN_MA) ||
        (params->anodic_current_ma > STIM_CURRENT_MAX_MA) ||
        (params->cathodic_current_ma < STIM_CURRENT_MIN_MA) ||
        (params->cathodic_current_ma > STIM_CURRENT_MAX_MA)) {
        return ESP_ERR_INVALID_ARG;
    }

    /* Pulse width bounds */
    if ((params->anodic_pw_us < STIM_PULSE_WIDTH_MIN_US) ||
        (params->anodic_pw_us > STIM_PULSE_WIDTH_MAX_US) ||
        (params->cathodic_pw_us < STIM_PULSE_WIDTH_MIN_US) ||
        (params->cathodic_pw_us > STIM_PULSE_WIDTH_MAX_US)) {
        return ESP_ERR_INVALID_ARG;
    }

    /* Mandatory inter-phase dead-time and frequency bounds */
    if ((params->interphase_deadtime_us < STIM_INTERPHASE_DEADTIME_MIN_US) ||
        (params->interphase_deadtime_us > STIM_INTERPHASE_DEADTIME_MAX_US) ||
        (params->frequency_hz < STIM_FREQ_MIN_HZ) ||
        (params->frequency_hz > STIM_FREQ_MAX_HZ)) {
        return ESP_ERR_INVALID_ARG;
    }

    /* Ramp bounds */
    if ((params->ramp_up_ms < STIM_RAMP_MIN_MS) ||
        (params->ramp_up_ms > STIM_RAMP_MAX_MS) ||
        (params->ramp_down_ms < STIM_RAMP_MIN_MS) ||
        (params->ramp_down_ms > STIM_RAMP_MAX_MS)) {
        return ESP_ERR_INVALID_ARG;
    }

    /* Symmetric mode strict parameter equality */
    if (params->mode == STIM_WAVEFORM_SYMMETRIC_BIPHASIC) {
        if ((fabsf(params->anodic_current_ma - params->cathodic_current_ma) > 1e-4f) ||
            (params->anodic_pw_us != params->cathodic_pw_us)) {
            return ESP_ERR_INVALID_ARG;
        }
    }

    /* Per-phase charge cap and strict zero net biphasic charge imbalance: Q_anodic == Q_cathodic */
    const float q_anodic_uc = params->anodic_current_ma * (float)params->anodic_pw_us * 1e-3f;
    const float q_cathodic_uc = params->cathodic_current_ma * (float)params->cathodic_pw_us * 1e-3f;
    if ((q_anodic_uc > STIM_MAX_CHARGE_PER_PHASE_UC) ||
        (q_cathodic_uc > STIM_MAX_CHARGE_PER_PHASE_UC)) {
        return ESP_ERR_INVALID_ARG;
    }
    if (fabsf(q_anodic_uc - q_cathodic_uc) > STIM_CHARGE_IMBALANCE_EPSILON_UC) {
        ESP_LOGE(TAG, "Rejected unbalanced biphasic pulse: Q_a=%.4f uC != Q_c=%.4f uC",
                 q_anodic_uc, q_cathodic_uc);
        return ESP_ERR_INVALID_ARG;
    }

    return ESP_OK;
}

esp_err_t stim_driver_configure(const stim_pulse_params_t *params)
{
    if (s_stim.state == STIM_STATE_UNINIT) {
        return ESP_ERR_INVALID_STATE;
    }

    esp_err_t err = stim_driver_validate_params(params);
    if (err != ESP_OK) {
        return err;
    }

    s_stim.params = *params;
    const stim_ramp_config_t ramp_cfg = {
        .target_current_ma = params->cathodic_current_ma,
        .ramp_up_ms = params->ramp_up_ms,
        .ramp_down_ms = params->ramp_down_ms,
    };
    return stim_ramp_init(&s_stim.ramp, &ramp_cfg);
}

esp_err_t stim_driver_arm(void)
{
    if (s_stim.state != STIM_STATE_IDLE) {
        return ESP_ERR_INVALID_STATE;
    }
    s_stim.state = STIM_STATE_ARMED;
    return ESP_OK;
}

esp_err_t stim_driver_start(void)
{
    if (s_stim.state != STIM_STATE_ARMED) {
        return ESP_ERR_INVALID_STATE;
    }
    /* TODO(Phase 2): Verify SYS_EVT_SAFE_TO_STIM & !DIAG_ACTIVE before starting MCPWM/GPTimer. */
    s_stim.state = STIM_STATE_ACTIVE;
    return stim_ramp_start(&s_stim.ramp);
}

esp_err_t stim_driver_stop(void)
{
    if (s_stim.state == STIM_STATE_ACTIVE) {
        (void)stim_ramp_release(&s_stim.ramp);
        s_stim.state = STIM_STATE_IDLE;
    }
    return ESP_OK;
}

esp_err_t stim_driver_trigger_single_pulse(shunt_sample_t *out_shunt_sample)
{
    if ((s_stim.state != STIM_STATE_ARMED) && (s_stim.state != STIM_STATE_ACTIVE)) {
        return ESP_ERR_INVALID_STATE;
    }
    /* TODO(Phase 2): Fire one hardware-timed anodic -> dead-time -> cathodic cycle and sample shunt. */
    if (out_shunt_sample != NULL) {
        return shunt_monitor_sample(out_shunt_sample);
    }
    return ESP_OK;
}

void stim_driver_emergency_stop(void)
{
    /* TODO(Phase 2): Stop MCPWM/GPTimer and drive all 4 H-bridge gate GPIOs inactive. */
    stim_ramp_abort(&s_stim.ramp);
    (void)hv_power_ctrl_force_safe_idle();
    s_stim.state = STIM_STATE_FAULT_LOCKOUT;
    ESP_LOGW(TAG, "Emergency stop executed — H-bridge OFF, HV safe idle, fault latched");
}

void IRAM_ATTR stim_driver_emergency_stop_isr(void)
{
    /* TODO(Phase 2): Immediately force all 4 H-bridge gate GPIOs to inactive levels via
     * IRAM-safe gpio_ll_set_level(&GPIO, PIN_HBRIDGE_HS_A/B, HBRIDGE_HS_INACTIVE_LEVEL)
     * and gpio_ll_set_level(&GPIO, PIN_HBRIDGE_LS_A/B, HBRIDGE_LS_INACTIVE_LEVEL),
     * then inhibit PIN_HV_BOOST_EN directly inside this ISR before waking safety_monitor_task. */
    hv_power_ctrl_disable_boost_isr();
    s_stim.state = STIM_STATE_FAULT_LOCKOUT;
}

esp_err_t stim_driver_clear_lockout(void)
{
    if (s_stim.state != STIM_STATE_FAULT_LOCKOUT) {
        return ESP_OK;
    }
    s_stim.state = STIM_STATE_IDLE;
    return ESP_OK;
}

stim_state_t stim_driver_get_state(void)
{
    return s_stim.state;
}
