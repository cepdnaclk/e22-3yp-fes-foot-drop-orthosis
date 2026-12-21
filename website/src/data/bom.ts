export type BomStatus = 'Procured' | 'Pending' | 'Projected';

export type BomModule =
  | 'System Control'
  | 'Power'
  | 'FES Driver'
  | 'Safety'
  | 'Sensing'
  | 'Passives'
  | 'Connections'
  | 'Misc & Thermal'
  | 'Fabrication & Consumables';

export interface BomItem {
  id: string;
  module: BomModule;
  submodule?: string;
  description: string;
  partNumber: string;
  specs: string;
  qty: number;
  unitPrice: number | null; // LKR; null = pending pricing in sheet
  status: BomStatus;
  vendor: string;
  remarks?: string;
}

export const BOM_ITEMS: BomItem[] = [
  // System Control
  {
    id: 'ctrl-1',
    module: 'System Control',
    description: 'Microcontroller',
    partNumber: 'Espressif ESP32-S3-DevKitC-1 (N16R8)',
    specs: 'Dual-core 240 MHz, 16 MB QIO Flash, 8 MB Octal PSRAM, 3.3 V logic',
    qty: 1,
    unitPrice: 2000,
    status: 'Procured',
    vendor: 'Asia Electronics',
  },

  // Power
  {
    id: 'pwr-1',
    module: 'Power',
    description: '12 V Gate / Aux Supply',
    partNumber: 'MT3608 DC-DC Boost Module',
    specs: 'Steps 3.7 V Li-ion to stiff +12.0 V rail (1.2 MHz, 90%+ eff.)',
    qty: 1,
    unitPrice: 110,
    status: 'Procured',
    vendor: 'Digital Electronics',
  },
  {
    id: 'pwr-2',
    module: 'Power',
    description: 'Battery Management & Charger',
    partNumber: 'TP4056 + DW01A Module',
    specs: '1S (3.7 V) USB-C charging with OVP / OCP / SCP protection',
    qty: 1,
    unitPrice: 50,
    status: 'Procured',
    vendor: 'Digital Electronics',
  },
  {
    id: 'pwr-3',
    module: 'Power',
    description: 'Li-ion Battery Cell',
    partNumber: '18650 Button Top 3.7 V',
    specs: '3.7 V, 3500 mAh rechargeable Li-ion cell',
    qty: 1,
    unitPrice: 1065,
    status: 'Procured',
    vendor: 'Duino',
  },

  // FES Driver
  {
    id: 'fes-1',
    module: 'FES Driver',
    submodule: 'DC-DC Booster',
    description: '45 V–160 V HV Boost Supply',
    partNumber: 'High-Voltage Nixie Boost Module',
    specs: '12 V DC → 45–160 V DC dynamic compliance; trimmer replaced by MCP41100',
    qty: 1,
    unitPrice: 981.35,
    status: 'Procured',
    vendor: 'AliExpress',
  },
  {
    id: 'fes-2',
    module: 'FES Driver',
    submodule: 'DC-DC Booster',
    description: 'SPI Digital Potentiometer',
    partNumber: 'Microchip MCP41100-E/P (I/SN)',
    specs: '100 kΩ end-to-end, 256 steps (trims HV feedback loop over SPI2)',
    qty: 1,
    unitPrice: 1165.46,
    status: 'Procured',
    vendor: 'AliExpress',
    remarks: 'Available MCP41100-I/SN',
  },
  {
    id: 'fes-3',
    module: 'FES Driver',
    submodule: 'Current Regulation',
    description: 'Current Setpoint DAC',
    partNumber: 'Microchip MCP4921-E/P',
    specs: '12-bit SPI DAC (0–0.60 V sets 0–60 mA target)',
    qty: 1,
    unitPrice: 1250,
    status: 'Procured',
    vendor: 'Asia Electronics',
  },
  {
    id: 'fes-4',
    module: 'FES Driver',
    submodule: 'Current Regulation',
    description: 'Current Sink Op-Amp',
    partNumber: 'Texas Instruments LM358N',
    specs: 'Dual single-supply op-amp (+12 V rail; common mode includes GND)',
    qty: 1,
    unitPrice: 130,
    status: 'Procured',
    vendor: 'TronicLK',
  },
  {
    id: 'fes-5',
    module: 'FES Driver',
    submodule: 'Current Regulation',
    description: 'Current Sense Amplifier (Bench)',
    partNumber: 'INA181A2 Breakout Module',
    specs: 'Gain A2 = 50 V/V (reserved for 0.5 Ω low-side shunt bench test)',
    qty: 1,
    unitPrice: 981.07,
    status: 'Procured',
    vendor: 'AliExpress',
  },
  {
    id: 'fes-6',
    module: 'FES Driver',
    submodule: 'Current Regulation',
    description: 'Active Current Sink FET',
    partNumber: 'Vishay / Infineon IRF640N',
    specs: '200 V, 18 A, R_DS(on) = 0.15 Ω (absorbs HV compliance drop)',
    qty: 1,
    unitPrice: 60,
    status: 'Procured',
    vendor: 'Micro Electronics',
  },
  {
    id: 'fes-7',
    module: 'FES Driver',
    submodule: 'H-Bridge',
    description: 'High-Speed Gate Optocouplers',
    partNumber: 'Broadcom 6N137',
    specs: '10 MBd logic optoisolators (5000 Vrms galvanic barrier)',
    qty: 4,
    unitPrice: 60,
    status: 'Procured',
    vendor: 'TronicLK',
  },
  {
    id: 'fes-8',
    module: 'FES Driver',
    submodule: 'H-Bridge',
    description: 'H-Bridge Low-Side Switches',
    partNumber: 'Vishay / Infineon IRF640N',
    specs: '200 V, 18 A N-Channel MOSFETs (TO-220)',
    qty: 2,
    unitPrice: 60,
    status: 'Procured',
    vendor: 'Micro Electronics',
  },
  {
    id: 'fes-9',
    module: 'FES Driver',
    submodule: 'H-Bridge',
    description: 'H-Bridge High-Side Switches',
    partNumber: 'Vishay / Infineon IRF9640',
    specs: '-200 V, -11 A P-Channel MOSFETs (TO-220)',
    qty: 2,
    unitPrice: 90,
    status: 'Procured',
    vendor: 'Asia Electronics',
  },
  {
    id: 'fes-10',
    module: 'FES Driver',
    submodule: 'H-Bridge',
    description: 'Gate Overvoltage Zeners',
    partNumber: 'Vishay 1N4742A',
    specs: '12 V, 1 W Zener diodes (clamp H-bridge V_GS)',
    qty: 4,
    unitPrice: 10,
    status: 'Procured',
    vendor: 'TronicLK',
  },

  // Safety
  {
    id: 'saf-1',
    module: 'Safety',
    submodule: 'Impedance Check',
    description: 'Diagnostic Disconnect Relay',
    partNumber: 'Panasonic AQV254',
    specs: '1-Form-A solid-state PhotoMOS (400 V blocking, 150 mA, DIP-6)',
    qty: 1,
    unitPrice: 981.07,
    status: 'Procured',
    vendor: 'AliExpress',
  },
  {
    id: 'saf-2',
    module: 'Safety',
    submodule: 'Impedance Check',
    description: 'Output Transient Suppressor',
    partNumber: 'Littelfuse P6KE200CA',
    specs: 'Bidirectional TVS (V_RWM = 171 V, V_BR = 190–210 V, 600 W)',
    qty: 1,
    unitPrice: 10,
    status: 'Procured',
    vendor: 'Asia Electronics',
  },
  {
    id: 'saf-3',
    module: 'Safety',
    submodule: 'Impedance Check',
    description: 'Rail Clamping Diodes',
    partNumber: 'Vishay BAT43',
    specs: '30 V, 200 mA, V_F = 0.33 V fast Schottky clamps',
    qty: 2,
    unitPrice: null,
    status: 'Pending',
    vendor: 'Pending',
  },
  {
    id: 'saf-4',
    module: 'Safety',
    submodule: 'Crowbar Circuit',
    description: 'Hardware Crowbar Thyristor',
    partNumber: 'WeEn / NXP BT151-500R',
    specs: '500 V, 7.5 A sensitive-gate SCR crowbar clamp',
    qty: 1,
    unitPrice: 100,
    status: 'Procured',
    vendor: 'TronicLK',
  },
  {
    id: 'saf-5',
    module: 'Safety',
    submodule: 'Crowbar Circuit',
    description: 'Crowbar High-Speed Comparator',
    partNumber: 'Texas Instruments LM311N / LM311P',
    specs: '~200 ns open-collector comparator driving SCR gate',
    qty: 4,
    unitPrice: 60,
    status: 'Procured',
    vendor: 'TronicLK',
    remarks: 'Available LM311P',
  },
  {
    id: 'saf-6',
    module: 'Safety',
    submodule: 'Crowbar Circuit',
    description: 'Precision Shunt Reference',
    partNumber: 'Microchip LM385Z-2.5',
    specs: 'Micropower 2.50 V reference for 164.84 V trip & DAC VREF',
    qty: 1,
    unitPrice: null,
    status: 'Pending',
    vendor: 'Pending',
  },

  // Sensing
  {
    id: 'sen-1',
    module: 'Sensing',
    submodule: 'IMU',
    description: '6-DOF Accel & Gyro Modules',
    partNumber: 'STMicroelectronics LSM6DS3',
    specs: 'Dual 6-DOF IMUs (0x6A shank & 0x6B foot dorsum over 400 kHz I2C)',
    qty: 2,
    unitPrice: 398.09,
    status: 'Procured',
    vendor: 'AliExpress',
  },
  {
    id: 'sen-2',
    module: 'Sensing',
    submodule: 'FSR',
    description: 'Insole Pressure Sensors',
    partNumber: 'Interlink Electronics FSR 402',
    specs: '4-zone plantar pressure (Heel, 5th Met, 1st Met, Hallux)',
    qty: 4,
    unitPrice: 1090,
    status: 'Procured',
    vendor: 'Duino',
  },

  // Passives
  {
    id: 'pas-1',
    module: 'Passives',
    description: 'Current Shunt Resistor',
    partNumber: 'Vishay / Metal Film 10.0 Ω',
    specs: '10.0 Ω, 1% tolerance, 1–2 W (SENSE_NODE shunt)',
    qty: 1,
    unitPrice: 0,
    status: 'Procured',
    vendor: 'Team Inventory',
  },
  {
    id: 'pas-2',
    module: 'Passives',
    description: 'Flameproof Probe Resistor',
    partNumber: 'Vishay PR03000201002JAC00',
    specs: '10 kΩ, 5%, 3 W continuous (50 kHz diagnostic excitation limiter)',
    qty: 1,
    unitPrice: null,
    status: 'Pending',
    vendor: 'Pending',
  },
  {
    id: 'pas-3',
    module: 'Passives',
    description: 'High-Voltage Divider Resistor',
    partNumber: 'Vishay Dale RN65D1004FB14',
    specs: '1.0 MΩ, 1%, 0.75 W, 500 V rated (crowbar top divider)',
    qty: 1,
    unitPrice: 10,
    status: 'Procured',
    vendor: 'Duino',
  },
  {
    id: 'pas-4',
    module: 'Passives',
    description: 'Crowbar Bottom Divider Resistor',
    partNumber: 'Vishay / Metal Film 15.4 kΩ',
    specs: '15.4 kΩ, 1%, 0.25 W (sets 164.84 V hardware trip)',
    qty: 1,
    unitPrice: null,
    status: 'Pending',
    vendor: 'Pending',
  },
  {
    id: 'pas-5',
    module: 'Passives',
    description: 'Gate / SCR Trigger Resistor',
    partNumber: 'Generic 100 Ω',
    specs: '100 Ω, 5%, 0.25 W carbon film',
    qty: 1,
    unitPrice: 10,
    status: 'Procured',
    vendor: 'Duino',
  },
  {
    id: 'pas-6',
    module: 'Passives',
    description: 'Optocoupler Input Resistors',
    partNumber: 'Generic 330 Ω',
    specs: '330 Ω, 5%, 0.25 W (~5.8 mA LED drive to 6N137)',
    qty: 4,
    unitPrice: 50,
    status: 'Procured',
    vendor: 'TronicLK',
  },
  {
    id: 'pas-7',
    module: 'Passives',
    description: 'PhotoMOS LED Drive Resistor',
    partNumber: 'Generic 430 Ω',
    specs: '430 Ω, 5%, 0.25 W (~4.9 mA LED drive to AQV254)',
    qty: 1,
    unitPrice: null,
    status: 'Pending',
    vendor: 'Pending',
  },
  {
    id: 'pas-8',
    module: 'Passives',
    description: 'Pull-Down & Level-Shift Resistors',
    partNumber: 'Generic 10 kΩ / 100 kΩ',
    specs: '5%, 0.25 W MOSFET gate pull-downs & FSR dividers',
    qty: 5,
    unitPrice: 50,
    status: 'Procured',
    vendor: 'TronicLK',
  },
  {
    id: 'pas-9',
    module: 'Passives',
    description: 'Patient DC-Blocking Film Caps',
    partNumber: 'WIMA MKS4F042204D00KSSD',
    specs: '2.2 µF, 250 V DC non-polarized metallized polyester film',
    qty: 2,
    unitPrice: null,
    status: 'Pending',
    vendor: 'Pending',
  },
  {
    id: 'pas-10',
    module: 'Passives',
    description: 'HV Reservoir Capacitor',
    partNumber: 'Nichicon UVZ2E100MPD',
    specs: '10 µF, 250 V DC, 105 °C low-ESR radial electrolytic',
    qty: 1,
    unitPrice: 20,
    status: 'Procured',
    vendor: 'TronicLK',
  },
  {
    id: 'pas-11',
    module: 'Passives',
    description: 'Op-Amp Compensation Capacitor',
    partNumber: 'Generic 470 pF C0G/NP0',
    specs: '470 pF, 50 V ceramic disc (LM358N loop stabilization)',
    qty: 1,
    unitPrice: null,
    status: 'Pending',
    vendor: 'Pending',
  },
  {
    id: 'pas-12',
    module: 'Passives',
    description: 'Decoupling & Anti-Chatter Caps',
    partNumber: 'Generic 0.1 µF (100 nF) X7R',
    specs: '50 V monolithic ceramic (IC decoupling & 159 Hz FSR filter)',
    qty: 12,
    unitPrice: 2,
    status: 'Procured',
    vendor: 'TronicLK',
  },

  // Connections
  {
    id: 'con-1',
    module: 'Connections',
    description: '5-Pin Connector Harnesses',
    partNumber: 'JST XH 2.54 mm (5-Pin)',
    specs: '4-zone plantar FSR insole quick-disconnect harness',
    qty: 3,
    unitPrice: 60,
    status: 'Procured',
    vendor: 'Duino',
  },
  {
    id: 'con-2',
    module: 'Connections',
    description: '7-Pin Connector Harnesses',
    partNumber: 'JST XH 2.54 mm (7-Pin)',
    specs: 'Control-to-HV driver & wearable interconnect harnesses',
    qty: 3,
    unitPrice: 75,
    status: 'Procured',
    vendor: 'Duino',
  },

  // Misc & Thermal
  {
    id: 'msc-1',
    module: 'Misc & Thermal',
    submodule: 'Thermal',
    description: 'Clip-on Aluminum Heatsinks',
    partNumber: 'Aavid Thermalloy / TO-220',
    specs: 'Thermal dissipation for Q_sink, Q1, Q2, Q3, Q4 MOSFETs',
    qty: 5,
    unitPrice: 20,
    status: 'Procured',
    vendor: 'TronicLK',
  },
  {
    id: 'msc-2',
    module: 'Misc & Thermal',
    submodule: 'Thermal',
    description: 'Sil-Pad Insulators & Bushings',
    partNumber: 'Bergquist / Generic TO-220',
    specs: 'Dielectric tab isolation for 200 V TO-220 packages',
    qty: 1,
    unitPrice: 40,
    status: 'Procured',
    vendor: 'TronicLK',
  },
  {
    id: 'msc-3',
    module: 'Misc & Thermal',
    submodule: 'Thermal',
    description: 'Heatsink Mounting Hardware',
    partNumber: 'M3 Nuts, Bolts & Washers',
    specs: 'Mechanical mounting set for 5× TO-220 heatsinks',
    qty: 5,
    unitPrice: null,
    status: 'Procured',
    vendor: 'Duino',
    remarks: 'Included with local order',
  },
  {
    id: 'msc-4',
    module: 'Misc & Thermal',
    submodule: 'IC Sockets',
    description: 'Machined IC Socket (DIP-4)',
    partNumber: 'Generic DIP-4 Socket',
    specs: 'Through-hole prototyping socket',
    qty: 1,
    unitPrice: null,
    status: 'Pending',
    vendor: 'Pending',
  },
  {
    id: 'msc-5',
    module: 'Misc & Thermal',
    submodule: 'IC Sockets',
    description: 'Machined IC Sockets (DIP-8)',
    partNumber: 'Generic DIP-8 Socket',
    specs: 'Sockets for 6N137 ×4, LM358N, LM311N, MCP41100, MCP4921',
    qty: 8,
    unitPrice: 15,
    status: 'Procured',
    vendor: 'Duino',
  },
  {
    id: 'msc-6',
    module: 'Misc & Thermal',
    submodule: 'IC Sockets',
    description: 'Machined IC Socket (DIP-6)',
    partNumber: 'Generic DIP-6 Socket',
    specs: 'Socket for Panasonic AQV254 PhotoMOS relay',
    qty: 1,
    unitPrice: null,
    status: 'Pending',
    vendor: 'Pending',
  },
  {
    id: 'msc-7',
    module: 'Misc & Thermal',
    submodule: 'Assembly Tools',
    description: 'Soldering Iron',
    partNumber: 'Lab Soldering Station',
    specs: 'Team-owned assembly equipment',
    qty: 1,
    unitPrice: 0,
    status: 'Procured',
    vendor: 'Team Inventory',
  },
  {
    id: 'msc-8',
    module: 'Misc & Thermal',
    submodule: 'Assembly Tools',
    description: 'Desoldering Pump',
    partNumber: 'Manual Solder Sucker',
    specs: 'Prototype rework & pin extraction',
    qty: 1,
    unitPrice: 150,
    status: 'Procured',
    vendor: 'Digital Electronics',
  },
  {
    id: 'msc-9',
    module: 'Misc & Thermal',
    submodule: 'Assembly Tools',
    description: 'Digital Multimeter',
    partNumber: 'Bench DMM',
    specs: 'Rail, shunt & impedance validation (team-owned)',
    qty: 1,
    unitPrice: 0,
    status: 'Procured',
    vendor: 'Team Inventory',
  },

  // Projected Fabrication, Wearable & Contingency (Not Yet Incurred)
  {
    id: 'prj-1',
    module: 'Fabrication & Consumables',
    submodule: 'Projected',
    description: 'Custom PCB Fabrication',
    partNumber: 'Multi-Layer StrideX Mainboard PCB',
    specs: 'HV clearance creepage layout for FES analog driver, safety & ESP32-S3',
    qty: 1,
    unitPrice: 10000,
    status: 'Projected',
    vendor: 'Projected',
    remarks: 'Projected (not yet incurred)',
  },
  {
    id: 'prj-2',
    module: 'Fabrication & Consumables',
    submodule: 'Projected',
    description: 'Instrumented Insole & Orthosis Cuff',
    partNumber: 'Ergonomic Neoprene Cuff + 4-Zone Insole',
    specs: 'Wearable calf cuff enclosure, lace-clip foot pod & embedded FSR insole',
    qty: 1,
    unitPrice: 4000,
    status: 'Projected',
    vendor: 'Projected',
    remarks: 'Projected (not yet incurred)',
  },
  {
    id: 'prj-3',
    module: 'Fabrication & Consumables',
    submodule: 'Projected',
    description: 'Clinical Stimulation Electrodes',
    partNumber: 'TENS Hydrogel Snap Electrode Pads',
    specs: 'Biocompatible low-impedance surface pads for common peroneal nerve',
    qty: 1,
    unitPrice: 2000,
    status: 'Projected',
    vendor: 'Projected',
    remarks: 'Projected (not yet incurred)',
  },
  {
    id: 'prj-4',
    module: 'Fabrication & Consumables',
    submodule: 'Projected',
    description: 'Contingency & Pending Passives Buffer',
    partNumber: 'Reserve Allocation',
    specs: 'Covers remaining precision passives (WIMA film caps, LM385Z-2.5, PR03), spares & shipping',
    qty: 1,
    unitPrice: 5000,
    status: 'Projected',
    vendor: 'Projected',
    remarks: 'Projected (not yet incurred)',
  },
];

export const MODULE_ORDER: BomModule[] = [
  'Fabrication & Consumables',
  'Sensing',
  'FES Driver',
  'System Control',
  'Safety',
  'Power',
  'Passives',
  'Misc & Thermal',
  'Connections',
];

export function computeBudgetSummary() {
  let procuredTotal = 0;
  let projectedTotal = 0;
  let procuredCount = 0;
  let pendingCount = 0;
  let projectedCount = 0;

  const byModule: Record<
    BomModule,
    { procured: number; projected: number; total: number; items: number; pending: number }
  > = {} as Record<
    BomModule,
    { procured: number; projected: number; total: number; items: number; pending: number }
  >;

  for (const mod of MODULE_ORDER) {
    byModule[mod] = { procured: 0, projected: 0, total: 0, items: 0, pending: 0 };
  }

  for (const item of BOM_ITEMS) {
    const bucket = byModule[item.module];
    bucket.items += 1;
    const lineTotal = item.unitPrice !== null ? item.qty * item.unitPrice : 0;

    if (item.status === 'Procured') {
      procuredCount += 1;
      procuredTotal += lineTotal;
      bucket.procured += lineTotal;
    } else if (item.status === 'Projected') {
      projectedCount += 1;
      projectedTotal += lineTotal;
      bucket.projected += lineTotal;
    } else {
      pendingCount += 1;
      bucket.pending += 1;
    }
    bucket.total += lineTotal;
  }

  return {
    procuredTotal: Number(procuredTotal.toFixed(2)),
    projectedTotal: Number(projectedTotal.toFixed(2)),
    grandTotal: Number((procuredTotal + projectedTotal).toFixed(2)),
    procuredCount,
    pendingCount,
    projectedCount,
    byModule,
  };
}
