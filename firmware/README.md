# StrideX FES Foot-Drop Orthosis Firmware

ESP-IDF (v5.3+ / v6.x) dual-core FreeRTOS firmware for the **StrideX** portable Functional Electrical Stimulation (FES) foot-drop orthosis targeting **ESP32-S3 (`ESP32-S3-DevKitC-1` N16R8: 16 MB QIO Flash, 8 MB Octal PSRAM)**.

> **Safety Warning:** This firmware controls a high-voltage (`45 V–160 V`) constant-current (`0–60 mA`) transcutaneous neuromuscular stimulator. Never connect live electrodes to a human subject without verified hardware interlocks (`165 V` SCR crowbar, `AQV254` impedance probe, optical isolation) and bench load testing on an oscilloscope.

---

## Hardware Architecture Summary

| Subsystem | Hardware | Interface | Component |
| :--- | :--- | :--- | :--- |
| **MCU** | ESP32-S3 N16R8 @ 240 MHz | Dual-core FreeRTOS | `main`, `board_config` |
| **HV Compliance Trim** | 12 V → 160 V Nixie Boost + `MCP41100` (8-bit 100 kΩ) | Shared `SPI2_HOST` (CS0) + `PIN_HV_BOOST_EN` | `hv_power_ctrl` |
| **Current Sink DAC** | `MCP4921` (12-bit, 2.50 V ref, 0–0.60 V) → `LM358N` + `IRF640N` + 10.0 Ω shunt | Shared `SPI2_HOST` (CS1) | `hv_power_ctrl` |
| **Biphasic H-Bridge** | 4× Broadcom `6N137` optocouplers → `IRF9640` (HS) / `IRF640N` (LS) | MCPWM / GPTimer + `ADC1` shunt feedback (`SENSE_NODE`) | `stim_driver` |
| **Electrode Diagnostics** | `AQV254` PhotoMOS relay + 50 kHz sub-sensory AC probe | `PIN_DIAG_ENABLE` + LEDC 50 kHz + `ADC1` | `safety_monitor` |
| **Hardware Interlocks** | 165 V SCR Crowbar (`LM311N` + `BT151`) + Physical E-Stop | `IRAM_ATTR` GPIO fault ISRs | `safety_monitor` |
| **Dual 6-DOF IMUs** | 2× `LSM6DS3` (`0x6A` shank/tibia, `0x6B` foot dorsum) | Shared `I2C_NUM_0` (`driver/i2c_master.h`) | `imu_driver` |
| **Plantar FSRs** | 4× `FSR 402` (Heel, 5th Met, 1st Met, Hallux) | Shared `ADC_UNIT_1` (`esp_adc`) | `fsr_driver` |
| **Gait Pipeline** | Complementary/Madgwick filter + ZUPT + 5-state Gait FSM | Software (Core 1) | `gait_engine` |
| **Telemetry & CLI** | BLE 5.x (NimBLE) + UART0 CLI | Core 0 (`bt`, `esp_driver_uart`) | `telemetry_comms` |

---

## Dual-Core FreeRTOS Task & Memory Architecture

To guarantee microsecond-accurate pulse safety and jitter-free 200 Hz gait processing, all RF/wireless interrupts and non-deterministic I/O are strictly isolated to **Core 0**, while real-time control runs exclusively on **Core 1**.

| Task | Core | Priority | Stack (Bytes) | Cadence / Trigger | Memory Domain |
| :--- | :---: | :---: | :---: | :--- | :--- |
| `safety_monitor_task` | **1** | 22 | 4096 | 100 Hz + `IRAM_ATTR` Fault ISR | Internal SRAM (`MALLOC_CAP_INTERNAL`) |
| `stim_ctrl_task` | **1** | 20 | 4096 | Event / 25–40 Hz (MCPWM/GPTimer) | Internal SRAM (`MALLOC_CAP_INTERNAL`) |
| `gait_pipeline_task` | **1** | 18 | 6144 | 200 Hz (5 ms exact) | Internal SRAM (`MALLOC_CAP_INTERNAL`) |
| `telemetry_tx_task` | **0** | 10 | 4096 | 50 Hz (20 ms) | Stack Internal / Buffers `MALLOC_CAP_SPIRAM` |
| `cli_cmd_task` | **0** | 8 | 4096 | Blocking UART/BLE RX | Stack Internal / Buffers `MALLOC_CAP_SPIRAM` |
| `housekeeping_task` | **0** | 5 | 3072 | 1 Hz | Stack Internal / Log Cache `MALLOC_CAP_SPIRAM` |
| NimBLE Host/Controller | **0** | IDF | IDF | RF / BLE 5.x events | `CONFIG_BT_NIMBLE_MEM_ALLOC_MODE_EXTERNAL=y` |

### Memory Domain Rule (N16R8 8 MB Octal PSRAM)
`sdkconfig.defaults` sets `CONFIG_SPIRAM_USE_CAPS_ALLOC=y` so standard `malloc()` and FreeRTOS task stacks remain in **Internal SRAM** (`MALLOC_CAP_INTERNAL`).
- **Core 1 Rule:** All Core 1 task stacks, ISR handlers (`IRAM_ATTR`), ISR-accessed state (`DRAM_ATTR`), and stimulation waveform/shunt buffers **MUST** reside in internal SRAM (`MALLOC_CAP_INTERNAL`). Never allocate Core 1 real-time data from PSRAM (cache misses or MSPI flash stalls violate deterministic timing and ISR safety).
- **Core 0 Rule:** Large BLE telemetry queues, offline session logs, and diagnostic buffers on Core 0 should allocate from 8 MB Octal PSRAM via `heap_caps_malloc(..., MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT)`.

---

## Safety Design Invariants

1. **Boot-Time HV Inhibit:** `PIN_HV_BOOST_EN` is driven **LOW** first during boot and stays LOW until `MCP41100` is programmed over SPI to the safe `45.0 V` minimum compliance setting (overriding its mid-scale `0x80` POR wiper state) and `MCP4921` is set to `0 mA`.
2. **Hardware Fail-Safe Gate Polarity:** All 4 H-bridge gate GPIOs (`HS_A`, `LS_A`, `HS_B`, `LS_B`) default to their inactive states (`6N137` LED OFF), which MUST map in hardware to all 4 MOSFETs (`IRF9640` / `IRF640N`) **OFF**.
3. **ISR Immediate Hardware Kill:** `PIN_CROWBAR_FAULT_IN` and `PIN_ESTOP_IN` ISRs (`IRAM_ATTR`) drive all 4 H-bridge gates inactive and pull `PIN_HV_BOOST_EN` LOW directly inside the ISR before notifying `safety_monitor_task`.
4. **Zero Net Biphasic Charge Imbalance:** `stim_driver_validate_params()` enforces $Q_{\text{anodic}} = Q_{\text{cathodic}}$ ($I_a \cdot PW_a = I_c \cdot PW_c$), mandatory inter-phase dead-time ($\ge 20\,\mu\text{s}$), and hard current ceiling ($\le 60\,\text{mA}$, DAC code $\le 983$).
5. **Diagnostic / HV Mutual Exclusion:** `PIN_DIAG_ENABLE` (`AQV254` PhotoMOS relay) and high-voltage H-bridge firing are strictly mutually exclusive with a mandatory relay settle guard (`DIAG_RELAY_SETTLE_MS`).

---

## Directory Structure

```text
firmware/
├── CMakeLists.txt
├── sdkconfig.defaults
├── partitions.csv
├── main/
│   ├── CMakeLists.txt
│   ├── system_context.h          # Shared bus handles, RTOS queues, EventGroup, SRAM/PSRAM policy
│   └── main.c                    # Safe boot sequence, bus init, pinned dual-core task startup
└── components/
    ├── board_config/             # Single source of truth: board_pinout.h & system_limits.h
    ├── hv_power_ctrl/            # Shared-SPI MCP41100 digipot + MCP4921 DAC drivers
    ├── stim_driver/              # Biphasic H-bridge (MCPWM/GPTimer), ramp, 10 Ω shunt monitor
    ├── safety_monitor/           # AQV254 50 kHz impedance check, fault ISRs, watchdog manager
    ├── imu_driver/               # Dual LSM6DS3 (0x6A / 0x6B) over ESP-IDF v5+ i2c_master
    ├── fsr_driver/               # 4x FSR 402 plantar zones on shared ADC1
    ├── gait_engine/              # Orientation filter (Complementary/Madgwick), ZUPT, 5-state FSM
    └── telemetry_comms/          # Binary protocol, NimBLE GATT service, UART CLI parser
```

---

## Build, Flash & Monitor

Ensure your ESP-IDF v5.3+ (or v6.x) environment is exported in your shell, then run from `firmware/`:

```powershell
# 1. Configure target for ESP32-S3 (applies sdkconfig.defaults)
idf.py set-target esp32s3

# 2. Build firmware
idf.py build

# 3. Flash and open serial monitor (replace COMx with your ESP32-S3-DevKitC-1 port)
idf.py -p COMx flash monitor
```

### Partition Table Summary (16 MB Flash)

| Partition | Type / SubType | Offset | Size | Purpose |
| :--- | :--- | :---: | :---: | :--- |
| `nvs` | `data / nvs` | `0x009000` | 32 KB | Calibration biases, prescription limits, BLE keys |
| `otadata` | `data / ota` | `0x011000` | 8 KB | Active OTA slot metadata |
| `phy_init` | `data / phy` | `0x013000` | 4 KB | RF calibration data |
| `ota_0` | `app / ota_0` | `0x020000` | 4 MB | Primary application image |
| `ota_1` | `app / ota_1` | `0x420000` | 4 MB | Secondary OTA / rollback image |
| `coredump` | `data / coredump` | `0x820000` | 64 KB | Post-mortem crash & fault diagnostics |
| `storage` | `data / spiffs` | `0x830000` | 8000 KB | LittleFS/SPIFFS offline session logs |
