export interface GaitStateSpec {
  id: number;
  code: string;
  name: string;
  phaseRange: [number, number]; // normalized 0..1 gait cycle
  fesActive: boolean;
  trigger: string;
  action: string;
  latency: string;
  accent: 'cyan' | 'emerald' | 'amber' | 'indigo' | 'crimson';
  fsrPattern: [number, number, number, number]; // [Heel, Met5, Met1, Hallux] nominal
}

export interface SafetyLayer {
  id: string;
  tier: string;
  title: string;
  components: string;
  threshold: string;
  response: string;
  domain: 'Hardware' | 'Analog/Isolation' | 'Firmware ISR';
  formula?: string;
  rationale: string;
}

export interface RtosTaskSpec {
  name: string;
  core: 0 | 1;
  priority: number;
  stackBytes: number;
  cadence: string;
  memoryDomain: 'Internal SRAM (MALLOC_CAP_INTERNAL)' | '8 MB Octal PSRAM Buffers';
  responsibility: string;
}

export interface ArchitectureBlock {
  id: string;
  stage: 'power' | 'sensing' | 'compute' | 'hv_driver' | 'safety' | 'comms';
  title: string;
  subtitle: string;
  parts: string[];
  bus: string;
  summary: string;
  designDecision: string;
  metrics: { label: string; value: string }[];
}

export interface ClinicalLimit {
  parameter: string;
  macro: string;
  value: string;
  note: string;
}

export const HERO_METRICS = [
  { label: 'Gait Loop Cadence', value: '200 Hz', sub: '5 ms Core 1 determinism' },
  { label: 'Trigger & Cutoff', value: '≤ 15 ms', sub: 'Toe-off fire / heel-strike stop' },
  { label: 'Compliance Rail', value: '45–160 V', sub: 'MCP41100 adaptive Nixie boost' },
  { label: 'Constant Current', value: '0–60 mA', sub: 'Zero net DC biphasic pulses' },
];

export const GAIT_STATES: GaitStateSpec[] = [
  {
    id: 1,
    code: 'HEEL_STRIKE',
    name: 'Heel Strike (Initial Contact)',
    phaseRange: [0.0, 0.14],
    fesActive: false,
    trigger: 'FSR1 (Heel) impact + abrupt deceleration peak in shank IMU (0x6A)',
    action: 'Immediate FES burst termination so foot lowers smoothly onto ground.',
    latency: '≤ 15 ms cutoff',
    accent: 'emerald',
    fsrPattern: [0.95, 0.15, 0.08, 0.0],
  },
  {
    id: 2,
    code: 'LOADING_RESPONSE',
    name: 'Loading Response & Mid-Stance',
    phaseRange: [0.14, 0.38],
    fesActive: false,
    trigger: 'FSR1 (Heel) + FSR2 (5th Metatarsal) confirm stable plantigrade stance',
    action: 'Stimulation strictly inhibited; Zero-Velocity Update (ZUPT) resets gyro yaw drift every stride.',
    latency: 'ZUPT Reset Active',
    accent: 'indigo',
    fsrPattern: [0.75, 0.85, 0.72, 0.25],
  },
  {
    id: 3,
    code: 'TERMINAL_STANCE',
    name: 'Terminal Stance (Heel-Off)',
    phaseRange: [0.38, 0.54],
    fesActive: false,
    trigger: 'Heel unloads while bodyweight shifts anteriorly onto FSR3 (1st Metatarsal)',
    action: 'Controller arms stimulator, verifies pre-stim 50 kHz electrode impedance via AQV254 relay.',
    latency: '5 ms AQV254 guard',
    accent: 'amber',
    fsrPattern: [0.08, 0.45, 0.96, 0.72],
  },
  {
    id: 4,
    code: 'PRE_SWING_TOE_OFF',
    name: 'Pre-Swing (Toe-Off Trigger)',
    phaseRange: [0.54, 0.66],
    fesActive: true,
    trigger: 'Rapid drop across metatarsals / FSR4 (Hallux) + positive shank pitch rate (ω_pitch)',
    action: 'Fires trapezoidal-ramp biphasic FES burst to common peroneal nerve for rapid dorsiflexion.',
    latency: '≤ 15 ms trigger',
    accent: 'cyan',
    fsrPattern: [0.0, 0.05, 0.22, 0.85],
  },
  {
    id: 5,
    code: 'SWING',
    name: 'Swing Phase (Active Clearance)',
    phaseRange: [0.66, 1.0],
    fesActive: true,
    trigger: 'All 4 plantar FSRs unloaded; foot dorsum IMU (0x6B) tracks positive dorsiflexion pitch',
    action: 'Sustains constant-current charge-balanced pulses (25–40 Hz) until next heel strike.',
    latency: 'Closed-loop active',
    accent: 'cyan',
    fsrPattern: [0.0, 0.0, 0.0, 0.0],
  },
];

export const SAFETY_LAYERS: SafetyLayer[] = [
  {
    id: 'crowbar',
    tier: 'Layer 01',
    title: 'Hardware 164.8 V SCR Overvoltage Crowbar',
    components: 'LM311N/P Comparator + BT151-500R Thyristor + LM385Z-2.5 Ref',
    threshold: '164.84 V DC hard trip',
    response: '~200 ns hardware latch + GPIO40 IRAM_ATTR ISR',
    domain: 'Hardware',
    formula: 'V_trip = 2.50 V × (1,000 kΩ + 15.4 kΩ) / 15.4 kΩ = 164.84 V',
    rationale:
      'Operates completely independently of software. Uncommitted LM311 collector draws 0 mA idle while monitoring the RN65D 500 V divider against the micropower LM385Z-2.5 reference.',
  },
  {
    id: 'isolation',
    tier: 'Layer 02',
    title: '5,000 Vrms Galvanic Gate Isolation',
    components: '4× Broadcom 6N137 (10 MBd) + 4× 1N4742A 12 V Zeners',
    threshold: '5,000 Vrms dielectric barrier',
    response: 'Boot-safe INACTIVE logic forces all 4 MOSFETs OFF',
    domain: 'Analog/Isolation',
    rationale:
      'Selected over slow phototransistor arrays (PC847/LTV-847) for nanosecond edge fidelity across the IRF9640/IRF640N H-bridge while keeping the ESP32-S3 completely isolated from 160 V transients.',
  },
  {
    id: 'impedance',
    tier: 'Layer 03',
    title: '50 kHz Sub-Sensory Electrode Impedance Gate',
    components: 'Panasonic AQV254 PhotoMOS + LEDC 50 kHz + PR03 10 kΩ 3 W + 2× BAT43',
    threshold: 'Valid skin window: 200 Ω – 5,000 Ω',
    response: 'Aborts stimulation prior to HV release (5 ms settle guard)',
    domain: 'Analog/Isolation',
    rationale:
      'Wired in Connection A for bidirectional AC excitation through a 400 V blocking solid-state relay. Strictly mutually exclusive with HV H-bridge pulsing to prevent electrode peel-off burns.',
  },
  {
    id: 'dc-blocking',
    tier: 'Layer 04',
    title: 'Zero Net DC & Transient Clamping Output Stage',
    components: '2× WIMA MKS4 2.2 µF / 250 V Film Caps + P6KE200CA 600 W TVS',
    threshold: 'Q_anodic = Q_cathodic (0.0 µC net DC)',
    response: 'Physical DC open-circuit + 600 W bidirectional surge clamp',
    domain: 'Hardware',
    formula: 'I_+ · t_+ = I_- · t_-  (≥ 20 µs inter-phase dead-time)',
    rationale:
      'Series non-polarized film capacitors make sustained electrolytic DC skin damage physically impossible even under a shorted MOSFET failure, reinforced by firmware charge-balance validation.',
  },
  {
    id: 'boot-por',
    tier: 'Layer 05',
    title: 'POR Safe-Trim & 68 mA Shunt Current Guard',
    components: 'MCP41100 SPI Digipot + PIN_HV_BOOST_EN (GPIO42) + 10.0 Ω Shunt',
    threshold: '45 V boot clamp / 68 mA SW overcurrent trip',
    response: 'Boot HV inhibit until SPI trim completes + ADC1 shunt cutoff',
    domain: 'Firmware ISR',
    formula: 'V_SENSE = I_stim × 10.0 Ω  →  0.60 V @ 60 mA, 0.68 V trip',
    rationale:
      'MCP41100 powers up at mid-scale (wiper 128 ≈ 102 V); firmware holds GPIO42 LOW until SPI sets 45 V and MCP4921 sets 0 mA. Direct SENSE_NODE tap avoids INA181 saturation (which is reserved solely for 0.5 Ω bench shunts).',
  },
  {
    id: 'estop-isr',
    tier: 'Layer 06',
    title: 'Physical E-Stop & Dual-Core IRAM_ATTR Cutoff',
    components: 'Hardware E-Stop Switch (GPIO41) + Core 1 Watchdog + Internal SRAM',
    threshold: 'Immediate hardware interrupt (sub-microsecond)',
    response: 'Drives 4× H-Bridge gates INACTIVE & GPIO42 LOW inside ISR',
    domain: 'Firmware ISR',
    rationale:
      'All real-time Core 1 stacks and fault ISRs reside exclusively in Internal SRAM (MALLOC_CAP_INTERNAL) so Octal PSRAM cache misses or Core 0 BLE activity can never delay emergency shutoff.',
  },
];

export const RTOS_TASKS: RtosTaskSpec[] = [
  {
    name: 'safety_monitor_task',
    core: 1,
    priority: 22,
    stackBytes: 4096,
    cadence: '100 Hz + IRAM_ATTR ISR',
    memoryDomain: 'Internal SRAM (MALLOC_CAP_INTERNAL)',
    responsibility: 'Hardware WDT, crowbar/E-stop fault latch, AQV254 50 kHz impedance check',
  },
  {
    name: 'stim_ctrl_task',
    core: 1,
    priority: 20,
    stackBytes: 4096,
    cadence: 'Event / 25–40 Hz',
    memoryDomain: 'Internal SRAM (MALLOC_CAP_INTERNAL)',
    responsibility: 'Trapezoidal ramp, MCP41100/MCP4921 SPI updates, 10 Ω shunt check, MCPWM/GPTimer pulses',
  },
  {
    name: 'gait_pipeline_task',
    core: 1,
    priority: 18,
    stackBytes: 6144,
    cadence: '200 Hz (5 ms exact)',
    memoryDomain: 'Internal SRAM (MALLOC_CAP_INTERNAL)',
    responsibility: 'Dual LSM6DS3 (400 kHz I2C) + 4× FSR 402 (ADC1), orientation filter, ZUPT, 5-state FSM',
  },
  {
    name: 'telemetry_tx_task',
    core: 0,
    priority: 10,
    stackBytes: 4096,
    cadence: '50 Hz (20 ms)',
    memoryDomain: '8 MB Octal PSRAM Buffers',
    responsibility: 'Binary packet framing, NimBLE BLE 5.x GATT notifications & UART streaming',
  },
  {
    name: 'cli_cmd_task',
    core: 0,
    priority: 8,
    stackBytes: 4096,
    cadence: 'Blocking RX',
    memoryDomain: '8 MB Octal PSRAM Buffers',
    responsibility: 'UART0 CLI & BLE clinical prescription parameter parsing with bounds checks',
  },
  {
    name: 'housekeeping_task',
    core: 0,
    priority: 5,
    stackBytes: 3072,
    cadence: '1 Hz',
    memoryDomain: '8 MB Octal PSRAM Buffers',
    responsibility: 'Heap/stack high-water marks, NVS calibration persistence, status LED heartbeat',
  },
];

export const ARCHITECTURE_BLOCKS: ArchitectureBlock[] = [
  {
    id: 'sensing',
    stage: 'sensing',
    title: 'Wearable Sensing Frontend',
    subtitle: 'Dual 6-DOF IMUs + 4-Zone Plantar FSR Insole',
    parts: ['2× ST LSM6DS3 (0x6A, 0x6B)', '4× Interlink FSR 402', '10 kΩ + 100 nF RC (159 Hz)'],
    bus: 'I2C_NUM_0 (400 kHz) + ADC1_CH3..6',
    summary:
      'Tracks shank & foot sagittal kinematics at 200 Hz alongside four plantar ground-contact zones (Heel, 5th Met, 1st Met, Hallux) wired passively without op-amp overhead.',
    designDecision:
      '6-DOF chosen over 9-DOF because indoor steel rebar and 160 V switching transients corrupt magnetometers; gravity anchors pitch/roll while stance-phase ZUPT zeros yaw drift every stride.',
    metrics: [
      { label: 'Sampling Rate', value: '200 Hz' },
      { label: 'I2C Pull-Ups', value: '2.2 kΩ stiff' },
      { label: 'FSR Filter fc', value: '159 Hz' },
    ],
  },
  {
    id: 'compute',
    stage: 'compute',
    title: 'ESP32-S3-DevKitC-1 (N16R8)',
    subtitle: 'Asymmetric Dual-Core Xtensa LX7 @ 240 MHz',
    parts: ['16 MB QIO Flash (Dual-OTA)', '8 MB Octal PSRAM', 'ESP-IDF v6.1.1 + FreeRTOS'],
    bus: 'Core 1 (Internal SRAM) ⇄ Core 0 (PSRAM)',
    summary:
      'Strictly isolates hard real-time safety, gait estimation, and microsecond pulse control on Core 1 while delegating BLE 5.x (NimBLE), UART CLI, and logging queues to Core 0.',
    designDecision:
      'All 6 analog channels are pinned exclusively to ADC1 to avoid RF/BLE contention on ADC2; GPIO33–37 remain untouched for Octal PSRAM.',
    metrics: [
      { label: 'Flash / PSRAM', value: '16 MB / 8 MB' },
      { label: 'Tick Rate', value: '1 kHz' },
      { label: 'Core Isolation', value: 'RT on Core 1' },
    ],
  },
  {
    id: 'power',
    stage: 'power',
    title: 'Power & Precision Reference',
    subtitle: '1S Li-ion + 12 V Gate Rail + 2.50 V Shunt Ref',
    parts: ['18650 3.7 V 3500 mAh', 'TP4056 + DW01A', 'MT3608 (+12 V)', 'LM385Z-2.5 (2.50 V)'],
    bus: '+3.3 V Logic | +12 V Gate | 2.50 V VREF',
    summary:
      'Single-cell Li-ion feeds onboard 3.3 V LDO and MT3608 12 V converter for gate drive, LM358N, and HV boost input; micropower LM385Z-2.5 anchors both DAC and crowbar precision.',
    designDecision:
      'LM385Z-2.5 (80 µA bias via 10 kΩ) replaced TL431/LT431 to save battery quiescent current and eliminate capacitive-load instability.',
    metrics: [
      { label: 'Battery Capacity', value: '3500 mAh' },
      { label: 'Ref Voltage', value: '2.50 V ±1.5%' },
      { label: 'Ref Bias', value: '80 µA' },
    ],
  },
  {
    id: 'hv_driver',
    stage: 'hv_driver',
    title: 'Adaptive HV & Biphasic FES Stage',
    subtitle: '45–160 V Dynamic Boost + Constant-Current Sink + H-Bridge',
    parts: [
      'Nixie HV Boost + MCP41100',
      'MCP4921 DAC + LM358N + IRF640N',
      '4× 6N137 + 2× IRF9640 / 2× IRF640N',
    ],
    bus: 'SPI2_HOST (CS0/CS1) + MCPWM/GPTimer',
    summary:
      'Dynamically trims HV headroom to match measured skin impedance, regulates 0–60 mA across 500–2500 Ω via a closed-loop active sink (10.0 Ω shunt), and flips polarity through an optoisolated H-bridge.',
    designDecision:
      'Direct SENSE_NODE tap feeds GPIO1 (0–0.60 V). The inventory INA181A2 (50 V/V) is strictly excluded from the 10 Ω shunt (would saturate at 6.6 mA) and reserved only for 0.5 Ω bench tests.',
    metrics: [
      { label: 'Compliance Rail', value: '45–160 V DC' },
      { label: 'DAC Resolution', value: '12-bit (0–983)' },
      { label: 'Isolation', value: '5000 Vrms' },
    ],
  },
  {
    id: 'safety',
    stage: 'safety',
    title: 'Hardware Interlocks & Diagnostics',
    subtitle: '164.8 V SCR Crowbar + 50 kHz Impedance Probe + E-Stop',
    parts: ['LM311N/P + BT151-500R', 'Panasonic AQV254 PhotoMOS', '2× WIMA 2.2 µF/250 V', 'P6KE200CA'],
    bus: 'GPIO38–42 (ISRs + LEDC 50 kHz + ADC1_CH1)',
    summary:
      'Combines sub-microsecond hardware overvoltage clamping, pre-burst electrode detachment sensing, series DC-blocking film capacitors, and ISR-level physical emergency shutoff.',
    designDecision:
      'Diagnostic PhotoMOS relay (AQV254) and HV H-bridge switching are firmware-interlocked with a mandatory 5 ms settle guard so 160 V pulses never backfeed the 3.3 V ADC probe.',
    metrics: [
      { label: 'Crowbar Trip', value: '164.84 V' },
      { label: 'Valid Z Range', value: '200 Ω–5 kΩ' },
      { label: 'TVS Rating', value: '600 W Bidir' },
    ],
  },
  {
    id: 'comms',
    stage: 'comms',
    title: 'Wireless Telemetry & Clinical CLI',
    subtitle: 'BLE 5.x NimBLE Server + UART0 Diagnostics',
    parts: ['NimBLE GATT Stack (Core 0)', '50 Hz Binary Frames', 'UART0 CLI (GPIO43/44)'],
    bus: 'BLE 5.x RF + UART_NUM_0',
    summary:
      'Streams real-time gait FSM states, dual-IMU angles, 4-zone FSR pressures, shunt current, and electrode impedance while accepting clinical bounds updates without perturbing Core 1 timing.',
    designDecision:
      'All BLE heap buffers and offline storage queues allocate out of 8 MB Octal PSRAM (CONFIG_BT_NIMBLE_MEM_ALLOC_MODE_EXTERNAL=y) alongside an 8 MB SPIFFS/LittleFS session partition.',
    metrics: [
      { label: 'Telemetry Rate', value: '50 Hz' },
      { label: 'Log Storage', value: '8000 KB' },
      { label: 'OTA Slots', value: 'Dual 4 MB' },
    ],
  },
];

export const CLINICAL_LIMITS: ClinicalLimit[] = [
  { parameter: 'Max Stimulation Current', macro: 'STIM_CURRENT_MAX_MA', value: '60.0 mA', note: 'Hard firmware ceiling' },
  { parameter: 'SW Overcurrent Trip', macro: 'STIM_OVERCURRENT_FAULT_MA', value: '68.0 mA', note: '0.68 V on ADC1_CH0' },
  { parameter: 'DAC Ceiling / Max Code', macro: 'DAC_MCP4921_MAX_CODE', value: '600 mV / 983', note: '12-bit @ 2.50 V VREF' },
  { parameter: 'HV Compliance Window', macro: 'HV_COMPLIANCE_MIN / MAX_V', value: '45.0 – 160.0 V', note: '45 V safe POR boot trim' },
  { parameter: 'Pulse Width Bounds', macro: 'STIM_PULSE_WIDTH_MIN / MAX_US', value: '50 – 500 µs', note: 'Symmetric biphasic phases' },
  { parameter: 'Inter-Phase Dead-Time', macro: 'STIM_INTERPHASE_DEADTIME_MIN_US', value: '≥ 20 µs', note: 'Prevents phase overlap' },
  { parameter: 'Leg Switch Dead-Time', macro: 'STIM_LEG_DEADTIME_MIN_US', value: '≥ 5 µs', note: 'Anti-shoot-through guard' },
  { parameter: 'Pulse Frequency Bounds', macro: 'STIM_FREQ_MIN / MAX_HZ', value: '20 – 50 Hz', note: 'Default clinical 25–40 Hz' },
  { parameter: 'Electrode Impedance Window', macro: 'ELECTRODE_Z_MIN / MAX_OHM', value: '200 Ω – 5,000 Ω', note: '50 kHz AQV254 probe' },
  { parameter: 'Diagnostic Settle Guard', macro: 'DIAG_RELAY_SETTLE_MS', value: '5 ms', note: 'HV / diag mutual exclusion' },
];
