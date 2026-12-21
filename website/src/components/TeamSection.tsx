import React from 'react';
import { ArrowUpRight } from 'lucide-react';
import { PROJECT_LINKS, SUPERVISOR, TEAM_MEMBERS } from '../data/team';
import stridexLogo from '../assets/stridex-logo-dark.svg';

export const TeamSection: React.FC = () => {
  return (
    <>
      <section
        id="team"
        className="py-16 sm:py-28 px-4 sm:px-6"
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderTop: '1px solid var(--border-hairline)',
        }}
      >
        <div className="max-w-6xl mx-auto">
          <div className="max-w-2xl mb-10 sm:mb-14">
            <p className="eyebrow mb-3">07 · Team</p>
            <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.025em]">
              The people behind StrideX.
            </h2>
            <p className="mt-3 text-sm sm:text-base" style={{ color: 'var(--ink-secondary)' }}>
              Department of Computer Engineering, University of Peradeniya · CO3060 Computer Systems Design Project.
            </p>
          </div>

          {/* 4 Clean Member Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 mb-10 sm:mb-12">
            {TEAM_MEMBERS.map((member) => (
              <div
                key={member.eNumber}
                className="rounded-2xl p-5 sm:p-6 flex flex-col justify-between gap-5 sm:gap-6"
                style={{
                  backgroundColor: 'var(--bg-page)',
                  border: '1px solid var(--border-hairline)',
                }}
              >
                <div>
                  <div className="flex items-center justify-between mb-5 sm:mb-6">
                    <span
                      className="w-11 h-11 rounded-full flex items-center justify-center font-display text-sm font-bold"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        border: '1px solid var(--border-strong)',
                        color: 'var(--ink-primary)',
                      }}
                    >
                      {member.initials}
                    </span>
                    <span className="font-mono-tech text-xs" style={{ color: 'var(--ink-muted)' }}>
                      {member.eNumber}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-semibold tracking-tight">
                    {member.name}
                  </h3>
                  <p className="text-xs mt-1 font-mono-tech" style={{ color: 'var(--ink-muted)' }}>
                    {member.formalName}
                  </p>
                </div>

                <div
                  className="pt-3 flex items-center justify-between text-xs"
                  style={{ borderTop: '1px solid var(--border-hairline)' }}
                >
                  <a
                    href={`mailto:${member.email}`}
                    className="min-h-[38px] inline-flex items-center hover:underline pr-2"
                    style={{ color: 'var(--ink-secondary)' }}
                  >
                    Email
                  </a>
                  <a
                    href={member.cnUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="min-h-[38px] inline-flex items-center gap-1 font-medium hover:underline shrink-0"
                    style={{ color: 'var(--accent)' }}
                  >
                    CN Profile
                    <ArrowUpRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            ))}
          </div>

          {/* Quiet Supervisor Attribution */}
          <div
            className="pt-7 sm:pt-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
            style={{ borderTop: '1px solid var(--border-hairline)' }}
          >
            <div>
              <span className="eyebrow">Project Supervisor</span>
              <div className="font-display text-lg font-semibold mt-1">{SUPERVISOR.name}</div>
              <div className="text-xs sm:text-sm" style={{ color: 'var(--ink-secondary)' }}>
                {SUPERVISOR.department}, {SUPERVISOR.institution}
              </div>
            </div>
            <a
              href={`mailto:${SUPERVISOR.email}`}
              className="min-h-[38px] inline-flex items-center text-sm font-mono-tech hover:underline"
              style={{ color: 'var(--accent)' }}
            >
              {SUPERVISOR.email}
            </a>
          </div>
        </div>
      </section>

      {/* Clean Minimal Footer */}
      <footer
        className="py-10 sm:py-12 px-4 sm:px-6"
        style={{
          backgroundColor: 'var(--bg-page)',
          borderTop: '1px solid var(--border-hairline)',
        }}
      >
        <div className="max-w-6xl mx-auto space-y-6">
          <p className="text-xs leading-relaxed max-w-3xl" style={{ color: 'var(--ink-muted)' }}>
            <strong>Research Prototype Notice:</strong> StrideX is an academic prototype capable of delivering up to 160 V
            DC compliance and 60 mA constant-current pulses. All analog and safety stages undergo resistive dummy-load
            bench verification prior to supervised evaluation and are contraindicated for individuals with pacemakers or
            ICDs.
          </p>

          <div
            className="pt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs"
            style={{ borderTop: '1px solid var(--border-hairline)', color: 'var(--ink-muted)' }}
          >
            <div className="flex items-center gap-2.5">
              <img src={stridexLogo} alt="StrideX" className="h-4 w-auto block select-none" />
              <span>· Team 16 · Apache-2.0 License</span>
            </div>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
              <a href={PROJECT_LINKS.repo} target="_blank" rel="noreferrer" className="hover:underline">
                GitHub
              </a>
              <a href={PROJECT_LINKS.portal} target="_blank" rel="noreferrer" className="hover:underline">
                Projects Portal
              </a>
              <a href={PROJECT_LINKS.department} target="_blank" rel="noreferrer" className="hover:underline">
                Dept. of Computer Eng.
              </a>
              <a href={PROJECT_LINKS.university} target="_blank" rel="noreferrer" className="hover:underline">
                University of Peradeniya
              </a>
            </div>
          </div>
        </div>
      </footer>
    </>
  );
};
