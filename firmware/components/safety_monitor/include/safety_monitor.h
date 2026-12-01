/**
 * @file safety_monitor.h
 * @brief System-wide safety supervisor, fault latch manager, AQV254 pre-stim
 *        diagnostic coordinator, hardware interlock ISRs, and watchdog manager.
 *
 * CRITICAL HARDWARE INTERRUPT CONTRACT (IRAM_ATTR):
 *   The GPIO interrupt handlers attached to PIN_CROWBAR_FAULT_IN (165V SCR
 *   crowbar LM311N + BT151) and PIN_ESTOP_IN (physical emergency-stop switch)
 *   MUST be placed in IRAM (IRAM_ATTR) and MUST IMMEDIATELY:
 *     1. Drive all 4 H-bridge gate GPIOs (PIN_HBRIDGE_HS_A, PIN_HBRIDGE_LS_A,
 *        PIN_HBRIDGE_HS_B, PIN_HBRIDGE_LS_B) to their inactive levels
 *        (HBRIDGE_HS_INACTIVE_LEVEL / HBRIDGE_LS_INACTIVE_LEVEL -> all 4 MOSFETs OFF).
 *     2. Pull PIN_HV_BOOST_EN LOW (HV_BOOST_DISABLE_LEVEL) directly inside the ISR.
 *     3. Invoke the optional IRAM_ATTR estop_isr_cb (e.g., stim_driver_emergency_stop_isr).
 *     4. Only AFTER hardware outputs are neutralized, notify safety_monitor_task
 *        via xTaskNotifyFromISR() / xEventGroupSetBitsFromISR().
 */

#ifndef STRIDEX_SAFETY_MONITOR_H
#define STRIDEX_SAFETY_MONITOR_H

#include <stdbool.h>
#include <stdint.h>

#include "driver/gpio.h"
#include "electrode_diag.h"
#include "esp_attr.h"
#include "esp_err.h"
#include "freertos/FreeRTOS.h"
#include "freertos/event_groups.h"
#include "freertos/task.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Latched safety fault bitmask flags.
 */
typedef enum {
    SAFETY_FAULT_NONE              = 0U,
    SAFETY_FAULT_OVERCURRENT       = (1U << 0), /**< Shunt current >= STIM_OVERCURRENT_FAULT_MA */
    SAFETY_FAULT_OPEN_CIRCUIT      = (1U << 1), /**< Lead-off / electrode impedance > 5000 Ohm */
    SAFETY_FAULT_SHORT_CIRCUIT     = (1U << 2), /**< Electrode impedance < 200 Ohm */
    SAFETY_FAULT_CROWBAR_TRIP      = (1U << 3), /**< Hardware 165V SCR crowbar tripped */
    SAFETY_FAULT_ESTOP_PRESSED     = (1U << 4), /**< Physical E-stop or CLI/BLE E-stop active */
    SAFETY_FAULT_WATCHDOG          = (1U << 5), /**< Task or external watchdog violation */
    SAFETY_FAULT_CHARGE_IMBALANCE  = (1U << 6), /**< Asymmetric/unbalanced pulse detected */
    SAFETY_FAULT_PERIPHERAL_BUS    = (1U << 7)  /**< Critical SPI/I2C/ADC bus failure */
} safety_fault_flags_t;

/**
 * @brief High-level safety supervisor states.
 */
typedef enum {
    SAFETY_STATE_BOOT = 0,
    SAFETY_STATE_SAFE_IDLE,
    SAFETY_STATE_DIAG_RUNNING,
    SAFETY_STATE_READY,
    SAFETY_STATE_FAULT_LATCHED
} safety_state_t;

/**
 * @brief IRAM-resident ISR callback invoked directly from crowbar / E-stop ISRs.
 */
typedef void (*safety_estop_isr_cb_t)(void);

/**
 * @brief Task-context callback invoked when any software or hardware fault latches.
 */
typedef void (*safety_estop_task_cb_t)(uint32_t fault_mask);

/**
 * @brief Initialization configuration for safety_monitor.
 */
typedef struct {
    EventGroupHandle_t sys_events;          /**< Shared system/safety FreeRTOS event group */
    gpio_num_t crowbar_fault_gpio;          /**< PIN_CROWBAR_FAULT_IN */
    gpio_num_t estop_in_gpio;               /**< PIN_ESTOP_IN */
    gpio_num_t ext_wdt_feed_gpio;           /**< PIN_EXT_WDT_FEED (or GPIO_NUM_NC) */
    electrode_diag_config_t diag_cfg;       /**< AQV254 + 50 kHz impedance config */
    safety_estop_isr_cb_t estop_isr_cb;     /**< IRAM_ATTR callback (stim_driver_emergency_stop_isr) */
    safety_estop_task_cb_t estop_task_cb;   /**< Task-context kill callback */
} safety_monitor_config_t;

/**
 * @brief Initialize safety monitor, electrode diagnostics, and hardware interlock ISRs.
 */
esp_err_t safety_monitor_init(const safety_monitor_config_t *config);

/**
 * @brief Deinitialize safety monitor and detach interlock ISRs.
 */
esp_err_t safety_monitor_deinit(void);

/**
 * @brief Register the Core 1 safety_monitor_task handle notified by fault ISRs.
 */
esp_err_t safety_monitor_set_notify_task(TaskHandle_t safety_task);

/**
 * @brief Run mandatory pre-stimulation AQV254 50 kHz electrode impedance check.
 */
esp_err_t safety_monitor_run_pre_stim_check(electrode_diag_result_t *out_diag);

/**
 * @brief Latch one or more safety_fault_flags_t and immediately inhibit stimulation.
 */
void safety_monitor_raise_fault(uint32_t fault_flags);

/**
 * @brief Attempt to clear latched faults after verifying hardware interlocks are clear.
 */
esp_err_t safety_monitor_clear_faults(void);

/**
 * @brief Returns true only when SAFETY_STATE_READY, zero faults, and diag relay is OFF.
 */
bool safety_monitor_is_safe_to_stim(void);

/**
 * @brief Return active latched fault bitmask (combination of safety_fault_flags_t).
 */
uint32_t safety_monitor_get_fault_mask(void);

/**
 * @brief Return current safety supervisor state.
 */
safety_state_t safety_monitor_get_state(void);

/**
 * @brief Periodic 100 Hz safety supervision tick (Core 1 safety_monitor_task).
 */
void safety_monitor_poll(void);

/**
 * @brief Feed internal ESP-IDF Task WDT and optional external hardware watchdog pin.
 */
void safety_monitor_feed_watchdog(void);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_SAFETY_MONITOR_H */
