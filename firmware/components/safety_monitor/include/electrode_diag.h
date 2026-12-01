/**
 * @file electrode_diag.h
 * @brief AQV254 DIP-6 PhotoMOS relay control and 50 kHz sub-sensory AC
 *        electrode impedance / lead-off diagnostic interface.
 *
 * SAFETY INVARIANT:
 *   PIN_DIAG_ENABLE (AQV254) MUST NEVER be asserted concurrently with high-voltage
 *   H-bridge stimulation. A mandatory settle delay (DIAG_RELAY_SETTLE_MS) is
 *   enforced before and after switching the PhotoMOS relay.
 */

#ifndef STRIDEX_ELECTRODE_DIAG_H
#define STRIDEX_ELECTRODE_DIAG_H

#include <stdbool.h>
#include <stdint.h>

#include "driver/gpio.h"
#include "esp_adc/adc_cali.h"
#include "esp_adc/adc_oneshot.h"
#include "esp_err.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"

#ifdef __cplusplus
extern "C" {
#endif

/**
 * @brief Classification of electrode-skin interface integrity.
 */
typedef enum {
    ELECTRODE_CONTACT_UNKNOWN = 0,
    ELECTRODE_CONTACT_OK,               /**< 200 Ohm <= Z <= 3000 Ohm */
    ELECTRODE_CONTACT_DEGRADED,         /**< 3000 Ohm < Z <= 5000 Ohm (warning) */
    ELECTRODE_CONTACT_OPEN_CIRCUIT,     /**< Z > 5000 Ohm (lead-off / detached pad) */
    ELECTRODE_CONTACT_SHORT_CIRCUIT     /**< Z < 200 Ohm (bridged gel / shorted leads) */
} electrode_contact_state_t;

/**
 * @brief Configuration for the AQV254 + 50 kHz impedance diagnostic subsystem.
 */
typedef struct {
    gpio_num_t relay_en_gpio;           /**< PIN_DIAG_ENABLE (AQV254 control) */
    gpio_num_t probe_pwm_gpio;          /**< PIN_DIAG_PROBE_PWM (50 kHz LEDC) */
    adc_oneshot_unit_handle_t adc_unit; /**< Shared ADC_UNIT_1 handle */
    adc_cali_handle_t adc_cali;         /**< Optional ADC1 calibration handle */
    SemaphoreHandle_t adc_mutex;        /**< Mutex protecting shared ADC1 access */
    adc_channel_t sense_channel;        /**< ADC_CH_IMPEDANCE (GPIO2 / ADC1_CH1) */
} electrode_diag_config_t;

/**
 * @brief Result of a single 50 kHz sub-sensory electrode impedance measurement.
 */
typedef struct {
    float impedance_ohm;
    float sense_voltage_mv;
    electrode_contact_state_t contact_state;
    int64_t timestamp_us;
} electrode_diag_result_t;

/**
 * @brief Initialize AQV254 relay GPIO (OFF), 50 kHz LEDC channel (stopped), and ADC1 channel.
 */
esp_err_t electrode_diag_init(const electrode_diag_config_t *config);

/**
 * @brief Ensure relay is disengaged and 50 kHz excitation is stopped.
 */
esp_err_t electrode_diag_force_disconnect(void);

/**
 * @brief Execute a sub-sensory 50 kHz impedance sweep and classify electrode contact.
 *
 * Caller MUST guarantee high-voltage H-bridge is IDLE/OFF prior to invoking.
 */
esp_err_t electrode_diag_measure(electrode_diag_result_t *out_result);

/**
 * @brief Returns true if the AQV254 diagnostic relay is currently engaged.
 */
bool electrode_diag_is_relay_active(void);

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_ELECTRODE_DIAG_H */
