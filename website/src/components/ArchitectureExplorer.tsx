import React, { useState } from 'react';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { RTOS_TASKS } from '../data/specs';
import { GPIO_PINOUT } from '../data/pinout';

interface StageItem {
  id: string;
  step: string;
  title: string;
  subtitle: string;
  parts: string;
  summary: string;
}

const STAGES: StageItem[] = [
  {
    id: 'sensing',
    step: '01',
    title: 'Wearable Sensing',
    subtitle: '200 Hz Kinematics & Plantar Load',
    parts: '2× LSM6DS3 (I2C 400 kHz) · 4× FSR 402 (ADC1)',
    summary:
      'Dual 6-DOF IMUs on the shank and foot avoid indoor magnetometer distortion while stance-phase ZUPT resets yaw drift every stride. Four passive RC-filtered insole FSRs detect heel strike and toe-off reliably.',
  },
  {
    id: 'compute',
    step: '02',
    title: 'Dual-Core ESP32-S3',
    subtitle: 'Strict Real-Time / Comms Isolation',
    parts: 'ESP32-S3-DevKitC-1 N16R8 · ESP-IDF v6.1.1',
    summary:
      'Core 1 runs gait sensing, pulse timing, and hardware fault ISRs exclusively in Internal SRAM. Core 0 handles BLE 5.x (NimBLE) telemetry and UART diagnostics using 8 MB Octal PSRAM buffers.',
  },
  {
    id: 'driver',
    step: '03',
    title: 'Biphasic HV Driver',
    subtitle: '45–160 V Adaptive · 0–60 mA Regulated',
    parts: 'Nixie Boost + MCP41100 · MCP4921 + LM358N/IRF640N · 4× 6N137 H-Bridge',
    summary:
      'An 8-bit SPI digipot trims boost voltage to match real-time skin impedance, a 12-bit DAC regulates constant current across a 10 Ω shunt, and four 5,000 Vrms optocouplers drive the biphasic H-bridge.',
  },
  {
    id: 'safety',
    step: '04',
    title: 'Hardware Interlocks',
    subtitle: 'Autonomous Sub-Microsecond Protection',
    parts: 'LM311N + BT151-500R Crowbar · Panasonic AQV254 · WIMA 2.2 µF · E-Stop',
    summary:
      'An independent 164.8 V SCR crowbar, a pre-stimulation 50 kHz electrode detachment check, series DC-blocking film capacitors, and a physical E-stop protect the patient even if firmware stalls.',
  },
];

export const ArchitectureExplorer: React.FC = () => {
  const [selected, setSelected] = useState<StageItem>(STAGES[1]);
  const [showSpecs, setShowSpecs] = useState(false);

  return (
    <section
      id="architecture"
      className="py-16 sm:py-28 px-4 sm:px-6"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderTop: '1px solid var(--border-hairline)',
        borderBottom: '1px solid var(--border-hairline)',
      }}
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="eyebrow mb-3">03 · System Architecture</p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.025em]">
            Four decoupled stages, built for clinical determinism.
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Select any stage in the signal chain to inspect its finalized hardware and design choices.
          </p>
        </div>

        {/* Clean Minimal Architectural Flow Diagram */}
        <div
          className="rounded-2xl sm:rounded-3xl p-4 sm:p-8"
          style={{
            backgroundColor: 'var(--bg-page)',
            border: '1px solid var(--border-hairline)',
          }}
        >
          {/* Animated Connector Line (Desktop) */}
          <div className="hidden lg:block mb-3 px-12">
            <svg viewBox="0 0 900 20" className="w-full h-5" aria-hidden="true">
              <line
                x1="30"
                y1="10"
                x2="870"
                y2="10"
                stroke="#0e6b74"
                strokeWidth="1.5"
                className="trace-flow"
                opacity="0.55"
              />
              {[30, 310, 590, 870].map((cx) => (
                <circle key={cx} cx={cx} cy={10} r="4" fill="#0e6b74" />
              ))}
            </svg>
          </div>

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            {STAGES.map((stage) => {
              const active = selected.id === stage.id;
              return (
                <button
                  key={stage.id}
                  type="button"
                  onClick={() => setSelected(stage)}
                  className="text-left p-3.5 sm:p-5 rounded-xl sm:rounded-2xl transition-all cursor-pointer"
                  style={{
                    backgroundColor: active ? 'var(--bg-surface)' : 'transparent',
                    border: `1px solid ${active ? 'var(--accent)' : 'var(--border-hairline)'}`,
                    boxShadow: active ? '0 8px 24px -12px rgba(17,19,21,0.12)' : undefined,
                  }}
                >
                  <div
                    className="font-mono-tech text-[11px] sm:text-xs mb-1.5 sm:mb-2"
                    style={{ color: active ? 'var(--accent)' : 'var(--ink-muted)' }}
                  >
                    STAGE {stage.step}
                  </div>
                  <div className="font-display font-bold text-sm sm:text-lg tracking-tight leading-snug">
                    {stage.title}
                  </div>
                  <div className="text-[11px] sm:text-xs mt-1 leading-snug" style={{ color: 'var(--ink-muted)' }}>
                    {stage.subtitle}
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected Stage Detail Strip */}
          <div
            className="mt-5 sm:mt-6 pt-5 sm:pt-6 flex flex-col md:flex-row md:items-start justify-between gap-5 sm:gap-6"
            style={{ borderTop: '1px solid var(--border-hairline)' }}
          >
            <div className="max-w-2xl">
              <div className="font-mono-tech text-xs mb-2 leading-relaxed" style={{ color: 'var(--accent)' }}>
                {selected.parts}
              </div>
              <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {selected.summary}
              </p>
            </div>

            <div className="shrink-0 font-mono-tech text-xs space-y-1.5" style={{ color: 'var(--ink-muted)' }}>
              <div>Power: 18650 3.7 V (3500 mAh) → 12 V / 3.3 V</div>
              <div>Reference: LM385Z-2.5 (2.50 V, 80 µA bias)</div>
              <div>Telemetry: BLE 5.x (NimBLE) @ 50 Hz + UART0</div>
            </div>
          </div>
        </div>

        {/* Progressive Disclosure: Deep Technical Reference */}
        <div className="mt-6">
          <button
            type="button"
            onClick={() => setShowSpecs((s) => !s)}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium py-2 cursor-pointer transition-colors"
            style={{ color: 'var(--accent)' }}
          >
            {showSpecs ? 'Hide' : 'Inspect'} dual-core FreeRTOS schedule &amp; ESP32-S3 GPIO pinout
            {showSpecs ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
          </button>

          {showSpecs && (
            <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6">
              {/* Dual-Core RTOS Summary */}
              <div
                className="lg:col-span-5 rounded-2xl p-4 sm:p-5"
                style={{ backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-hairline)' }}
              >
                <h3 className="font-display font-semibold text-base mb-4">Dual-Core FreeRTOS Tasks</h3>
                <div className="space-y-3">
                  {RTOS_TASKS.map((t) => (
                    <div
                      key={t.name}
                      className="pb-3 flex items-start justify-between gap-3 text-xs"
                      style={{ borderBottom: '1px solid var(--border-hairline)' }}
                    >
                      <div className="min-w-0">
                        <div className="font-mono-tech font-medium truncate" style={{ color: 'var(--ink-primary)' }}>
                          {t.name}
                        </div>
                        <div className="mt-0.5" style={{ color: 'var(--ink-muted)' }}>
                          {t.cadence}
                        </div>
                      </div>
                      <span
                        className="font-mono-tech px-2 py-0.5 rounded-full shrink-0"
                        style={{
                          backgroundColor: t.core === 1 ? 'var(--accent-tint)' : 'var(--bg-subtle)',
                          color: t.core === 1 ? 'var(--accent)' : 'var(--ink-secondary)',
                        }}
                      >
                        Core {t.core} · P{t.priority}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* GPIO Pinout: Cards on Mobile, Table on Desktop */}
              <div
                className="lg:col-span-7 rounded-2xl p-4 sm:p-5"
                style={{ backgroundColor: 'var(--bg-page)', border: '1px solid var(--border-hairline)' }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1 mb-4">
                  <h3 className="font-display font-semibold text-base">ESP32-S3-DevKitC-1 N16R8 Pinout</h3>
                  <span className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                    ADC1 only · GPIO33–37 PSRAM reserved
                  </span>
                </div>

                {/* Mobile Pinout List */}
                <div className="md:hidden divide-y" style={{ borderColor: 'var(--border-hairline)' }}>
                  {GPIO_PINOUT.map((p) => (
                    <div key={p.macro} className="py-2.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-medium" style={{ color: 'var(--ink-primary)' }}>
                          {p.subsystem}
                        </span>
                        <span className="font-mono-tech font-medium shrink-0" style={{ color: 'var(--accent)' }}>
                          {p.gpio}
                        </span>
                      </div>
                      <p className="mt-1 leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                        {p.notes}
                      </p>
                    </div>
                  ))}
                </div>

                {/* Desktop Pinout Table */}
                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border-strong)', color: 'var(--ink-muted)' }}>
                        <th className="py-2 pr-3 font-mono-tech font-medium">GPIO</th>
                        <th className="py-2 pr-3 font-mono-tech font-medium">Subsystem</th>
                        <th className="py-2 font-mono-tech font-medium">Interface</th>
                      </tr>
                    </thead>
                    <tbody>
                      {GPIO_PINOUT.map((p) => (
                        <tr key={p.macro} style={{ borderBottom: '1px solid var(--border-hairline)' }}>
                          <td className="py-2 pr-3 font-mono-tech font-medium whitespace-nowrap" style={{ color: 'var(--accent)' }}>
                            {p.gpio}
                          </td>
                          <td className="py-2 pr-3 font-medium whitespace-nowrap">{p.subsystem}</td>
                          <td className="py-2" style={{ color: 'var(--ink-secondary)' }}>
                            {p.notes}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
