/**
 * @file stim_driver.h
 * @brief Hardware-timed biphasic H-bridge pulse generator (MCPWM / GPTimer)
 *        driving 4x 6N137 optocouplers (IRF9640 HS / IRF640N LS) with mandatory
 *        shoot-through interlocks, inter-phase dead-time, and charge balancing.
 *
 * SAFETY CONTRACT:
 *   1. All 4 H-bridge gate GPIOs default to HBRIDGE_HS_INACTIVE_LEVEL /
 *      HBRIDGE_LS_INACTIVE_LEVEL (all 4 MOSFETs OFF).
 *   2. stim_driver_validate_params() strictly enforces zero net biphasic charge
 *      imbalance: Q_anodic == Q_cathodic (I_a * PW_a == I_c * PW_c within
 *      STIM_CHARGE_IMBALANCE_EPSILON_UC).
 *   3. stim_driver_emergency_stop_isr() is IRAM_ATTR and immediately drives all
 *      4 H-bridge gate GPIOs to their inactive states and pulls PIN_HV_BOOST_EN
 *      LOW directly inside the PIN_CROWBAR_FAULT_IN / PIN_ESTOP_IN ISR prior to
 *      notifying safety_monitor_task.
 */

#ifndef STRIDEX_STIM_DRIVER_H
#define STRIDEX_STIM_DRIVER_H

#include <stdbool.h>
#include <stdint.h>

#include "esp_attr.h"
#include "esp_err.h"
#include "freertos/FreeRTOS.h"
#include "freertos/event_groups.h"
#include "shunt_monitor.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Supported charge-balanced biphasic waveform topologies.
 */
typedef enum {
    STIM_WAVEFORM_SYMMETRIC_BIPHASIC = 0,   /**< I_a == I_c and PW_a == PW_c */
    STIM_WAVEFORM_ASYMMETRIC_BIPHASIC       /**< Balanced asymmetric: I_a * PW_a == I_c * PW_c */
} stim_waveform_mode_t;

/**
 * @brief Operational state machine for the stimulation output stage.
 */
typedef enum {
    STIM_STATE_UNINIT = 0,
    STIM_STATE_IDLE,                        /**< Safe idle: all 4 MOSFETs OFF, DAC = 0 mA */
    STIM_STATE_ARMED,                       /**< Pre-stim checks passed, awaiting gait trigger */
    STIM_STATE_ACTIVE,                      /**< Actively delivering hardware-timed biphasic pulses */
    STIM_STATE_FAULT_LOCKOUT                /**< Latched fault/E-stop: requires explicit recovery */
} stim_state_t;

/**
 * @brief Biphasic stimulation pulse parameters validated against system_limits.h.
 *
 * Charge balance invariant (enforced by stim_driver_validate_params):
 *   Q_anodic  = anodic_current_ma  * anodic_pw_us  * 1e-3 [uC]
 *   Q_cathodic = cathodic_current_ma * cathodic_pw_us * 1e-3 [uC]
 *   |Q_anodic - Q_cathodic| <= STIM_CHARGE_IMBALANCE_EPSILON_UC
 */
typedef struct {
    stim_waveform_mode_t mode;
    float anodic_current_ma;                /**< Anodic phase current (0..60 mA) */
    uint32_t anodic_pw_us;                  /**< Anodic phase pulse width (50..500 us) */
    float cathodic_current_ma;              /**< Cathodic phase current (0..60 mA) */
    uint32_t cathodic_pw_us;                /**< Cathodic phase pulse width (50..500 us) */
    uint32_t interphase_deadtime_us;        /**< Inter-phase dead-time (>= 20 us) */
    uint32_t frequency_hz;                  /**< Pulse train frequency (20..50 Hz) */
    uint32_t ramp_up_ms;                    /**< Trapezoidal ramp-up time (ms) */
    uint32_t ramp_down_ms;                  /**< Trapezoidal ramp-down time (ms) */
} stim_pulse_params_t;

/**
 * @brief Initialization configuration for stim_driver.
 */
typedef struct {
    EventGroupHandle_t sys_events;          /**< Shared safety/system FreeRTOS event group */
    shunt_monitor_config_t shunt_cfg;       /**< Shared ADC1 configuration for 10 Ohm shunt */
} stim_driver_config_t;

/**
 * @brief Initialize H-bridge gate GPIOs in safe OFF state, MCPWM/GPTimer, and shunt monitor.
 */
esp_err_t stim_driver_init(const stim_driver_config_t *config);

/**
 * @brief Stop all output, force MOSFETs OFF, and release timer/MCPWM resources.
 */
esp_err_t stim_driver_deinit(void);

/**
 * @brief Validate pulse parameters against hard bounds AND zero net charge imbalance.
 *
 * Checks:
 *   - Current within [STIM_CURRENT_MIN_MA, STIM_CURRENT_MAX_MA]
 *   - Pulse widths within [STIM_PULSE_WIDTH_MIN_US, STIM_PULSE_WIDTH_MAX_US]
 *   - Inter-phase dead-time within [STIM_INTERPHASE_DEADTIME_MIN_US, STIM_INTERPHASE_DEADTIME_MAX_US]
 *   - Frequency within [STIM_FREQ_MIN_HZ, STIM_FREQ_MAX_HZ]
 *   - Per-phase charge <= STIM_MAX_CHARGE_PER_PHASE_UC
 *   - Zero net biphasic charge imbalance: |Q_anodic - Q_cathodic| <= STIM_CHARGE_IMBALANCE_EPSILON_UC
 *   - Symmetric mode equality check (I_a == I_c and PW_a == PW_c)
 */
esp_err_t stim_driver_validate_params(const stim_pulse_params_t *params);

/**
 * @brief Apply validated biphasic pulse parameters to the active waveform profile.
 */
esp_err_t stim_driver_configure(const stim_pulse_params_t *params);

/**
 * @brief Arm the stimulation stage after safety_monitor confirms safe impedance and no faults.
 */
esp_err_t stim_driver_arm(void);

/**
 * @brief Start continuous biphasic stimulation (with trapezoidal ramp-up).
 */
esp_err_t stim_driver_start(void);

/**
 * @brief Stop stimulation smoothly via trapezoidal ramp-down to safe idle.
 */
esp_err_t stim_driver_stop(void);

/**
 * @brief Fire a single hardware-timed charge-balanced biphasic pulse (for closed-loop / bench test).
 */
esp_err_t stim_driver_trigger_single_pulse(shunt_sample_t *out_shunt_sample);

/**
 * @brief Task-context emergency stop: immediately kills H-bridge, boost rail, DAC, and latches lockout.
 */
void stim_driver_emergency_stop(void);

/**
 * @brief IRAM-resident (IRAM_ATTR) hardware kill called directly inside PIN_CROWBAR_FAULT_IN / PIN_ESTOP_IN ISRs.
 *
 * Defined with IRAM_ATTR in stim_driver.c. Immediately drives PIN_HBRIDGE_HS_A,
 * PIN_HBRIDGE_LS_A, PIN_HBRIDGE_HS_B, PIN_HBRIDGE_LS_B to their inactive levels
 * (all 4 MOSFETs OFF) and pulls PIN_HV_BOOST_EN LOW before safety_monitor_task is notified.
 */
void stim_driver_emergency_stop_isr(void);

/**
 * @brief Clear STIM_STATE_FAULT_LOCKOUT after safety_monitor clears all active faults.
 */
esp_err_t stim_driver_clear_lockout(void);

/**
 * @brief Return current stimulation driver state.
 */
stim_state_t stim_driver_get_state(void);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_STIM_DRIVER_H */
