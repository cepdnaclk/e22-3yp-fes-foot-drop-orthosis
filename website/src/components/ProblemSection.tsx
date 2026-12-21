import React from 'react';

const COLUMNS = [
  {
    index: '01',
    title: 'Untreated Foot Drop',
    body: 'Impaired dorsiflexion causes toe drag during swing, leading to tripping hazards and exhausting hip-hiking compensations.',
    accent: 'var(--alert)',
  },
  {
    index: '02',
    title: 'Passive Plastic AFOs',
    body: 'Rigid braces mechanically lock the ankle at 90°, preventing toe drag but accelerating muscle atrophy with zero neural recovery.',
    accent: 'var(--ink-muted)',
  },
  {
    index: '03',
    title: 'StrideX Closed-Loop FES',
    body: 'Synchronizes peroneal nerve stimulation to each stride, lifting the foot naturally while actively rebuilding tibialis anterior strength.',
    accent: 'var(--accent)',
  },
];

export const ProblemSection: React.FC = () => {
  return (
    <section
      className="py-16 sm:py-24 px-4 sm:px-6"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderTop: '1px solid var(--border-hairline)',
        borderBottom: '1px solid var(--border-hairline)',
      }}
    >
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-10 sm:mb-14">
          <p className="eyebrow mb-3">01 · Clinical Context</p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.025em]">
            Active stimulation, not passive immobilization.
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-7 md:gap-10">
          {COLUMNS.map((col) => (
            <div
              key={col.index}
              className="pt-5 sm:pt-6"
              style={{ borderTop: `2px solid ${col.accent}` }}
            >
              <div className="font-mono-tech text-xs mb-2.5" style={{ color: col.accent }}>
                {col.index}
              </div>
              <h3 className="font-display text-lg sm:text-xl font-semibold tracking-tight mb-2.5">
                {col.title}
              </h3>
              <p className="text-sm sm:text-[15px] leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
                {col.body}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
