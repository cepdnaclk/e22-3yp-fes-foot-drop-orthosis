# LM358N Low-Side Shunt & Impedance Bench Test

Standalone ESP-IDF test firmware for validating an **LM358N (DIP-8)** non-inverting current-sense amplifier and a **10 Ω** low-side shunt with an **ESP32-S3-DevKitC-1** and a **35 V DC** bench supply.

> **Why 10 Ω instead of 0.5 Ω?**
> The LM358N has a ~2–3 mV input offset voltage. On a 0.5 Ω shunt, 35 mA only creates 17.5 mV (making the offset a ~17% error). On a **10 Ω shunt**, 35 mA creates **350 mV** (< 1% error), and breadboard contact resistance becomes negligible.

## Simple Breadboard Schematic

```text
   1. Power & Low-Side Shunt Stage:

      PSU (+35 V, 100 mA limit) ---> [ R_load (1k / 2.2k / 4.7k) ] --+--> LM358N Pin 3 (IN1+)
                                                                     |
                                                                  [10 Ω]
                                                                  Shunt
                                                                     |
      PSU (- GND) ---------------------------------------------------+--> Common GND (ESP32 GND)


   2. LM358N DIP-8 Pinout (Top View, notch at top):

                            +----u----+
        OUT1 (Pin 1) -------|1       8|------- ESP32 5V (VCC)
        IN1- (Pin 2) -------|2       7|--+     OUT2 (unused)
        IN1+ (Pin 3) -------|3       6|--+     IN2- (jumper Pin 6 to Pin 7)
         GND (Pin 4) -------|4       5|------- Common GND (IN2+ to GND)
                            +---------+


   3. Non-Inverting Gain Network (Op-Amp A):

        Pin 1 (OUT1) ----+----[ 1 kΩ (optional) ]----> ESP32 GPIO1 (ADC1_CH0)
                         |
                    [Rf = 33 kΩ]
                         |
        Pin 2 (IN1-) ----+
                         |
                    [Rg = 10 kΩ]
                         |
                    Common GND
```

### Gain Formula
$$G = 1 + \frac{R_f}{R_g} = 1 + \frac{33\text{ k}\Omega}{10\text{ k}\Omega} = 4.3\text{ V/V}$$

With a **10 Ω** shunt, sensitivity is $10\text{ }\Omega \times 4.3 = \mathbf{43.0\text{ mV/mA}}$.
*(If you have different resistors on hand—e.g. `22 kΩ + 10 kΩ` → $G = 3.2$, or `47 kΩ + 10 kΩ` → $G = 5.7$—just type `g 3.2` or `g 5.7` in the serial monitor without recompiling.)*

## Pin-by-Pin Wiring Table

| LM358N Pin | Name | Connect To |
| :---: | :---: | :--- |
| **1** | `OUT1` | One side of `Rf (33 kΩ)` **and** to ESP32 **`GPIO1`** (ideally through a `1 kΩ` series resistor) |
| **2** | `IN1-` | Other side of `Rf (33 kΩ)` **and** top of `Rg (10 kΩ)` |
| **3** | `IN1+` | Top leg of `10 Ω` shunt (junction with `R_load`) |
| **4** | `GND` | Common `GND` (ESP32 `GND` + PSU `(-)` + bottom of `10 Ω` shunt + bottom of `Rg`) |
| **5** | `IN2+` | Common `GND` (parks unused op-amp B cleanly) |
| **6** | `IN2-` | Connect directly to Pin 7 (`OUT2`) |
| **7** | `OUT2` | Connect directly to Pin 6 (`IN2-`) |
| **8** | `VCC` | ESP32 **`5V`** pin (gives clean ~0–3.4 V output swing without saturating early) |

> **Safety Notes:**
> - Set the bench PSU current limit to **100 mA** (or **50 mA** for 1 kΩ–4.7 kΩ tests).
> - Always switch **OFF** the 35 V supply before disconnecting `R_load` or the `10 Ω` shunt.
> - Keep `R_load >= 500 Ω` at 35 V with $G = 4.3$ so `OUT1` stays safely below 3.0 V.

## Build, Flash & Monitor

Run from `firmware/moduleTesting/lm358_impedance_test/` inside an ESP-IDF terminal:

```powershell
idf.py set-target esp32s3
idf.py build
idf.py -p COMx flash monitor
```

## Monitor Commands

Type directly into `idf.py monitor` and press Enter:

- `v <volts>` — Set the exact multimeter-measured supply voltage (e.g., `v 34.92`)
- `g <gain>` — Update op-amp gain $G = 1 + R_f / R_g$ at runtime (e.g., `g 3.2`)
- `s <ohms>` — Update shunt resistance at runtime (default `10.0`)
- `z` — Zero-calibrate LM358N offset while the 35 V supply is OFF
- `r` — Reset zero offset to `0.0 mV`
- `h` — Show command help

## Expected Readings at 35 V DC (`10 Ω` shunt, `G = 4.3`)

| $R_{\text{load}}$ | Current ($I$) | $V_{\text{shunt}}$ | LM358N `OUT1` ($43\text{ mV/mA}$) | Power in $R_{\text{load}}$ |
| :---: | :---: | :---: | :---: | :---: |
| `500 Ω` | `68.6 mA` | `686 mV` | `2951 mV` | `2.35 W` |
| `1.0 kΩ` | `34.7 mA` | `347 mV` | `1490 mV` | `1.20 W` |
| `2.2 kΩ` | `15.8 mA` | `158 mV` | `681 mV` | `0.55 W` |
| `4.7 kΩ` | `7.43 mA` | `74 mV` | `320 mV` | `0.26 W` |
