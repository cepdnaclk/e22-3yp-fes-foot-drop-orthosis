/**
 * @file shunt_monitor.h
 * @brief ADC1 current-sense monitor for the 10.0 Ohm low-side shunt resistor
 *        (SENSE_NODE) verifying delivered stimulation pulse current.
 */

#ifndef STRIDEX_SHUNT_MONITOR_H
#define STRIDEX_SHUNT_MONITOR_H

#include <stdbool.h>
#include <stdint.h>

#include "esp_adc/adc_cali.h"
#include "esp_adc/adc_oneshot.h"
#include "esp_err.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Configuration referencing the shared ADC_UNIT_1 handle owned by main.
 */
typedef struct {
    adc_oneshot_unit_handle_t adc_unit; /**< Shared ADC1 oneshot handle */
    adc_cali_handle_t adc_cali;         /**< Optional ADC1 calibration handle (may be NULL) */
    SemaphoreHandle_t adc_mutex;        /**< Mutex protecting shared ADC1 access */
    adc_channel_t channel;              /**< ADC_CH_SHUNT_CURR (GPIO1 / ADC1_CH0) */
    float shunt_ohms;                   /**< Precision shunt resistance (10.0f Ohm) */
} shunt_monitor_config_t;

/**
 * @brief Single current-sense reading from SENSE_NODE across the 10.0 Ohm shunt.
 */
typedef struct {
    int raw_adc;                        /**< Raw 12-bit ADC1 reading */
    float voltage_mv;                   /**< Calibrated SENSE_NODE voltage (mV) */
    float measured_current_ma;          /**< Computed current = voltage_mv / shunt_ohms (mA) */
    int64_t timestamp_us;               /**< esp_timer_get_time() capture timestamp */
    bool overcurrent_detected;          /**< True if measured_current_ma >= STIM_OVERCURRENT_FAULT_MA */
    bool open_circuit_suspected;        /**< True if delivered current collapses during active pulse */
} shunt_sample_t;

/**
 * @brief Configure the ADC1 channel for SENSE_NODE shunt current monitoring.
 */
esp_err_t shunt_monitor_init(const shunt_monitor_config_t *config);

/**
 * @brief Sample the instantaneous shunt voltage and compute delivered current.
 */
esp_err_t shunt_monitor_sample(shunt_sample_t *out_sample);

/**
 * @brief Verify a delivered pulse sample against target_ma for overcurrent and open-circuit faults.
 */
esp_err_t shunt_monitor_verify_pulse(float target_ma, shunt_sample_t *out_sample);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_SHUNT_MONITOR_H */
