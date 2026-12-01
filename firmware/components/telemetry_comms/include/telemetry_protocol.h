/**
 * @file telemetry_protocol.h
 * @brief Wire-level binary telemetry frame definitions and command opcodes for
 *        Core 0 BLE 5.x (NimBLE) notifications and UART0 CLI transport.
 */

#ifndef STRIDEX_TELEMETRY_PROTOCOL_H
#define STRIDEX_TELEMETRY_PROTOCOL_H

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

#define TELEMETRY_SYNC_WORD             (0xAA55U)
#define TELEMETRY_PROTOCOL_VERSION      (1U)

/**
 * @brief Packed 50 Hz binary telemetry frame streamed from Core 0.
 */
typedef struct __attribute__((packed)) {
    uint16_t sync_word;                 /**< TELEMETRY_SYNC_WORD (0xAA55) */
    uint8_t version;                    /**< TELEMETRY_PROTOCOL_VERSION */
    uint8_t gait_phase;                 /**< gait_phase_t */
    uint32_t seq_num;                   /**< Monotonic frame counter */
    int64_t timestamp_us;               /**< System microsecond timestamp */
    float ankle_dorsiflexion_deg;       /**< Relative sagittal ankle angle (deg) */
    float shank_pitch_deg;              /**< Shank sagittal pitch (deg) */
    float foot_pitch_deg;               /**< Foot sagittal pitch (deg) */
    uint8_t fsr_contact_mask;           /**< 4-bit FSR_MASK_* plantar contact bitmask */
    uint8_t stim_state;                 /**< stim_state_t */
    uint8_t safety_state;               /**< safety_state_t */
    uint8_t flags;                      /**< Bit 0: zupt_active, Bit 1: stim_requested */
    float stim_current_ma;              /**< Measured/commanded pulse current (mA) */
    uint16_t stim_pw_us;                /**< Active pulse width (us) */
    uint16_t compliance_mv_div100;      /**< Compliance rail voltage in 0.1 V units */
    float electrode_impedance_ohm;      /**< Last measured 50 kHz impedance (Ohm) */
    uint32_t fault_mask;                /**< Active safety_fault_flags_t bitmask */
    uint16_t crc16;                     /**< CRC-16/CCITT over preceding bytes */
} telemetry_frame_t;

/**
 * @brief Command opcodes received over BLE GATT write or UART CLI.
 */
typedef enum {
    TELEM_CMD_NOP = 0,
    TELEM_CMD_ESTOP,                    /**< Immediate software emergency stop */
    TELEM_CMD_CLEAR_FAULTS,             /**< Request fault latch clear */
    TELEM_CMD_RUN_IMPEDANCE_DIAG,       /**< Trigger AQV254 50 kHz impedance check */
    TELEM_CMD_SET_STIM_CURRENT_MA,      /**< Update target current (clamped <= 60 mA) */
    TELEM_CMD_SET_STIM_PW_US,           /**< Update pulse width (clamped 50..500 us) */
    TELEM_CMD_SET_COMPLIANCE_V,         /**< Update HV rail trim (clamped 45..160 V) */
    TELEM_CMD_ARM,                      /**< Arm stimulator (requires safe pre-stim check) */
    TELEM_CMD_DISARM,                   /**< Return stimulator to safe idle */
    TELEM_CMD_GET_STATUS                /**< Request immediate status dump */
} telemetry_cmd_opcode_t;

/**
 * @brief Decoded control/configuration command routed from Core 0 to Core 1.
 */
typedef struct {
    telemetry_cmd_opcode_t opcode;
    float value_f32;
    uint32_t value_u32;
} telemetry_cmd_t;

#ifdef __cplusplus
}
#endif

#endif /* STRIDEX_TELEMETRY_PROTOCOL_H */
