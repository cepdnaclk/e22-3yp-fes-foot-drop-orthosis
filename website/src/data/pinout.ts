export type PinDomain = 'ADC1' | 'I2C' | 'SPI2' | 'H-Bridge' | 'Safety / Diag' | 'UART / Sys';

export interface PinAssignment {
  gpio: string;
  macro: string;
  subsystem: string;
  domain: PinDomain;
  notes: string;
}

export const GPIO_PINOUT: PinAssignment[] = [
  {
    gpio: 'GPIO1',
    macro: 'PIN_SHUNT_CURR_ADC',
    subsystem: 'Current Feedback',
    domain: 'ADC1',
    notes: 'ADC1_CHANNEL_0: direct SENSE_NODE tap (0–0.60 V via 10 kΩ; 0.68 V trip)',
  },
  {
    gpio: 'GPIO2',
    macro: 'PIN_IMPEDANCE_ADC',
    subsystem: 'Impedance Sense',
    domain: 'ADC1',
    notes: 'ADC1_CHANNEL_1: 50 kHz sub-sensory probe envelope via BAT43 clamp',
  },
  {
    gpio: 'GPIO4',
    macro: 'PIN_FSR_HEEL_ADC',
    subsystem: 'FSR1 Heel (Calcaneus)',
    domain: 'ADC1',
    notes: 'ADC1_CHANNEL_3: initial contact / ≤ 15 ms FES cutoff',
  },
  {
    gpio: 'GPIO5',
    macro: 'PIN_FSR_MET5_ADC',
    subsystem: 'FSR2 5th Metatarsal',
    domain: 'ADC1',
    notes: 'ADC1_CHANNEL_4: loading response / ZUPT confirmation',
  },
  {
    gpio: 'GPIO6',
    macro: 'PIN_FSR_MET1_ADC',
    subsystem: 'FSR3 1st Metatarsal',
    domain: 'ADC1',
    notes: 'ADC1_CHANNEL_5: terminal stance / heel-off arming',
  },
  {
    gpio: 'GPIO7',
    macro: 'PIN_FSR_HALLUX_ADC',
    subsystem: 'FSR4 Hallux (Great Toe)',
    domain: 'ADC1',
    notes: 'ADC1_CHANNEL_6: pre-swing / toe-off FES fire trigger',
  },
  {
    gpio: 'GPIO8 / GPIO9',
    macro: 'PIN_I2C_SDA / PIN_I2C_SCL',
    subsystem: 'Dual 6-DOF IMUs',
    domain: 'I2C',
    notes: 'I2C_NUM_0 @ 400 kHz, stiff 2.2 kΩ pull-ups (LSM6DS3 0x6A & 0x6B)',
  },
  {
    gpio: 'GPIO11 / 12 / 13',
    macro: 'PIN_SPI_MOSI / SCLK / MISO',
    subsystem: 'Shared SPI2 Bus',
    domain: 'SPI2',
    notes: 'SPI2_HOST (FSPI) single-owner shared bus for HV digipot & DAC',
  },
  {
    gpio: 'GPIO10',
    macro: 'PIN_SPI_CS_MCP41100',
    subsystem: 'HV Compliance Digipot',
    domain: 'SPI2',
    notes: 'SPI2_HOST CS0: trims Nixie boost 45–160 V (initialized to 45 V before HV enable)',
  },
  {
    gpio: 'GPIO14 / GPIO21',
    macro: 'PIN_SPI_CS_MCP4921 / PIN_DAC_LDAC',
    subsystem: '12-Bit Current DAC',
    domain: 'SPI2',
    notes: 'SPI2_HOST CS1 + synchronous latch (0–983 codes → 0–60 mA)',
  },
  {
    gpio: 'GPIO15 / GPIO16',
    macro: 'PIN_HBRIDGE_HS_A / LS_A',
    subsystem: 'H-Bridge Leg A',
    domain: 'H-Bridge',
    notes: 'Via 2× Broadcom 6N137 optocouplers (boot INACTIVE = MOSFETs OFF)',
  },
  {
    gpio: 'GPIO17 / GPIO18',
    macro: 'PIN_HBRIDGE_HS_B / LS_B',
    subsystem: 'H-Bridge Leg B',
    domain: 'H-Bridge',
    notes: 'Via 2× Broadcom 6N137 optocouplers (≥ 5 µs leg switching dead-time)',
  },
  {
    gpio: 'GPIO38',
    macro: 'PIN_DIAG_ENABLE',
    subsystem: 'Diagnostic Relay Enable',
    domain: 'Safety / Diag',
    notes: 'Drives Panasonic AQV254 PhotoMOS via 430 Ω (~4.9 mA); mutually exclusive with HV',
  },
  {
    gpio: 'GPIO39',
    macro: 'PIN_DIAG_PROBE_PWM',
    subsystem: '50 kHz Probe Excitation',
    domain: 'Safety / Diag',
    notes: 'LEDC 50 kHz carrier through 10 kΩ 3 W flameproof PR03 resistor',
  },
  {
    gpio: 'GPIO40',
    macro: 'PIN_CROWBAR_FAULT_IN',
    subsystem: 'Crowbar Fault ISR',
    domain: 'Safety / Diag',
    notes: 'IRAM_ATTR interrupt from LM311N/BT151 164.8 V crowbar → instant cutoff',
  },
  {
    gpio: 'GPIO41',
    macro: 'PIN_ESTOP_IN',
    subsystem: 'Manual E-Stop ISR',
    domain: 'Safety / Diag',
    notes: 'IRAM_ATTR hardware switch interrupt → drives all gates INACTIVE in ISR',
  },
  {
    gpio: 'GPIO42',
    macro: 'PIN_HV_BOOST_EN',
    subsystem: 'HV Boost Enable',
    domain: 'Safety / Diag',
    notes: 'Strictly held LOW at boot until MCP41100 is trimmed to 45 V & DAC = 0 mA',
  },
  {
    gpio: 'GPIO43 / GPIO44',
    macro: 'PIN_UART_CLI_TX / RX',
    subsystem: 'UART0 Clinical CLI',
    domain: 'UART / Sys',
    notes: 'UART_NUM_0 Core 0 diagnostic shell & parameter commands',
  },
  {
    gpio: 'GPIO47 / GPIO48',
    macro: 'PIN_EXT_WDT_FEED / STATUS_LED',
    subsystem: 'Watchdog & Heartbeat',
    domain: 'UART / Sys',
    notes: 'External WDT kick & DevKitC-1 addressable status LED',
  },
];

export const RESERVED_PINS = [
  { range: 'GPIO0, 3, 45, 46', reason: 'ESP32-S3 Boot Strapping Pins (avoided for safety)' },
  { range: 'GPIO19 – GPIO20', reason: 'Native USB-JTAG / Serial debugging interface' },
  { range: 'GPIO26 – GPIO32', reason: '16 MB QIO SPI Flash bus' },
  { range: 'GPIO33 – GPIO37', reason: '8 MB Octal PSRAM (N16R8), strictly off-limits' },
  { range: 'All ADC2 Channels', reason: 'Excluded to eliminate BLE 5.x RF contention' },
];
