import React, { useEffect, useMemo, useRef, useState } from 'react';

type FaultMode = 'none' | 'peel_off' | 'ov_crowbar' | 'estop';

const FAULT_BUTTONS: { id: FaultMode; label: string; note: string }[] = [
  {
    id: 'none',
    label: 'Nominal',
    note: 'Charge-balanced constant-current biphasic delivery (Q_anodic = Q_cathodic, zero net DC).',
  },
  {
    id: 'peel_off',
    label: 'Electrode Lift',
    note: '50 kHz pre-stimulation probe detects impedance > 5 kΩ via AQV254 relay and blocks HV output.',
  },
  {
    id: 'ov_crowbar',
    label: '165 V Surge',
    note: 'LM311 comparator trips the BT151-500R SCR crowbar at 164.84 V, clamping the rail in ~200 ns.',
  },
  {
    id: 'estop',
    label: 'E-Stop',
    note: 'Physical switch ISR drives all 4 optocoupled H-bridge gates inactive and shuts down the HV boost.',
  },
];

export const WaveformLab: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [currentMa, setCurrentMa] = useState(35);
  const [pulseWidthUs, setPulseWidthUs] = useState(250);
  const [skinOhms, setSkinOhms] = useState(1200);
  const [faultMode, setFaultMode] = useState<FaultMode>('none');

  const effectiveFault: FaultMode =
    faultMode !== 'none' ? faultMode : skinOhms > 5000 || skinOhms < 200 ? 'peel_off' : 'none';

  const derived = useMemo(() => {
    const vDacMv = currentMa * 10.0;
    const dacCode = Math.min(983, Math.round((vDacMv / 2500) * 4095));
    const rawReqV = (currentMa / 1000) * skinOhms + 12;
    const complianceV = Math.max(45, Math.min(160, rawReqV));
    const capped = rawReqV > 160;
    const deliveredMa =
      effectiveFault !== 'none'
        ? 0
        : capped
          ? Number((((160 - 12) / skinOhms) * 1000).toFixed(1))
          : currentMa;

    return {
      dacCode,
      complianceV: Number(complianceV.toFixed(1)),
      deliveredMa,
      capped,
    };
  }, [currentMa, skinOhms, effectiveFault]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const start = performance.now();

    const draw = (now: number) => {
      animId = requestAnimationFrame(draw);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.getBoundingClientRect();
      const w = Math.max(260, Math.floor(rect.width));
      const h = Math.max(200, Math.floor(rect.height));

      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
      }

      ctx.save();
      ctx.scale(dpr, dpr);

      // Matte medical instrument screen
      ctx.fillStyle = '#14181e';
      ctx.fillRect(0, 0, w, h);

      // Minimal hairline grid
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.06)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 8; i++) {
        const x = (w / 8) * i;
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      for (let j = 1; j < 6; j++) {
        const y = (h / 6) * j;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      const midY = h * 0.58;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, midY);
      ctx.lineTo(w, midY);
      ctx.stroke();
      ctx.setLineDash([]);

      // Top HV Rail Trace
      const hvZeroY = h * 0.27;
      const hvScale = (h * 0.19) / 180;
      const tripY = hvZeroY - 164.84 * hvScale;

      ctx.strokeStyle = 'rgba(200, 67, 50, 0.5)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(0, tripY);
      ctx.lineTo(w, tripY);
      ctx.stroke();
      ctx.setLineDash([]);

      const compact = w < 400;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
      ctx.font = compact ? '9px "DM Mono", monospace' : '10px "DM Mono", monospace';
      ctx.fillText('164.8 V CROWBAR', 10, Math.max(12, tripY - 5));

      const elapsed = (now - start) / 1000;

      ctx.beginPath();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = effectiveFault === 'ov_crowbar' ? '#e06454' : '#d6a85c';
      for (let x = 0; x < w; x += 2) {
        const nx = x / w;
        let hv = derived.complianceV;
        if (effectiveFault === 'estop' || effectiveFault === 'peel_off') hv = 45;
        else if (effectiveFault === 'ov_crowbar') {
          if (nx < 0.25) hv = derived.complianceV;
          else if (nx < 0.31) hv = derived.complianceV + ((nx - 0.25) / 0.06) * (166 - derived.complianceV);
          else hv = 1.5;
        }
        const y = hvZeroY - hv * hvScale;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Main Biphasic Current Trace
      const windowUs = 2100;
      const deadUs = 20;
      const startUs = 440;
      const ampScale = (h * 0.32) / 65;

      ctx.beginPath();
      ctx.lineWidth = 2.2;
      ctx.strokeStyle = effectiveFault === 'none' ? '#4ec5cf' : '#e06454';

      for (let x = 0; x < w; x++) {
        const tUs = (x / w) * windowUs;
        let val = 0;
        if (effectiveFault === 'none') {
          if (tUs >= startUs && tUs < startUs + pulseWidthUs) val = derived.deliveredMa;
          else if (
            tUs >= startUs + pulseWidthUs + deadUs &&
            tUs < startUs + 2 * pulseWidthUs + deadUs
          ) {
            val = -derived.deliveredMa;
          }
        } else if (effectiveFault === 'peel_off') {
          val = Math.sin(tUs * 0.3 + elapsed * 24) * 1.8;
        }
        const y = midY - val * ampScale;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      // Clean responsive legend (no em dashes, no clipping on mobile)
      ctx.fillStyle = effectiveFault === 'none' ? '#e5e7eb' : '#f29b8f';
      const label =
        effectiveFault === 'none'
          ? compact
            ? `±${derived.deliveredMa} mA · ${pulseWidthUs} µs · ${derived.complianceV} V`
            : `OUTPUT: ±${derived.deliveredMa} mA · PW: ${pulseWidthUs} µs · RAIL: ${derived.complianceV} V`
          : effectiveFault === 'peel_off'
            ? '50 kHz PROBE ACTIVE: HV BLOCKED'
            : effectiveFault === 'ov_crowbar'
              ? 'SCR CROWBAR LATCHED: 1.5 V CLAMP'
              : 'E-STOP ACTIVE: ALL GATES OFF';
      ctx.fillText(label, 10, h - 12);

      ctx.restore();
    };

    animId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animId);
  }, [derived, pulseWidthUs, effectiveFault]);

  const activeNote =
    FAULT_BUTTONS.find((f) => f.id === effectiveFault)?.note ?? FAULT_BUTTONS[0].note;

  return (
    <section id="waveform-lab" className="py-16 sm:py-28 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-10 sm:mb-12">
          <p className="eyebrow mb-3">04 · Biphasic Stimulator</p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.025em]">
            Constant-current precision across changing skin impedance.
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Adjust target current, pulse width, or skin resistance, or inject a hardware fault, to verify how StrideX
            regulates delivery.
          </p>
        </div>

        <div className="card-clean rounded-2xl sm:rounded-3xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left: Clean Medical Instrument Monitor */}
          <div className="lg:col-span-7 flex flex-col">
            <div className="h-[240px] sm:h-[340px] w-full">
              <canvas ref={canvasRef} className="w-full h-full block" />
            </div>
            <div
              className="px-4 sm:px-6 py-3.5 sm:py-4 text-xs sm:text-sm leading-relaxed flex-1 flex items-center"
              style={{
                backgroundColor: effectiveFault === 'none' ? 'var(--bg-subtle)' : 'var(--alert-tint)',
                color: effectiveFault === 'none' ? 'var(--ink-secondary)' : 'var(--alert)',
                borderTop: '1px solid var(--border-hairline)',
              }}
            >
              {activeNote}
            </div>
          </div>

          {/* Right: Quiet Tactile Controls (Top border on mobile, Left border on desktop) */}
          <div
            className="lg:col-span-5 p-5 sm:p-8 flex flex-col justify-between gap-6 border-t lg:border-t-0 lg:border-l"
            style={{ borderColor: 'var(--border-hairline)' }}
          >
            <div className="space-y-5">
              {/* Current */}
              <div>
                <div className="flex justify-between text-xs mb-2.5">
                  <span style={{ color: 'var(--ink-secondary)' }}>Target Current</span>
                  <span className="font-mono-tech font-medium">{currentMa} mA</span>
                </div>
                <input
                  type="range"
                  min={5}
                  max={60}
                  step={1}
                  value={currentMa}
                  onChange={(e) => {
                    setFaultMode('none');
                    setCurrentMa(Number(e.target.value));
                  }}
                  className="clinical-slider"
                />
              </div>

              {/* Pulse Width */}
              <div>
                <div className="flex justify-between text-xs mb-2.5">
                  <span style={{ color: 'var(--ink-secondary)' }}>Pulse Width</span>
                  <span className="font-mono-tech font-medium">{pulseWidthUs} µs</span>
                </div>
                <input
                  type="range"
                  min={50}
                  max={500}
                  step={10}
                  value={pulseWidthUs}
                  onChange={(e) => setPulseWidthUs(Number(e.target.value))}
                  className="clinical-slider"
                />
              </div>

              {/* Skin Impedance */}
              <div>
                <div className="flex justify-between text-xs mb-2.5">
                  <span style={{ color: 'var(--ink-secondary)' }}>Skin Impedance</span>
                  <span
                    className="font-mono-tech font-medium"
                    style={{
                      color:
                        skinOhms > 5000 || skinOhms < 200 ? 'var(--alert)' : 'var(--ink-primary)',
                    }}
                  >
                    {skinOhms.toLocaleString()} Ω
                  </span>
                </div>
                <input
                  type="range"
                  min={150}
                  max={5500}
                  step={50}
                  value={skinOhms}
                  onChange={(e) => {
                    setFaultMode('none');
                    setSkinOhms(Number(e.target.value));
                  }}
                  className="clinical-slider"
                />
              </div>
            </div>

            {/* Quiet 3-Metric Row */}
            <div
              className="grid grid-cols-3 gap-3 py-4 text-xs"
              style={{
                borderTop: '1px solid var(--border-hairline)',
                borderBottom: '1px solid var(--border-hairline)',
              }}
            >
              <div>
                <div style={{ color: 'var(--ink-muted)' }}>DAC Code</div>
                <div className="font-mono-tech font-medium text-sm mt-0.5">{derived.dacCode} / 983</div>
              </div>
              <div>
                <div style={{ color: 'var(--ink-muted)' }}>HV Rail</div>
                <div className="font-mono-tech font-medium text-sm mt-0.5">{derived.complianceV} V</div>
              </div>
              <div>
                <div style={{ color: 'var(--ink-muted)' }}>Net Charge</div>
                <div className="font-mono-tech font-medium text-sm mt-0.5" style={{ color: 'var(--accent)' }}>
                  0.0 µC
                </div>
              </div>
            </div>

            {/* Minimal Fault Test Switcher */}
            <div>
              <div className="text-xs mb-2.5" style={{ color: 'var(--ink-muted)' }}>
                Test Hardware Interlocks
              </div>
              <div className="grid grid-cols-2 gap-2">
                {FAULT_BUTTONS.map((btn) => {
                  const active = effectiveFault === btn.id;
                  const isFault = btn.id !== 'none';
                  return (
                    <button
                      key={btn.id}
                      type="button"
                      onClick={() => {
                        setFaultMode(btn.id);
                        if (btn.id === 'none' && (skinOhms > 5000 || skinOhms < 200)) {
                          setSkinOhms(1200);
                        }
                      }}
                      className="min-h-[42px] px-3 py-2 rounded-xl text-xs font-medium transition-colors cursor-pointer"
                      style={{
                        backgroundColor: active
                          ? isFault
                            ? 'var(--alert-tint)'
                            : 'var(--accent-tint)'
                          : 'var(--bg-subtle)',
                        color: active
                          ? isFault
                            ? 'var(--alert)'
                            : 'var(--accent)'
                          : 'var(--ink-secondary)',
                        border: `1px solid ${
                          active
                            ? isFault
                              ? 'var(--alert)'
                              : 'var(--accent)'
                            : 'transparent'
                        }`,
                      }}
                    >
                      {btn.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
