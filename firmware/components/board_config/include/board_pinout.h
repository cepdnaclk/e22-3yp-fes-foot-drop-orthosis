/**
 * @file board_pinout.h
 * @brief Single source of truth for ESP32-S3-DevKitC-1 (N16R8) GPIO, bus,
 *        I2C address, and ADC1 channel assignments for the StrideX FES orthosis.
 *
 * Pin Selection Constraints (ESP32-S3-DevKitC-1 N16R8):
 * - Avoids boot/JTAG strapping pins: GPIO0, GPIO3, GPIO45, GPIO46.
 * - Avoids native USB-Serial-JTAG pins: GPIO19, GPIO20.
 * - Avoids internal SPI Flash pins: GPIO26-GPIO32.
 * - Avoids Octal PSRAM pins (R8 modules): GPIO33-GPIO37.
 * - Places ALL analog inputs strictly on ADC_UNIT_1 to prevent ADC2 conflicts
 *   with BLE 5.x / Wi-Fi radio activity on Core 0.
 */

#ifndef STRIDEX_BOARD_PINOUT_H
#define STRIDEX_BOARD_PINOUT_H

#include "driver/gpio.h"
#include "driver/i2c_master.h"
#include "driver/spi_master.h"
#include "esp_adc/adc_oneshot.h"

#ifdef __cplusplus
extern "C" {
#endif

/* ========================================================================== */
/* 1. Shared ADC1 Analog Inputs (All strictly on ADC_UNIT_1)                  */
/* ========================================================================== */

#define BOARD_ADC_UNIT                  ADC_UNIT_1
#define BOARD_ADC_ATTEN_SHUNT           ADC_ATTEN_DB_2_5   /* ~0-1100 mV range (0-600 mV nominal, 680 mV fault) */
#define BOARD_ADC_ATTEN_IMPEDANCE       ADC_ATTEN_DB_12    /* Full 0-3100 mV envelope range */
#define BOARD_ADC_ATTEN_FSR             ADC_ATTEN_DB_12    /* Full 0-3100 mV plantar divider range */
#define BOARD_ADC_BITWIDTH              ADC_BITWIDTH_12

/* Current Sense Feedback (10.0 Ohm low-side shunt resistor SENSE_NODE) */
#define PIN_SHUNT_CURR_ADC              GPIO_NUM_1
#define ADC_CH_SHUNT_CURR               ADC_CHANNEL_0

/* 50 kHz Sub-Sensory AC Electrode Impedance Probe Sense Input */
#define PIN_IMPEDANCE_ADC               GPIO_NUM_2
#define ADC_CH_IMPEDANCE                ADC_CHANNEL_1

/* 4x Plantar Insole Force Sensitive Resistors (FSR 402) */
#define PIN_FSR_HEEL_ADC                GPIO_NUM_4
#define ADC_CH_FSR_HEEL                 ADC_CHANNEL_3

#define PIN_FSR_MET5_ADC                GPIO_NUM_5
#define ADC_CH_FSR_MET5                 ADC_CHANNEL_4

#define PIN_FSR_MET1_ADC                GPIO_NUM_6
#define ADC_CH_FSR_MET1                 ADC_CHANNEL_5

#define PIN_FSR_HALLUX_ADC              GPIO_NUM_7
#define ADC_CH_FSR_HALLUX               ADC_CHANNEL_6

/* ========================================================================== */
/* 2. Shared I2C Master Bus — Dual LSM6DS3 6-DOF IMUs                         */
/* ========================================================================== */

#define BOARD_I2C_PORT                  I2C_NUM_0
#define PIN_I2C_SDA                     GPIO_NUM_8
#define PIN_I2C_SCL                     GPIO_NUM_9
#define BOARD_I2C_FREQ_HZ               (400000U)          /* 400 kHz Fast-Mode */

#define IMU_I2C_ADDR_SHANK              (0x6AU)            /* LSM6DS3 SA0 = LOW  (Shank / Tibia) */
#define IMU_I2C_ADDR_FOOT               (0x6BU)            /* LSM6DS3 SA0 = HIGH (Foot Dorsum)   */

/* ========================================================================== */
/* 3. Shared SPI Bus (SPI2_HOST / FSPI) — HV Compliance Pot & Current DAC     */
/* ========================================================================== */

#define BOARD_SPI_HOST                  SPI2_HOST
#define PIN_SPI_MOSI                    GPIO_NUM_11
#define PIN_SPI_SCLK                    GPIO_NUM_12
#define PIN_SPI_MISO                    GPIO_NUM_13        /* Reserved / unused by write-only MCP41100 & MCP4921 */

/* MCP41100: 8-bit 100 kOhm Digital Potentiometer (12V-to-160V Nixie Boost Feedback Trim) */
#define PIN_SPI_CS_MCP41100             GPIO_NUM_10
#define SPI_CLOCK_MCP41100_HZ           (1000000)          /* 1 MHz (datasheet max 10 MHz) */

/* MCP4921: 12-bit SPI DAC (2.50V ref, 0-0.60V -> LM358N + IRF640N + 10 Ohm Current Sink) */
#define PIN_SPI_CS_MCP4921              GPIO_NUM_14
#define PIN_DAC_LDAC                    GPIO_NUM_21        /* Active-low latch (set GPIO_NUM_NC if tied low on PCB) */
#define SPI_CLOCK_MCP4921_HZ            (4000000)          /* 4 MHz (datasheet max 20 MHz) */

/* ========================================================================== */
/* 4. Biphasic 160V H-Bridge Gate Drive (4x Broadcom 6N137 Optocouplers)      */
/* ========================================================================== */
/**
 * CRITICAL HARDWARE SAFETY INVARIANT (6N137 Optocoupler Polarity):
 *
 * Independent active-level polarity macros are provided for High-Side (IRF9640)
 * and Low-Side (IRF640N) gate drives because the 6N137 has an inverting
 * open-collector output stage whose downstream gate driver topology may differ
 * between P-channel high-side and N-channel low-side stages.
 *
 * MANDATORY FAIL-SAFE RULE:
 *   GPIO = INACTIVE (6N137 LED OFF at ESP32-S3 boot, reset, brownout, or ISR
 *   kill — enforced by external pull-down/pull-up resistors on the LED inputs)
 *   MUST map in hardware to ALL 4 H-bridge MOSFETs (HS_A, LS_A, HS_B, LS_B) OFF.
 */
#define HBRIDGE_HS_ACTIVE_LEVEL         (1)
#define HBRIDGE_LS_ACTIVE_LEVEL         (1)
#define HBRIDGE_HS_INACTIVE_LEVEL       (!HBRIDGE_HS_ACTIVE_LEVEL)
#define HBRIDGE_LS_INACTIVE_LEVEL       (!HBRIDGE_LS_ACTIVE_LEVEL)

#define PIN_HBRIDGE_HS_A                GPIO_NUM_15        /* High-Side A: 6N137 -> IRF9640 */
#define PIN_HBRIDGE_LS_A                GPIO_NUM_16        /* Low-Side A:  6N137 -> IRF640N */
#define PIN_HBRIDGE_HS_B                GPIO_NUM_17        /* High-Side B: 6N137 -> IRF9640 */
#define PIN_HBRIDGE_LS_B                GPIO_NUM_18        /* Low-Side B:  6N137 -> IRF640N */

/* ========================================================================== */
/* 5. Safety Interlocks, HV Boost Enable & Electrode Impedance Diagnostics    */
/* ========================================================================== */

/* AQV254 DIP-6 PhotoMOS Relay (Switches 50 kHz probe onto Electrode A) */
#define PIN_DIAG_ENABLE                 GPIO_NUM_38
#define DIAG_ENABLE_ACTIVE_LEVEL        (1)
#define DIAG_ENABLE_INACTIVE_LEVEL      (0)

/* 50 kHz Sub-Sensory AC Probe Excitation Output (LEDC PWM) */
#define PIN_DIAG_PROBE_PWM              GPIO_NUM_39

/* Hardware 165V SCR Crowbar (LM311N + BT151) Trip Sense Input (Active-Low Fault) */
#define PIN_CROWBAR_FAULT_IN            GPIO_NUM_40
#define CROWBAR_FAULT_ACTIVE_LEVEL      (0)

/* Physical Emergency Stop / Interlock Switch Input (Active-Low Fault) */
#define PIN_ESTOP_IN                    GPIO_NUM_41
#define ESTOP_ACTIVE_LEVEL              (0)

/* 12V-to-160V Nixie Boost Converter Enable (MUST remain LOW until MCP41100 == 45V safe min) */
#define PIN_HV_BOOST_EN                 GPIO_NUM_42
#define HV_BOOST_ENABLE_LEVEL           (1)
#define HV_BOOST_DISABLE_LEVEL          (0)

/* Optional External Hardware Watchdog Feed & DevKitC-1 Status LED */
#define PIN_EXT_WDT_FEED                GPIO_NUM_47
#define PIN_STATUS_LED                  GPIO_NUM_48

/* ========================================================================== */
/* 6. UART0 CLI / Logging Console                                             */
/* ========================================================================== */

#define BOARD_CLI_UART_NUM              (0)
#define PIN_UART_CLI_TX                 GPIO_NUM_43
#define PIN_UART_CLI_RX                 GPIO_NUM_44
#define BOARD_CLI_UART_BAUD             (115200)

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_BOARD_PINOUT_H */
