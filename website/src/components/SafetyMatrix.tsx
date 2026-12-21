import React from 'react';

const SAFETY_GUARANTEES = [
  {
    figure: '164.8 V',
    title: 'Hardware SCR Crowbar',
    detail:
      'LM311 comparator and BT151-500R thyristor clamp the HV rail in ~200 ns independently of software.',
  },
  {
    figure: '5,000 Vrms',
    title: 'Galvanic Gate Isolation',
    detail:
      'Four Broadcom 6N137 high-speed optocouplers isolate the MCU completely from the 160 V H-bridge.',
  },
  {
    figure: '50 kHz',
    title: 'Pre-Pulse Contact Check',
    detail:
      'Panasonic AQV254 solid-state relay verifies 200 Ω–5 kΩ electrode impedance before every burst.',
  },
  {
    figure: '0.0 µC',
    title: 'Zero Net DC Charge',
    detail:
      'Symmetric biphasic pulses paired with dual WIMA 2.2 µF / 250 V film capacitors block DC skin injury.',
  },
  {
    figure: '45.0 V',
    title: 'Safe-Boot HV Trim',
    detail:
      'Firmware trims MCP41100 from its 102 V power-on reset to 45 V before enabling the boost supply.',
  },
  {
    figure: 'ISR',
    title: 'Hardware E-Stop Cutoff',
    detail:
      'A physical emergency switch disables all four H-bridge gates directly inside an Internal-SRAM ISR.',
  },
];

export const SafetyMatrix: React.FC = () => {
  return (
    <section
      id="safety"
      className="py-16 sm:py-28 px-4 sm:px-6"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderTop: '1px solid var(--border-hairline)',
        borderBottom: '1px solid var(--border-hairline)',
      }}
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-10 sm:mb-14">
          <p className="eyebrow mb-3">05 · Safety Architecture</p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.025em]">
            Six independent layers between high voltage and skin.
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-10 gap-y-8 sm:gap-y-12">
          {SAFETY_GUARANTEES.map((item) => (
            <div
              key={item.title}
              className="pt-5 sm:pt-6"
              style={{ borderTop: '1px solid var(--border-hairline)' }}
            >
              <div
                className="font-mono-tech text-xl sm:text-2xl font-medium tracking-tight mb-2.5"
                style={{ color: 'var(--accent)' }}
              >
                {item.figure}
              </div>
              <h3 className="font-display text-base sm:text-lg font-semibold tracking-tight mb-1.5 sm:mb-2">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {item.detail}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
