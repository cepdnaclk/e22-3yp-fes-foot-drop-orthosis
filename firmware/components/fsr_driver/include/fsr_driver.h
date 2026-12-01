/**
 * @file fsr_driver.h
 * @brief ESP-IDF esp_adc driver for the 4 plantar insole FSR 402 pressure zones
 *        (Heel, 5th Metatarsal, 1st Metatarsal, Hallux) on shared ADC_UNIT_1.
 */

#ifndef STRIDEX_FSR_DRIVER_H
#define STRIDEX_FSR_DRIVER_H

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
 * @brief Anatomical indices for the 4 plantar insole FSR 402 sensors.
 */
typedef enum {
    FSR_ZONE_HEEL   = 0,    /**< Calcaneus / Heel (GPIO4 / ADC1_CH3) */
    FSR_ZONE_MET5   = 1,    /**< 5th Metatarsal head (GPIO5 / ADC1_CH4) */
    FSR_ZONE_MET1   = 2,    /**< 1st Metatarsal head (GPIO6 / ADC1_CH5) */
    FSR_ZONE_HALLUX = 3,    /**< Great toe / Hallux (GPIO7 / ADC1_CH6) */
    FSR_ZONE_COUNT  = 4
} fsr_zone_t;

/** Bitmask helpers corresponding to fsr_zone_t */
#define FSR_MASK_HEEL       (1U << FSR_ZONE_HEEL)
#define FSR_MASK_MET5       (1U << FSR_ZONE_MET5)
#define FSR_MASK_MET1       (1U << FSR_ZONE_MET1)
#define FSR_MASK_HALLUX     (1U << FSR_ZONE_HALLUX)
#define FSR_MASK_FOREFOOT   (FSR_MASK_MET5 | FSR_MASK_MET1 | FSR_MASK_HALLUX)

/**
 * @brief Hysteresis contact thresholds per FSR zone (normalized 0.0..1.0).
 */
typedef struct {
    float contact_on_norm[FSR_ZONE_COUNT];  /**< Rising threshold to assert contact */
    float contact_off_norm[FSR_ZONE_COUNT]; /**< Falling threshold to release contact */
} fsr_thresholds_t;

/**
 * @brief Configuration referencing the shared ADC_UNIT_1 handle owned by main.
 */
typedef struct {
    adc_oneshot_unit_handle_t adc_unit;     /**< Shared ADC1 oneshot handle */
    adc_cali_handle_t adc_cali;             /**< Optional ADC1 calibration handle */
    SemaphoreHandle_t adc_mutex;            /**< Mutex serializing shared ADC1 access */
    adc_channel_t channels[FSR_ZONE_COUNT]; /**< ADC1 channel map for the 4 zones */
    fsr_thresholds_t thresholds;            /**< Initial hysteresis contact thresholds */
} fsr_driver_config_t;

/**
 * @brief Single plantar FSR zone sample.
 */
typedef struct {
    int raw_adc;                            /**< Raw 12-bit ADC reading */
    float voltage_mv;                       /**< Calibrated divider voltage (mV) */
    float normalized_load;                  /**< Normalized pressure load [0.0, 1.0] */
    bool in_contact;                        /**< Hysteresis-debounced ground contact state */
} fsr_zone_reading_t;

/**
 * @brief Complete 4-zone plantar insole pressure frame.
 */
typedef struct {
    fsr_zone_reading_t zones[FSR_ZONE_COUNT];
    float total_normalized_load;            /**< Sum/mean normalized foot load */
    uint8_t contact_bitmask;                /**< Bitmask of FSR_MASK_* zones in contact */
    int64_t timestamp_us;
} fsr_frame_t;

/**
 * @brief Configure all 4 plantar FSR ADC1 channels on the shared ADC unit.
 */
esp_err_t fsr_driver_init(const fsr_driver_config_t *config);

/**
 * @brief Acquire all 4 plantar FSR zones and compute hysteresis contact bitmask.
 */
esp_err_t fsr_driver_read_frame(fsr_frame_t *out_frame);

/**
 * @brief Update per-zone Schmitt hysteresis thresholds at runtime.
 */
esp_err_t fsr_driver_set_thresholds(const fsr_thresholds_t *thresholds);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_FSR_DRIVER_H */
