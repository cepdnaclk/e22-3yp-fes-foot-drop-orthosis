# INA181A2 Low-Side Shunt & Impedance Bench Test

Standalone ESP-IDF test firmware for validating the **INA181A2** ($G = 50\text{ V/V}$) current-sense amplifier and **0.5 Ω** low-side shunt with an **ESP32-S3-DevKitC-1** and a **35 V DC** bench supply.

## Wiring Summary

| Pin | Connect To |
| :--- | :--- |
| PSU `+35 V` | Top of dummy skin resistor ($R_{\text{load}}$) |
| Bottom of $R_{\text{load}}$ | Top leg of `0.5 Ω` shunt (breadboard row A) |
| Bottom leg of `0.5 Ω` shunt | PSU `GND (-)` + ESP32-S3 `GND` (breadboard row B) |
| INA181A2 Pin 1 (`OUT`) | ESP32-S3 `GPIO1` (`ADC1_CH0`) |
| INA181A2 Pin 2 (`GND`) | Common `GND` |
| INA181A2 Pin 3 (`IN+`) | Breadboard row A (right next to top leg of `0.5 Ω` shunt) |
| INA181A2 Pin 4 (`IN-`) | Breadboard row B (right next to bottom leg of `0.5 Ω` shunt) |
| INA181A2 Pin 5 (`REF`) | Common `GND` |
| INA181A2 Pin 6 (`VS`) | ESP32-S3 `3V3` (optional `0.1 µF` decoupling cap to GND) |

> **Safety Notes:**
> - Set the bench PSU current limit to **100 mA**.
> - Always switch **OFF** the 35 V supply before disconnecting $R_{\text{load}}$ or the `0.5 Ω` shunt.
> - Size $R_{\text{load}}$ wattage for continuous DC ($P = V^2 / R$: e.g., `1 kΩ` needs 2 W+, `2.2 kΩ` needs 1 W+, `4.7 kΩ` needs 0.5 W+).

## Build, Flash & Monitor

Run from `firmware/moduleTesting/ina181_impedance_test/` inside an ESP-IDF terminal:

```powershell
idf.py set-target esp32s3
idf.py build
idf.py -p COMx flash monitor
```

## Monitor Commands

Type directly into `idf.py monitor` and press Enter:

- `v <volts>` — Set the exact multimeter-measured supply voltage (e.g., `v 34.92`)
- `z` — Zero-calibrate offset while the 35 V supply is OFF
- `r` — Reset zero offset to `0.0 mV`
- `h` — Show command help

## Expected Readings at 35 V DC

| $R_{\text{load}}$ | Current ($I$) | INA181 `OUT` ($25\text{ mV/mA}$) | Power in $R_{\text{load}}$ |
| :---: | :---: | :---: | :---: |
| `500 Ω` | `70.0 mA` | `1750 mV` | `2.45 W` |
| `1.0 kΩ` | `35.0 mA` | `875 mV` | `1.23 W` |
| `2.2 kΩ` | `15.9 mA` | `398 mV` | `0.56 W` |
| `4.7 kΩ` | `7.45 mA` | `186 mV` | `0.26 W` |
