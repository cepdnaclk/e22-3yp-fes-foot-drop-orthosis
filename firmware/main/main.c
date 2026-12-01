/**
 * @file main.c
 * @brief StrideX FES Foot-Drop Orthosis firmware entry point (Phase 1 scaffold).
 *
 * Boot Sequence Invariants:
 *   1. Immediately force PIN_HV_BOOST_EN LOW, PIN_DIAG_ENABLE LOW, and all 4
 *      H-bridge gate GPIOs (HS_A, LS_A, HS_B, LS_B) to their inactive levels
 *      (all 4 MOSFETs OFF) BEFORE initializing any peripheral bus or radio.
 *   2. Initialize NVS and shared FreeRTOS synchronization primitives/queues.
 *   3. Initialize shared buses once: I2C_NUM_0, SPI2_HOST, ADC_UNIT_1.
 *   4. Initialize hv_power_ctrl so MCP41100 overrides its mid-scale (0x80) POR
 *      state to HV_COMPLIANCE_MIN_V (45.0 V) and MCP4921 clamps to 0.0 mA
 *      while PIN_HV_BOOST_EN remains LOW.
 *   5. Initialize stim_driver, safety_monitor, imu_driver, fsr_driver,
 *      gait_engine, and telemetry_comms.
 *   6. Spawn Core 1 real-time tasks (Internal SRAM stacks) and Core 0 comms tasks.
 */

#include <string.h>

#include "board_pinout.h"
#include "driver/gpio.h"
#include "driver/i2c_master.h"
#include "driver/spi_master.h"
#include "esp_adc/adc_oneshot.h"
#include "esp_err.h"
#include "esp_heap_caps.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/event_groups.h"
#include "freertos/queue.h"
#include "freertos/semphr.h"
#include "freertos/task.h"
#include "fsr_driver.h"
#include "gait_engine.h"
#include "hv_power_ctrl.h"
#include "imu_driver.h"
#include "nvs_flash.h"
#include "safety_monitor.h"
#include "stim_driver.h"
#include "system_context.h"
#include "system_limits.h"
#include "telemetry_comms.h"
#include "telemetry_protocol.h"

static const char *TAG = "stridex_main";

static system_context_t s_sys;

/* ========================================================================== */
/* Step 1: Boot-Time Safe Hardware Clamp                                      */
/* ========================================================================== */

static esp_err_t boot_force_safe_outputs(void)
{
    /* Force HV boost disabled FIRST before any SPI/I2C/ADC init. */
    const gpio_num_t hs_pins[] = { PIN_HBRIDGE_HS_A, PIN_HBRIDGE_HS_B };
    const gpio_num_t ls_pins[] = { PIN_HBRIDGE_LS_A, PIN_HBRIDGE_LS_B };

    const gpio_config_t out_cfg = {
        .pin_bit_mask = (1ULL << PIN_HV_BOOST_EN) |
                        (1ULL << PIN_DIAG_ENABLE) |
                        (1ULL << PIN_HBRIDGE_HS_A) |
                        (1ULL << PIN_HBRIDGE_LS_A) |
                        (1ULL << PIN_HBRIDGE_HS_B) |
                        (1ULL << PIN_HBRIDGE_LS_B),
        .mode = GPIO_MODE_OUTPUT,
        .pull_up_en = GPIO_PULLUP_DISABLE,
        .pull_down_en = GPIO_PULLDOWN_DISABLE,
        .intr_type = GPIO_INTR_DISABLE,
    };

    /* Set safe output latch levels prior to enabling output drivers */
    (void)gpio_set_level(PIN_HV_BOOST_EN, HV_BOOST_DISABLE_LEVEL);
    (void)gpio_set_level(PIN_DIAG_ENABLE, DIAG_ENABLE_INACTIVE_LEVEL);
    for (size_t i = 0; i < (sizeof(hs_pins) / sizeof(hs_pins[0])); ++i) {
        (void)gpio_set_level(hs_pins[i], HBRIDGE_HS_INACTIVE_LEVEL);
    }
    for (size_t i = 0; i < (sizeof(ls_pins) / sizeof(ls_pins[0])); ++i) {
        (void)gpio_set_level(ls_pins[i], HBRIDGE_LS_INACTIVE_LEVEL);
    }

    return gpio_config(&out_cfg);
}

/* ========================================================================== */
/* Safety Task-Context Emergency Kill Callback                                */
/* ========================================================================== */

static void on_safety_fault_task_cb(uint32_t fault_mask)
{
    stim_driver_emergency_stop();
    if (s_sys.sys_events != NULL) {
        xEventGroupClearBits(s_sys.sys_events, SYS_EVT_SAFE_TO_STIM);
        xEventGroupSetBits(s_sys.sys_events, SYS_EVT_FAULT_LATCHED);
    }
    ESP_LOGE(TAG, "System fault latched (mask=0x%08lX); stimulation inhibited",
             (unsigned long)fault_mask);
}

/* ========================================================================== */
/* Core 1 Real-Time Deterministic Tasks (Stacks Strictly in Internal SRAM)    */
/* ========================================================================== */

static void safety_monitor_task(void *arg)
{
    (void)arg;
    TickType_t last_wake = xTaskGetTickCount();
    ESP_LOGI(TAG, "Core %d: safety_monitor_task started (prio=%u)",
             xPortGetCoreID(), (unsigned)TASK_PRIO_SAFETY_MONITOR);

    for (;;) {
        safety_monitor_poll();
        vTaskDelayUntil(&last_wake, pdMS_TO_TICKS(SAFETY_LOOP_PERIOD_MS));
    }
}

static void stim_ctrl_task(void *arg)
{
    (void)arg;
    gait_to_stim_cmd_t cmd = {0};
    ESP_LOGI(TAG, "Core %d: stim_ctrl_task started (prio=%u)",
             xPortGetCoreID(), (unsigned)TASK_PRIO_STIM_CTRL);

    for (;;) {
        if (xQueueReceive(s_sys.gait_to_stim_queue, &cmd, pdMS_TO_TICKS(50)) == pdTRUE) {
            /* TODO(Phase 2): Gate stimulation against safety_monitor_is_safe_to_stim(),
             * step trapezoidal ramp, adjust MCP4921/MCP41100, and verify shunt feedback. */
            (void)cmd;
        }
    }
}

static void gait_pipeline_task(void *arg)
{
    (void)arg;
    TickType_t last_wake = xTaskGetTickCount();
    const float dt_sec = 1.0f / (float)GAIT_LOOP_FREQ_HZ;
    dual_imu_frame_t imu_frame = {0};
    fsr_frame_t fsr_frame = {0};
    gait_output_t gait_out = {0};

    ESP_LOGI(TAG, "Core %d: gait_pipeline_task started (prio=%u, %u Hz)",
             xPortGetCoreID(), (unsigned)TASK_PRIO_GAIT_PIPELINE, (unsigned)GAIT_LOOP_FREQ_HZ);

    for (;;) {
        (void)imu_driver_read_dual_frame(&imu_frame);
        (void)fsr_driver_read_frame(&fsr_frame);
        if (gait_engine_step(&imu_frame, &fsr_frame, dt_sec, &gait_out) == ESP_OK) {
            const gait_to_stim_cmd_t stim_cmd = {
                .phase = gait_out.phase,
                .stim_requested = gait_out.stim_requested,
                .stim_intensity_scale = gait_out.stim_intensity_scale,
                .timestamp_us = gait_out.timestamp_us,
            };
            (void)xQueueOverwrite(s_sys.gait_to_stim_queue, &stim_cmd);
        }
        vTaskDelayUntil(&last_wake, pdMS_TO_TICKS(GAIT_LOOP_PERIOD_MS));
    }
}

/* ========================================================================== */
/* Core 0 System & Communications Tasks                                       */
/* ========================================================================== */

static void telemetry_tx_task(void *arg)
{
    (void)arg;
    TickType_t last_wake = xTaskGetTickCount();
    telemetry_frame_t frame = {0};
    ESP_LOGI(TAG, "Core %d: telemetry_tx_task started (prio=%u, %u Hz)",
             xPortGetCoreID(), (unsigned)TASK_PRIO_TELEMETRY_TX, (unsigned)TELEMETRY_TX_FREQ_HZ);

    for (;;) {
        if (xQueueReceive(s_sys.telemetry_queue, &frame, 0) == pdTRUE) {
            (void)telemetry_comms_publish_frame(&frame);
        }
        vTaskDelayUntil(&last_wake, pdMS_TO_TICKS(TELEMETRY_TX_PERIOD_MS));
    }
}

static void cli_cmd_task(void *arg)
{
    (void)arg;
    ESP_LOGI(TAG, "Core %d: cli_cmd_task started (prio=%u)",
             xPortGetCoreID(), (unsigned)TASK_PRIO_CLI_CMD);

    for (;;) {
        (void)telemetry_comms_poll_cli(100);
        vTaskDelay(pdMS_TO_TICKS(20));
    }
}

static void housekeeping_task(void *arg)
{
    (void)arg;
    ESP_LOGI(TAG, "Core %d: housekeeping_task started (prio=%u)",
             xPortGetCoreID(), (unsigned)TASK_PRIO_HOUSEKEEPING);

    for (;;) {
        const size_t free_internal = heap_caps_get_free_size(MALLOC_CAP_INTERNAL);
        const size_t free_psram = heap_caps_get_free_size(MALLOC_CAP_SPIRAM);
        ESP_LOGD(TAG, "Heap free: internal=%u B, PSRAM=%u B, safety=%d, stim=%d",
                 (unsigned)free_internal,
                 (unsigned)free_psram,
                 (int)safety_monitor_get_state(),
                 (int)stim_driver_get_state());
        vTaskDelay(pdMS_TO_TICKS(HOUSEKEEPING_PERIOD_MS));
    }
}

/* ========================================================================== */
/* Shared Peripheral Bus Initialization (Owned by main)                       */
/* ========================================================================== */

static esp_err_t init_shared_buses(void)
{
    /* 1. Shared I2C master bus for dual LSM6DS3 IMUs (0x6A shank, 0x6B foot) */
    const i2c_master_bus_config_t i2c_cfg = {
        .i2c_port = BOARD_I2C_PORT,
        .sda_io_num = PIN_I2C_SDA,
        .scl_io_num = PIN_I2C_SCL,
        .clk_source = I2C_CLK_SRC_DEFAULT,
        .glitch_ignore_cnt = 7,
        .flags.enable_internal_pullup = true,
    };
    esp_err_t err = i2c_new_master_bus(&i2c_cfg, &s_sys.i2c_bus);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "I2C bus init failed: %s", esp_err_to_name(err));
        return err;
    }

    /* 2. Shared SPI2_HOST bus for MCP41100 digipot + MCP4921 DAC */
    s_sys.spi_host = BOARD_SPI_HOST;
    const spi_bus_config_t spi_cfg = {
        .mosi_io_num = PIN_SPI_MOSI,
        .miso_io_num = PIN_SPI_MISO,
        .sclk_io_num = PIN_SPI_SCLK,
        .quadwp_io_num = GPIO_NUM_NC,
        .quadhd_io_num = GPIO_NUM_NC,
        .max_transfer_sz = 32,
    };
    err = spi_bus_initialize(s_sys.spi_host, &spi_cfg, SPI_DMA_DISABLED);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "SPI bus init failed: %s", esp_err_to_name(err));
        return err;
    }

    /* 3. Shared ADC_UNIT_1 handle for 4x FSR + 10 Ohm shunt + impedance sense */
    const adc_oneshot_unit_init_cfg_t adc_cfg = {
        .unit_id = BOARD_ADC_UNIT,
        .ulp_mode = ADC_ULP_MODE_DISABLE,
    };
    err = adc_oneshot_new_unit(&adc_cfg, &s_sys.adc1_unit);
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "ADC1 unit init failed: %s", esp_err_to_name(err));
        return err;
    }

    return ESP_OK;
}

/* ========================================================================== */
/* Application Entry Point                                                    */
/* ========================================================================== */

void app_main(void)
{
    memset(&s_sys, 0, sizeof(s_sys));

    /* 1. CRITICAL FIRST ACTION: Force HV boost OFF, diag OFF, and all 4 H-bridge MOSFETs OFF */
    ESP_ERROR_CHECK(boot_force_safe_outputs());
    ESP_LOGI(TAG, "StrideX FES Orthosis Firmware — Phase 1 Scaffold Booting (ESP32-S3 N16R8)");

    /* 2. Initialize NVS (BLE keys, calibration, prescription limits) */
    esp_err_t ret = nvs_flash_init();
    if ((ret == ESP_ERR_NVS_NO_FREE_PAGES) || (ret == ESP_ERR_NVS_NEW_VERSION_FOUND)) {
        ESP_ERROR_CHECK(nvs_flash_erase());
        ret = nvs_flash_init();
    }
    ESP_ERROR_CHECK(ret);

    /* 3. Create shared FreeRTOS synchronization primitives and IPC queues */
    s_sys.spi_bus_mutex = xSemaphoreCreateMutex();
    s_sys.adc1_mutex = xSemaphoreCreateMutex();
    s_sys.sys_events = xEventGroupCreate();
    /* Depth 1 with xQueueOverwrite ensures stim_ctrl_task always sees latest gait state */
    s_sys.gait_to_stim_queue = xQueueCreate(1U, sizeof(gait_to_stim_cmd_t));
    s_sys.telemetry_queue = xQueueCreate(QUEUE_LEN_TELEMETRY_FRAMES, sizeof(telemetry_frame_t));
    s_sys.cli_cmd_queue = xQueueCreate(QUEUE_LEN_CLI_COMMANDS, sizeof(telemetry_cmd_t));
    configASSERT(s_sys.spi_bus_mutex != NULL);
    configASSERT(s_sys.adc1_mutex != NULL);
    configASSERT(s_sys.sys_events != NULL);
    configASSERT(s_sys.gait_to_stim_queue != NULL);
    configASSERT(s_sys.telemetry_queue != NULL);
    configASSERT(s_sys.cli_cmd_queue != NULL);

    /* 4. Initialize shared hardware buses (I2C0, SPI2, ADC1) */
    ESP_ERROR_CHECK(init_shared_buses());

    /* 5. Initialize components in strict safety order
     *    PIN_HV_BOOST_EN remains LOW until MCP41100 overrides its 0x80 POR state to 45.0 V. */
    const hv_power_ctrl_config_t hv_cfg = {
        .spi_host = s_sys.spi_host,
        .spi_bus_mutex = s_sys.spi_bus_mutex,
        .boost_en_gpio = PIN_HV_BOOST_EN,
        .cs_mcp41100_gpio = PIN_SPI_CS_MCP41100,
        .cs_mcp4921_gpio = PIN_SPI_CS_MCP4921,
        .ldac_mcp4921_gpio = PIN_DAC_LDAC,
    };
    ESP_ERROR_CHECK(hv_power_ctrl_init(&hv_cfg));

    const stim_driver_config_t stim_cfg = {
        .sys_events = s_sys.sys_events,
        .shunt_cfg = {
            .adc_unit = s_sys.adc1_unit,
            .adc_cali = s_sys.adc1_cali,
            .adc_mutex = s_sys.adc1_mutex,
            .channel = ADC_CH_SHUNT_CURR,
            .shunt_ohms = STIM_SHUNT_RESISTANCE_OHM,
        },
    };
    ESP_ERROR_CHECK(stim_driver_init(&stim_cfg));

    const safety_monitor_config_t safety_cfg = {
        .sys_events = s_sys.sys_events,
        .crowbar_fault_gpio = PIN_CROWBAR_FAULT_IN,
        .estop_in_gpio = PIN_ESTOP_IN,
        .ext_wdt_feed_gpio = PIN_EXT_WDT_FEED,
        .diag_cfg = {
            .relay_en_gpio = PIN_DIAG_ENABLE,
            .probe_pwm_gpio = PIN_DIAG_PROBE_PWM,
            .adc_unit = s_sys.adc1_unit,
            .adc_cali = s_sys.adc1_cali,
            .adc_mutex = s_sys.adc1_mutex,
            .sense_channel = ADC_CH_IMPEDANCE,
        },
        .estop_isr_cb = stim_driver_emergency_stop_isr,
        .estop_task_cb = on_safety_fault_task_cb,
    };
    ESP_ERROR_CHECK(safety_monitor_init(&safety_cfg));

    ESP_ERROR_CHECK(imu_driver_init(s_sys.i2c_bus));

    const fsr_driver_config_t fsr_cfg = {
        .adc_unit = s_sys.adc1_unit,
        .adc_cali = s_sys.adc1_cali,
        .adc_mutex = s_sys.adc1_mutex,
        .channels = {
            [FSR_ZONE_HEEL]   = ADC_CH_FSR_HEEL,
            [FSR_ZONE_MET5]   = ADC_CH_FSR_MET5,
            [FSR_ZONE_MET1]   = ADC_CH_FSR_MET1,
            [FSR_ZONE_HALLUX] = ADC_CH_FSR_HALLUX,
        },
        .thresholds = {
            .contact_on_norm  = { 0.15f, 0.15f, 0.15f, 0.15f },
            .contact_off_norm = { 0.08f, 0.08f, 0.08f, 0.08f },
        },
    };
    ESP_ERROR_CHECK(fsr_driver_init(&fsr_cfg));

    const gait_engine_config_t gait_cfg = {
        .shank_filter_cfg = { .type = ORIENT_FILTER_MADGWICK, .alpha = 0.98f, .beta = 0.04f },
        .foot_filter_cfg  = { .type = ORIENT_FILTER_MADGWICK, .alpha = 0.98f, .beta = 0.04f },
        .zupt_cfg = {
            .gyro_norm_max_dps = 5.0f,
            .accel_dev_max_g = 0.08f,
            .min_stationary_samples = 10U,
            .bias_lpf_alpha = 0.05f,
        },
        .fsm_cfg = {
            .min_phase_dwell_ms = 30U,
            .toe_off_pitch_rate_dps = 60.0f,
            .swing_timeout_ms = 800.0f,
        },
        .target_dorsiflexion_deg = 10.0f,
    };
    ESP_ERROR_CHECK(gait_engine_init(&gait_cfg));

    const telemetry_comms_config_t comms_cfg = {
        .ble_cfg = {
            .device_name = "StrideX-FES",
            .cmd_rx_cb = NULL,
        },
        .cli_cfg = {
            .uart_num = BOARD_CLI_UART_NUM,
            .baud_rate = BOARD_CLI_UART_BAUD,
            .tx_gpio = PIN_UART_CLI_TX,
            .rx_gpio = PIN_UART_CLI_RX,
        },
        .cmd_out_queue = s_sys.cli_cmd_queue,
    };
    ESP_ERROR_CHECK(telemetry_comms_init(&comms_cfg));

    /* 6. Spawn Core 1 Real-Time Deterministic Tasks (Stacks in Internal SRAM) */
    BaseType_t ok = pdPASS;
    ok &= xTaskCreatePinnedToCore(safety_monitor_task, "safety_mon", TASK_STACK_SAFETY_MONITOR,
                                  NULL, TASK_PRIO_SAFETY_MONITOR, &s_sys.safety_task_handle,
                                  CORE_ID_REALTIME);
    ESP_ERROR_CHECK(safety_monitor_set_notify_task(s_sys.safety_task_handle));

    ok &= xTaskCreatePinnedToCore(stim_ctrl_task, "stim_ctrl", TASK_STACK_STIM_CTRL,
                                  NULL, TASK_PRIO_STIM_CTRL, &s_sys.stim_task_handle,
                                  CORE_ID_REALTIME);
    ok &= xTaskCreatePinnedToCore(gait_pipeline_task, "gait_pipe", TASK_STACK_GAIT_PIPELINE,
                                  NULL, TASK_PRIO_GAIT_PIPELINE, &s_sys.gait_task_handle,
                                  CORE_ID_REALTIME);

    /* 7. Spawn Core 0 System & Communications Tasks */
    ok &= xTaskCreatePinnedToCore(telemetry_tx_task, "telem_tx", TASK_STACK_TELEMETRY_TX,
                                  NULL, TASK_PRIO_TELEMETRY_TX, &s_sys.telemetry_task_handle,
                                  CORE_ID_COMMS);
    ok &= xTaskCreatePinnedToCore(cli_cmd_task, "cli_cmd", TASK_STACK_CLI_CMD,
                                  NULL, TASK_PRIO_CLI_CMD, &s_sys.cli_task_handle,
                                  CORE_ID_COMMS);
    ok &= xTaskCreatePinnedToCore(housekeeping_task, "housekeep", TASK_STACK_HOUSEKEEPING,
                                  NULL, TASK_PRIO_HOUSEKEEPING, &s_sys.housekeeping_task_handle,
                                  CORE_ID_COMMS);
    configASSERT(ok == pdPASS);

    ESP_LOGI(TAG, "All dual-core tasks created cleanly (Core 1 RT / Core 0 Comms)");
}
