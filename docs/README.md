---
layout: home
permalink: index.html

repository-name: e22-3yp-fes-foot-drop-orthosis
title: StrideX — Closed-Loop Cyber-Physical FES Orthosis for Foot Drop Rehabilitation
---

# StrideX: Closed-Loop Transcutaneous FES Orthosis for Foot Drop Rehabilitation

---

## Team
- E/22/182 - K.P.W.D.R. Kariyawasam (e22182@eng.pdn.ac.lk)
- E/22/291 - H.R. Prathapasinghe (e22291@eng.pdn.ac.lk)
- E/22/449 - G.G.K. Wimalaweera (e22449@eng.pdn.ac.lk)
- E/22/452 - Y.M.C.J. Yagabamunu (e22452@eng.pdn.ac.lk)

<p align="center">
  <img src="./images/cover2.jpeg" alt="StrideX Closed-Loop FES Orthosis" width="800">
</p>

#### Table of Contents
1. [Introduction](#introduction)
2. [Solution Architecture](#solution-architecture)
3. [Hardware & Software Designs](#hardware--software-designs)
4. [Testing](#testing)
5. [Detailed Budget](#detailed-budget)
6. [Conclusion](#conclusion)
7. [Links](#links)

---

## Introduction

**Foot drop** is a debilitating neuromuscular impairment caused by upper motor neuron lesions resulting from ischemic stroke, multiple sclerosis, or incomplete spinal cord injury. Patients lose voluntary control over ankle dorsiflexion during the swing phase of gait, causing the toes to drag along the ground and forcing exhausting compensatory biomechanics such as hip hiking and circumduction—markedly increasing fall risk and energy expenditure.

Conventional clinical treatment relies on passive plastic **Ankle-Foot Orthoses (AFOs)** that mechanically lock the ankle at a $90^\circ$ angle. While preventing toe drag, rigid AFOs restrict natural ankle mobility, accelerate disuse muscle atrophy, and provide zero neuromuscular re-education.

**StrideX** addresses these limitations as an active, wearable, closed-loop cyber-physical Functional Electrical Stimulation (FES) orthosis. By fusing multi-modal kinematic and plantar pressure sensors with an on-device machine learning safety classifier, StrideX detects gait phases in real time and delivers charge-balanced, constant-current biphasic electrical pulses to the **common peroneal nerve** and **tibialis anterior** muscle—lifting the foot naturally during swing while actively rebuilding muscle strength and neural pathways.

---

## Solution Architecture

StrideX partitions computation asymmetrically across the **ESP32-S3 Dual-Core SoC (240 MHz)** to separate hard real-time pulse control from non-deterministic machine learning inference and wireless communication:

```mermaid
flowchart LR
    subgraph SENSORS["Sensing Frontend (200 Hz)"]
        IMU["Dual 6-DOF IMUs<br/>(Shank & Foot via SPI)"]
        FSR["4x Insole FSRs<br/>(Buffered ADC)"]
    end

    subgraph MCU["ESP32-S3 Dual-Core (240 MHz)"]
        direction TB
        C0["Core 0 (PRO): Hard Real-Time<br/>200 Hz Gait FSM, Madgwick AHRS & PID"]
        C1["Core 1 (APP): ML & Comms<br/>TFLite 1D-CNN Inhibit & BLE 5.3 Server"]
    end

    subgraph OUTPUT["Analog Driver & Fail-Safe Stage"]
        direction TB
        BOOST["Dynamic Boost Converter<br/>(45V - 90V DC)"]
        HOWLAND["Enhanced Howland Current Pump<br/>(10 - 60 mA)"]
        HBRIDGE["Opto-Isolated HV MOSFET H-Bridge<br/>(Biphasic Pulses)"]
        SAFETY["Multi-Tiered Safety Network<br/>Crowbar + PTC | DC Caps | 50 kHz Check"]
    end

    subgraph CLOUD["Mobile Gateway & Clinical Cloud"]
        MOBILE["React Native App<br/>SQLite Offline Buffer"]
        BACKEND["TimescaleDB + PostgreSQL<br/>Next.js Clinician Dashboard"]
    end

    IMU --> C0
    FSR --> C0
    C0 --> C1
    C0 --> BOOST
    BOOST --> HOWLAND
    HOWLAND --> HBRIDGE
    HBRIDGE --> SAFETY
    C1 -.->|"50 kHz Detachment Check"| SAFETY
    SAFETY --> TARGET["Common Peroneal Nerve &<br/>Tibialis Anterior"]
    C1 <-->|"BLE 5.3 (50 Hz)"| MOBILE
    MOBILE <-->|"TLS 1.3 / HTTPS"| BACKEND
```

### Data & Control Flow
1. **Real-Time Plant Loop (Core 0 @ 200 Hz):** Polls dual 6-DOF IMUs and 4 insole FSRs every 5 ms, computes relative foot-to-shank pitch via a Madgwick filter, runs a 5-state gait Finite State Machine (FSM), and modulates stimulation pulse width via closed-loop PID.
2. **Edge ML & Telemetry (Core 1):** Evaluates sliding kinematic windows using a quantized TensorFlow Lite 1D-CNN to suppress false triggers during stair climbing or standing, while streaming AES-SHA encrypted binary telemetry over BLE 5.3 at 50 Hz.
3. **Closed-Loop Cloud Ecosystem:** A React Native companion app caches frames locally in SQLite during offline periods and syncs over TLS 1.3 to a PostgreSQL/TimescaleDB backend powering a Next.js clinician dashboard.

---

## Hardware & Software Designs

### 1. Wearable Sensing & Ergonomic Form Factor
* **Dual 6-DOF IMUs:** Mounted on the upper shank cuff (IMU #1) and a lace-clip foot pod (IMU #2) over SPI (200 Hz) to track sagittal angular velocity and dorsiflexion pitch without magnetometer distortion.
* **4-Channel Instrumented Insole:** Force-Sensitive Resistors positioned under the heel, 1st metatarsal, 5th metatarsal, and hallux, conditioned through op-amp transimpedance buffers and routed via a ribbon cable plug-in.
* **Lab-Stage Prototype Construction:** Uses a padded neoprene upper shank cuff housing the ESP32-S3, LiPo battery pack, emergency cutoff button, and external TENS hydrogel electrode leads, linked to the lace-clip foot pod via a coiled ankle link cable.

### 2. Programmable Constant-Current Analog Driver
* **Dynamic Compliance Rail ($45\text{ V} - 90\text{ V DC}$):** Adjusts boost converter headroom via a digital potentiometer based on real-time skin impedance to maximize power efficiency.
* **Precision Biphasic Output:** A 12-bit SPI DAC drives an Enhanced Howland Current Pump and high-voltage MOSFET H-Bridge to deliver charge-balanced biphasic pulses ($10 - 60\text{ mA}$ in $0.5\text{ mA}$ steps, $\pm 1\%$ regulation across $500\ \Omega - 2.5\ \text{k}\Omega$, $150 - 450\ \mu\text{s}$ pulse width, $25 - 40\text{ Hz}$).

### 3. Multi-Tiered Hardware & Skin Protection
* **50 kHz Sub-Sensory Electrode Check:** Injects an imperceptible 50 kHz micro-current through an optically isolated **Opto-MOS switch** (protected by **TVS/Schottky clamping diodes**) prior to stimulation bursts, immediately aborting firing if an electrode peels off or impedance exceeds $2.5\ \text{k}\Omega$.
* **Thyristor Crowbar & PTC Fuse:** Clamps the high-voltage rail to ground and trips a resettable polymer PTC fuse in $<50\ \mu\text{s}$ if output current exceeds $85\text{ mA}$ for $>1\text{ ms}$.
* **Series DC-Blocking Capacitors:** Dual $4.7\ \mu\text{F}, 100\text{ V}$ non-polarized capacitors prevent DC leakage under any H-bridge fault.
* **External Watchdog & Physical Cutoff:** Dedicated external watchdog IC (50 ms refresh window) paired with a physical emergency battery disconnect switch.

### 4. Embedded Firmware, Edge ML & Cloud Stack
* **Firmware (ESP-IDF / FreeRTOS):** Deterministic 200 Hz timer interrupts on Core 0; lock-free inter-core FIFO queues bridging Core 0 and Core 1.
* **Edge ML Safety Gate:** Quantized Int8 1D-CNN (TensorFlow Lite for Microcontrollers) classifying level walking vs. non-locomotive movements (stairs, sitting, stationary standing).
* **Mobile & Web Applications:** React Native mobile client (BLE 5.3 + SQLite offline queue) and Next.js clinician portal backed by PostgreSQL (patient records, RBAC via OAuth 2.0/JWT) and TimescaleDB (Gait Symmetry Index and fatigue trend analytics).

---

## Testing

*(Planned validation and verification benchmarks as hardware integration progresses)*

* **Benchtop Analog & Safety Verification:**
  * Constant-current regulation accuracy ($\pm 1\%$) across simulated resistive-capacitive skin loads ($500\ \Omega$ to $2.5\ \text{k}\Omega$).
  * Crowbar over-current trip latency ($<50\ \mu\text{s}$ at $>85\text{ mA}$) and 50 kHz open-electrode abort response time.
  * Opto-MOS galvanic isolation and TVS/Schottky transient clamping under rapid H-bridge polarity inversion.
* **Gait Detection & Edge ML Evaluation:**
  * Gait phase FSM trigger latency ($\le 15\text{ ms}$ post toe-off) and heel-strike ramp-down ($15\text{ ms}$) across varied walking cadences.
  * Confusion matrix and false-positive inhibit rate of the 1D-CNN classifier across stair ascent/descent, sitting, and weight-shifting trials.
* **System Endurance & Telemetry Stress Testing:**
  * Continuous battery runtime validation ($\ge 12\text{ hours}$ on a $3.7\text{ V}, 2000\text{ mAh}$ Li-ion pack) and BLE 5.3 packet-loss / SQLite offline recovery testing.

---

## Detailed Budget

| Item | Quantity | Unit Cost | Total |
| :--- | :---: | :---: | :---: |
| 6-DOF IMU Sensors (Shank & Foot) | 2 | 1,800 LKR | 3,600 LKR |
| Plantar Pressure Sensors (FSRs) | 4 | 1,050 LKR | 4,200 LKR |
| Compute & BLE Module (ESP32-S3) | 1 | 3,500 LKR | 3,500 LKR |
| External Hardware Watchdog IC | 1 | 850 LKR | 850 LKR |
| High-Voltage Boost Converter Stage | 1 | 2,700 LKR | 2,700 LKR |
| Biphasic H-Bridge Driver Stage | 1 | 1,200 LKR | 1,200 LKR |
| 50 kHz Impedance & Opto-MOS Check Stage | 1 | 400 LKR | 400 LKR |
| TENS Hydrogel Stimulation Electrodes | 1 | 1,400 LKR | 1,400 LKR |
| Thyristor Crowbar Protection Circuit | 1 | 250 LKR | 250 LKR |
| Resettable Polymer PTC Fuse | 1 | 150 LKR | 150 LKR |
| DC-Blocking Capacitors ($4.7\ \mu\text{F}$, $100\text{ V}$) | 2 | 125 LKR | 250 LKR |
| Physical Emergency Rocker Switch | 1 | 35 LKR | 35 LKR |
| Li-ion Battery Pack ($3.7\text{ V}$, $2000\text{ mAh}$) | 1 | 2,200 LKR | 2,200 LKR |
| Orthosis Cuff Enclosure & Instrumented Insole | 1 | 3,000 LKR | 3,000 LKR |
| **Total Estimated Prototype Cost** | | | **23,735 LKR** |

---

## Conclusion

StrideX integrates real-time biomechanical sensing, on-device machine learning safety gating, and programmable constant-current stimulation into a low-cost wearable orthosis under **24,000 LKR**. By actively triggering dorsiflexion during swing rather than immobilizing the ankle joint, the system restores natural gait clearance while promoting long-term neuromuscular recovery and remote clinical oversight.

### Future Developments & Commercialization
* **Miniaturized Custom 4-Layer PCB:** Consolidating the analog driver, crowbar protection, and ESP32-S3 onto a compact single-board wearable module with an ergonomic injection-molded cuff.
* **Adaptive Fatigue Compensation:** Extending the closed-loop PID controller to automatically adjust stimulation frequency and pulse width in response to real-time muscle fatigue curves detected across extended walking sessions.
* **Clinical Trials & Regulatory Pathway:** Partnering with local rehabilitation units in Sri Lanka to conduct structured clinical gait trials and pursue medical device certification for affordable domestic commercialization.

---

## Links

- [Project Repository](https://github.com/cepdnaclk/{{ page.repository-name }}){:target="_blank"}
- [Project Page](https://cepdnaclk.github.io/{{ page.repository-name }}){:target="_blank"}
- [Department of Computer Engineering](http://www.ce.pdn.ac.lk/)
- [University of Peradeniya](https://eng.pdn.ac.lk/)
