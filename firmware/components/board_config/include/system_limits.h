/**
 * @file system_limits.h
 * @brief Hard clinical/electrical safety bounds, timing limits, and dual-core
 *        FreeRTOS scheduling constants for the StrideX FES orthosis.
 *
 * All drivers and control loops MUST enforce these compile-time ceilings.
 */

#ifndef STRIDEX_SYSTEM_LIMITS_H
#define STRIDEX_SYSTEM_LIMITS_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* ========================================================================== */
/* 1. Constant-Current Sink & MCP4921 DAC Limits                              */
/* ========================================================================== */

#define STIM_SHUNT_RESISTANCE_OHM           (10.0f)        /* 10.0 Ohm precision low-side shunt */
#define STIM_CURRENT_MIN_MA                 (0.0f)         /* Safe idle current */
#define STIM_CURRENT_CLINICAL_FLOOR_MA      (10.0f)        /* Typical clinical active floor */
#define STIM_CURRENT_MAX_MA                 (60.0f)        /* Hard software current ceiling (60 mA) */
#define STIM_OVERCURRENT_FAULT_MA           (68.0f)        /* SW fault trip below 85 mA HW crowbar/PTC */
#define STIM_CURRENT_TRACKING_TOL_MA        (3.0f)         /* Max allowed |I_meas - I_target| error */

#define DAC_MCP4921_VREF_MV                 (2500.0f)      /* 2.50 V precision voltage reference */
#define DAC_MCP4921_RESOLUTION_BITS         (12U)
#define DAC_MCP4921_MAX_CODE                (4095U)
#define DAC_MCP4921_MAX_OUT_MV              (600.0f)       /* 60 mA * 10.0 Ohm = 0.60 V */
/* Hard DAC code clamp: floor(600 / 2500 * 4096) = 983 -> prevents commanding > 60.0 mA */
#define DAC_MCP4921_MAX_SAFE_CODE           (983U)

/* ========================================================================== */
/* 2. High-Voltage Compliance Rail & MCP41100 Digipot Limits                  */
/* ========================================================================== */

#define HV_COMPLIANCE_MIN_V                 (45.0f)        /* Mandatory safe boot/idle compliance rail */
#define HV_COMPLIANCE_MAX_V                 (160.0f)       /* Hard max boost trim ceiling */
#define HV_CROWBAR_TRIP_V                   (165.0f)       /* External LM311N + BT151 SCR crowbar trip */
#define HV_HEADROOM_MARGIN_V                (10.0f)        /* Margin above I_stim * Z_load */

#define MCP41100_END_TO_END_OHM             (100000.0f)    /* 100 kOhm 8-bit digital pot */
#define MCP41100_WIPER_MIN_CODE             (0U)
#define MCP41100_WIPER_MAX_CODE             (255U)
#define MCP41100_WIPER_POR_MIDSCALE         (0x80U)        /* Unsafely high POR state — MUST override before HV enable */

/* ========================================================================== */
/* 3. Biphasic Pulse Timing, Dead-Time & Charge-Balance Limits                */
/* ========================================================================== */

#define STIM_PULSE_WIDTH_MIN_US             (50U)          /* Minimum valid phase width */
#define STIM_PULSE_WIDTH_DEFAULT_US         (250U)         /* Nominal clinical pulse width */
#define STIM_PULSE_WIDTH_MAX_US             (500U)         /* Hard max phase width (<= 30 uC @ 60 mA) */

#define STIM_INTERPHASE_DEADTIME_MIN_US     (20U)          /* Mandatory dead-time between anodic & cathodic phases */
#define STIM_INTERPHASE_DEADTIME_DEFAULT_US (50U)          /* Nominal interphase gap */
#define STIM_INTERPHASE_DEADTIME_MAX_US     (200U)

#define STIM_LEG_DEADTIME_MIN_US            (5U)           /* Min guard for 6N137 + IRF640N/IRF9640 turn-off */

#define STIM_FREQ_MIN_HZ                    (20U)
#define STIM_FREQ_DEFAULT_HZ                (35U)
#define STIM_FREQ_MAX_HZ                    (50U)

#define STIM_RAMP_MIN_MS                    (15U)          /* Matches <= 15 ms heel-strike ramp-down */
#define STIM_RAMP_DEFAULT_UP_MS             (100U)
#define STIM_RAMP_DEFAULT_DOWN_MS           (15U)
#define STIM_RAMP_MAX_MS                    (500U)

/* Charge Safety Limits: Q = I(mA) * PW(us) * 1e-3 [uC] */
#define STIM_MAX_CHARGE_PER_PHASE_UC        (30.0f)        /* 60 mA * 500 us = 30 uC */
/* Strict zero net biphasic charge imbalance tolerance (floating-point rounding epsilon) */
#define STIM_CHARGE_IMBALANCE_EPSILON_UC    (0.01f)        /* Enforces Q_anodic == Q_cathodic */

/* ========================================================================== */
/* 4. Electrode Impedance / Lead-Off Diagnostic Limits (AQV254 + 50 kHz)      */
/* ========================================================================== */

#define DIAG_PROBE_FREQ_HZ                  (50000U)       /* 50 kHz sub-sensory AC excitation */
#define DIAG_RELAY_SETTLE_MS                (5U)           /* AQV254 switching guard before HV pulsing */
#define ELECTRODE_IMPEDANCE_MIN_OHM         (200.0f)       /* Short-circuit / bridged-gel threshold */
#define ELECTRODE_IMPEDANCE_WARN_OHM        (3000.0f)      /* High-impedance contact degradation warning */
#define ELECTRODE_IMPEDANCE_MAX_OHM         (5000.0f)      /* Open-circuit / lead-off fault threshold */

/* ========================================================================== */
/* 5. Dual-Core FreeRTOS Domain, Cadence, Priority & Stack Definitions        */
/* ========================================================================== */

#define CORE_ID_COMMS                       (0)            /* Core 0: BLE 5.x, Telemetry, UART CLI, Housekeeping */
#define CORE_ID_REALTIME                    (1)            /* Core 1: Safety, Stim Control, 200 Hz Gait Pipeline */

#define GAIT_LOOP_FREQ_HZ                   (200U)         /* 5 ms deterministic period */
#define GAIT_LOOP_PERIOD_MS                 (1000U / GAIT_LOOP_FREQ_HZ)
#define SAFETY_LOOP_FREQ_HZ                 (100U)         /* 10 ms poll + immediate IRAM_ATTR ISR kill */
#define SAFETY_LOOP_PERIOD_MS               (1000U / SAFETY_LOOP_FREQ_HZ)
#define TELEMETRY_TX_FREQ_HZ                (50U)          /* 20 ms binary telemetry stream */
#define TELEMETRY_TX_PERIOD_MS              (1000U / TELEMETRY_TX_FREQ_HZ)
#define HOUSEKEEPING_PERIOD_MS              (1000U)        /* 1 Hz system stats */

/* Task Priorities (Core 1 RT tasks strictly above Core 0 Comms tasks) */
#define TASK_PRIO_SAFETY_MONITOR            (22U)
#define TASK_PRIO_STIM_CTRL                 (20U)
#define TASK_PRIO_GAIT_PIPELINE             (18U)
#define TASK_PRIO_TELEMETRY_TX              (10U)
#define TASK_PRIO_CLI_CMD                   (8U)
#define TASK_PRIO_HOUSEKEEPING              (5U)

/* Task Stack Sizes (Bytes — all Core 1 stacks MUST reside in MALLOC_CAP_INTERNAL SRAM) */
#define TASK_STACK_SAFETY_MONITOR           (4096U)
#define TASK_STACK_STIM_CTRL                (4096U)
#define TASK_STACK_GAIT_PIPELINE            (6144U)
#define TASK_STACK_TELEMETRY_TX             (4096U)
#define TASK_STACK_CLI_CMD                  (4096U)
#define TASK_STACK_HOUSEKEEPING             (3072U)

/* Queue Depths */
#define QUEUE_LEN_GAIT_TO_STIM              (8U)
#define QUEUE_LEN_TELEMETRY_FRAMES          (32U)
#define QUEUE_LEN_CLI_COMMANDS              (8U)

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_SYSTEM_LIMITS_H */
