/**
 * @file system_context.h
 * @brief Central shared bus ownership, FreeRTOS IPC handles, and memory domain
 *        rules for the StrideX dual-core ESP32-S3 N16R8 firmware.
 *
 * ARCHITECTURAL MEMORY DOMAIN RULE (ESP32-S3 N16R8 — 8 MB Octal PSRAM):
 *   - CONFIG_SPIRAM_USE_CAPS_ALLOC=y keeps default malloc() and FreeRTOS task
 *     stacks strictly in Internal SRAM (MALLOC_CAP_INTERNAL).
 *   - Core 1 (Real-Time Deterministic Domain): ALL task stacks, ISRs (IRAM_ATTR),
 *     ISR-shared state (DRAM_ATTR), and stimulation/ADC buffers MUST reside in
 *     Internal SRAM (MALLOC_CAP_INTERNAL). NEVER place Core 1 RT data in PSRAM.
 *   - Core 0 (System & Comms Domain): Reserve 8 MB Octal PSRAM (MALLOC_CAP_SPIRAM)
 *     for NimBLE host allocations (CONFIG_BT_NIMBLE_MEM_ALLOC_MODE_EXTERNAL=y),
 *     telemetry ring buffers, and offline session log caches.
 */

#ifndef STRIDEX_SYSTEM_CONTEXT_H
#define STRIDEX_SYSTEM_CONTEXT_H

#include <stdbool.h>
#include <stdint.h>

#include "driver/i2c_master.h"
#include "driver/spi_master.h"
#include "esp_adc/adc_cali.h"
#include "esp_adc/adc_oneshot.h"
#include "freertos/FreeRTOS.h"
#include "freertos/event_groups.h"
#include "freertos/queue.h"
#include "freertos/semphr.h"
#include "freertos/task.h"
#include "gait_fsm.h"

#ifdef __cplusplus
extern "C" {
#endif

/** Shared system/safety EventGroup bits */
#define SYS_EVT_SAFE_TO_STIM    (1U << 0) /**< Cleared immediately on any fault or diag cycle */
#define SYS_EVT_FAULT_LATCHED   (1U << 1) /**< Set by safety_monitor on any hardware/SW fault */
#define SYS_EVT_ESTOP_ACTIVE    (1U << 2) /**< Set on physical E-stop or CLI/BLE E-stop */
#define SYS_EVT_DIAG_ACTIVE     (1U << 3) /**< Set while AQV254 50 kHz probe relay is engaged */
#define SYS_EVT_BLE_CONNECTED   (1U << 4) /**< Set while companion mobile app is connected */

/**
 * @brief Lightweight command sent from Core 1 gait_pipeline_task to stim_ctrl_task.
 */
typedef struct {
    gait_phase_t phase;
    bool stim_requested;
    float stim_intensity_scale;     /**< Closed-loop dorsiflexion modulation [0.0, 1.0] */
    int64_t timestamp_us;
} gait_to_stim_cmd_t;

/**
 * @brief Central system context owned by main and injected into components/tasks.
 */
typedef struct {
    /* Shared peripheral bus handles (initialized ONCE by main) */
    i2c_master_bus_handle_t i2c_bus;
    adc_oneshot_unit_handle_t adc1_unit;
    adc_cali_handle_t adc1_cali;
    spi_host_device_t spi_host;

    /* Shared synchronization primitives */
    SemaphoreHandle_t spi_bus_mutex;
    SemaphoreHandle_t adc1_mutex;
    EventGroupHandle_t sys_events;

    /* Inter-task FreeRTOS queues */
    QueueHandle_t gait_to_stim_queue;   /**< Core 1 -> Core 1: gait_to_stim_cmd_t */
    QueueHandle_t telemetry_queue;      /**< Core 1 -> Core 0: telemetry_frame_t */
    QueueHandle_t cli_cmd_queue;        /**< Core 0 -> Core 1: telemetry_cmd_t */

    /* Core 1 (Real-Time Deterministic Domain) task handles */
    TaskHandle_t safety_task_handle;
    TaskHandle_t stim_task_handle;
    TaskHandle_t gait_task_handle;

    /* Core 0 (System & Comms Domain) task handles */
    TaskHandle_t telemetry_task_handle;
    TaskHandle_t cli_task_handle;
    TaskHandle_t housekeeping_task_handle;
} system_context_t;

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_SYSTEM_CONTEXT_H */
