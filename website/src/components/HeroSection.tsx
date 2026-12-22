import React from 'react';
import { motion } from 'framer-motion';
import { ArrowDownRight, ArrowUpRight } from 'lucide-react';
import { PROJECT_LINKS } from '../data/team';
import { HeroSignalDiagram } from './HeroSignalDiagram';

const KEY_FIGURES = [
  { value: '200 Hz', label: 'Dual-IMU & FSR Sensing' },
  { value: '≤ 15 ms', label: 'Toe-Off Response' },
  { value: '0–60 mA', label: 'Biphasic Constant Current' },
  { value: '45–160 V', label: 'Adaptive Compliance' },
];

export const HeroSection: React.FC = () => {
  return (
    <section id="top" className="pt-10 pb-14 sm:pt-20 sm:pb-24 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
          {/* Left Editorial Copy */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6"
          >
            <p className="eyebrow mb-4 sm:mb-5">
              University of Peradeniya · Computer Engineering · Team 16
            </p>

            <h1 className="font-display text-[2.3rem] sm:text-5xl lg:text-[3.65rem] font-bold tracking-[-0.035em] leading-[1.06]">
              Restoring natural gait, one step at a time.
            </h1>

            <p
              className="mt-5 sm:mt-6 text-base sm:text-lg leading-relaxed max-w-xl"
              style={{ color: 'var(--ink-secondary)' }}
            >
              StrideX is a portable, closed-loop Functional Electrical Stimulation orthosis for foot-drop
              rehabilitation. It senses toe-off in real time and delivers safe, charge-balanced pulses to lift the foot
              naturally through swing.
            </p>

            <div className="mt-7 sm:mt-8 flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-3 sm:gap-3.5">
              <a
                href="#gait-lab"
                className="w-full sm:w-auto min-h-[46px] px-6 py-3 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 transition-opacity hover:opacity-90"
                style={{
                  backgroundColor: 'var(--ink-primary)',
                  color: '#f7f6f2',
                }}
              >
                Explore 3D Gait Model
                <ArrowDownRight className="w-4 h-4" />
              </a>
              <a
                href="#waveform-lab"
                className="w-full sm:w-auto min-h-[46px] px-5 py-3 rounded-full text-sm font-medium inline-flex items-center justify-center gap-2 transition-colors"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  border: '1px solid var(--border-strong)',
                  color: 'var(--ink-primary)',
                }}
              >
                Test Stimulator
              </a>
              <a
                href={PROJECT_LINKS.repo}
                target="_blank"
                rel="noreferrer"
                className="min-h-[44px] px-2 py-2 text-sm font-medium inline-flex items-center justify-center sm:justify-start gap-1 transition-colors"
                style={{ color: 'var(--ink-secondary)' }}
              >
                Repository
                <ArrowUpRight className="w-4 h-4" />
              </a>
            </div>
          </motion.div>

          {/* Right Frameless Animated Closed-Loop Schematic */}
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.08 }}
            className="lg:col-span-6"
          >
            <HeroSignalDiagram />
          </motion.div>
        </div>

        {/* Minimalist 4-Figure Strip separated by clean hairlines */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.14 }}
          className="mt-12 sm:mt-16 pt-8 sm:pt-10 grid grid-cols-2 md:grid-cols-4 gap-y-6 gap-x-5 sm:gap-x-6"
          style={{ borderTop: '1px solid var(--border-hairline)' }}
        >
          {KEY_FIGURES.map((fig) => (
            <div key={fig.label}>
              <div
                className="font-display text-2xl sm:text-3xl font-bold tracking-tight"
                style={{ color: 'var(--ink-primary)' }}
              >
                {fig.value}
              </div>
              <div className="mt-1 text-xs sm:text-sm" style={{ color: 'var(--ink-muted)' }}>
                {fig.label}
              </div>
            </div>
          ))}
        </motion.div>
      </div>
    </section>
  );
};
