/**
 * @file safety_monitor.c
 * @brief Phase 1 stub implementation for StrideX safety supervisor & interlock ISRs.
 */

#include "safety_monitor.h"

#include <string.h>

#include "board_pinout.h"
#include "esp_log.h"
#include "system_limits.h"

static const char *TAG = "safety_monitor";

typedef struct {
    safety_monitor_config_t cfg;
    TaskHandle_t notify_task;
    volatile uint32_t fault_mask;
    volatile safety_state_t state;
    bool initialized;
} safety_ctx_t;

static DRAM_ATTR safety_ctx_t s_safety = {
    .fault_mask = SAFETY_FAULT_NONE,
    .state = SAFETY_STATE_BOOT,
    .initialized = false,
};

/**
 * @brief IRAM-resident hardware fault ISR template for PIN_CROWBAR_FAULT_IN and PIN_ESTOP_IN.
 *
 * Enforced fast-path order:
 *   1. Immediately force all 4 H-bridge gate GPIOs to inactive levels (MOSFETs OFF).
 *   2. Immediately pull PIN_HV_BOOST_EN LOW.
 *   3. Invoke registered IRAM_ATTR estop_isr_cb (stim_driver_emergency_stop_isr).
 *   4. Latch fault flag and notify Core 1 safety_monitor_task.
 */
static void IRAM_ATTR safety_hw_fault_isr_handler(void *arg)
{
    const uint32_t fault_flag = (uint32_t)(uintptr_t)arg;

    /* TODO(Phase 2): Directly drive PIN_HBRIDGE_HS_A/B to HBRIDGE_HS_INACTIVE_LEVEL,
     * PIN_HBRIDGE_LS_A/B to HBRIDGE_LS_INACTIVE_LEVEL, and PIN_HV_BOOST_EN to
     * HV_BOOST_DISABLE_LEVEL via IRAM-safe gpio_ll_set_level() before callback/notify. */
    if (s_safety.cfg.estop_isr_cb != NULL) {
        s_safety.cfg.estop_isr_cb();
    }

    s_safety.fault_mask |= fault_flag;
    s_safety.state = SAFETY_STATE_FAULT_LATCHED;

    if (s_safety.notify_task != NULL) {
        BaseType_t hp_task_woken = pdFALSE;
        (void)xTaskNotifyFromISR(s_safety.notify_task, fault_flag, eSetBits, &hp_task_woken);
        if (hp_task_woken == pdTRUE) {
            portYIELD_FROM_ISR();
        }
    }
}

esp_err_t safety_monitor_init(const safety_monitor_config_t *config)
{
    if (config == NULL) {
        return ESP_ERR_INVALID_ARG;
    }

    memset(&s_safety, 0, sizeof(s_safety));
    s_safety.cfg = *config;
    s_safety.fault_mask = SAFETY_FAULT_NONE;
    s_safety.state = SAFETY_STATE_SAFE_IDLE;

    esp_err_t err = electrode_diag_init(&config->diag_cfg);
    if (err != ESP_OK) {
        return err;
    }

    /* Reference ISR handler to keep template verified by compiler until Phase 2 GPIO hookup. */
    (void)safety_hw_fault_isr_handler;

    /* TODO(Phase 2):
     * 1. Configure PIN_CROWBAR_FAULT_IN and PIN_ESTOP_IN with active-edge interrupts.
     * 2. Attach safety_hw_fault_isr_handler() with ESP_INTR_FLAG_IRAM.
     * 3. Configure optional PIN_EXT_WDT_FEED and register Core 1 RT tasks with esp_task_wdt.
     */
    s_safety.initialized = true;
    ESP_LOGI(TAG, "Stub init complete (crowbar_in=%d, estop_in=%d)",
             (int)config->crowbar_fault_gpio, (int)config->estop_in_gpio);
    return ESP_OK;
}

esp_err_t safety_monitor_deinit(void)
{
    (void)electrode_diag_force_disconnect();
    s_safety.initialized = false;
    s_safety.state = SAFETY_STATE_BOOT;
    return ESP_OK;
}

esp_err_t safety_monitor_set_notify_task(TaskHandle_t safety_task)
{
    s_safety.notify_task = safety_task;
    return ESP_OK;
}

esp_err_t safety_monitor_run_pre_stim_check(electrode_diag_result_t *out_diag)
{
    if (!s_safety.initialized) {
        return ESP_ERR_INVALID_STATE;
    }
    if (s_safety.fault_mask != SAFETY_FAULT_NONE) {
        return ESP_ERR_INVALID_STATE;
    }

    s_safety.state = SAFETY_STATE_DIAG_RUNNING;
    electrode_diag_result_t local_diag = {0};
    esp_err_t err = electrode_diag_measure(&local_diag);
    if (out_diag != NULL) {
        *out_diag = local_diag;
    }

    /* TODO(Phase 2): Latch SAFETY_FAULT_OPEN_CIRCUIT / SHORT_CIRCUIT on out-of-range impedance. */
    if (err == ESP_OK) {
        s_safety.state = SAFETY_STATE_READY;
    } else {
        s_safety.state = SAFETY_STATE_SAFE_IDLE;
    }
    return err;
}

void safety_monitor_raise_fault(uint32_t fault_flags)
{
    s_safety.fault_mask |= fault_flags;
    s_safety.state = SAFETY_STATE_FAULT_LATCHED;
    if (s_safety.cfg.estop_task_cb != NULL) {
        s_safety.cfg.estop_task_cb(s_safety.fault_mask);
    }
    ESP_LOGE(TAG, "Safety fault latched (mask=0x%08lX)", (unsigned long)s_safety.fault_mask);
}

esp_err_t safety_monitor_clear_faults(void)
{
    /* TODO(Phase 2): Verify PIN_CROWBAR_FAULT_IN and PIN_ESTOP_IN are physically inactive first. */
    s_safety.fault_mask = SAFETY_FAULT_NONE;
    s_safety.state = SAFETY_STATE_SAFE_IDLE;
    return ESP_OK;
}

bool safety_monitor_is_safe_to_stim(void)
{
    return (s_safety.initialized &&
            (s_safety.state == SAFETY_STATE_READY) &&
            (s_safety.fault_mask == SAFETY_FAULT_NONE) &&
            (!electrode_diag_is_relay_active()));
}

uint32_t safety_monitor_get_fault_mask(void)
{
    return s_safety.fault_mask;
}

safety_state_t safety_monitor_get_state(void)
{
    return s_safety.state;
}

void safety_monitor_poll(void)
{
    /* TODO(Phase 2): Poll hardware interlock pin levels, update EventGroup bits, feed WDT. */
    safety_monitor_feed_watchdog();
}

void safety_monitor_feed_watchdog(void)
{
    /* TODO(Phase 2): Call esp_task_wdt_reset() and toggle optional PIN_EXT_WDT_FEED. */
}
