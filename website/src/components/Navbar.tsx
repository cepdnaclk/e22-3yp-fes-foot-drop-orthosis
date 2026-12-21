import React, { useEffect, useState } from 'react';
import { ArrowUpRight, Menu, X } from 'lucide-react';
import { PROJECT_LINKS } from '../data/team';

const NAV_LINKS = [
  { id: 'gait-lab', label: 'Gait Lab' },
  { id: 'architecture', label: 'Architecture' },
  { id: 'waveform-lab', label: 'Stimulator' },
  { id: 'safety', label: 'Safety' },
  { id: 'budget', label: 'Budget' },
  { id: 'team', label: 'Team' },
];

export const Navbar: React.FC = () => {
  const [activeId, setActiveId] = useState('');
  const [scrolled, setScrolled] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActiveId(entry.target.id);
        }
      },
      { rootMargin: '-30% 0px -60% 0px' },
    );

    NAV_LINKS.forEach(({ id }) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });

    return () => {
      window.removeEventListener('scroll', onScroll);
      observer.disconnect();
    };
  }, []);

  return (
    <header
      className="sticky top-0 z-50 transition-colors duration-200"
      style={{
        backgroundColor: scrolled || mobileOpen ? 'rgba(247, 246, 242, 0.96)' : 'var(--bg-page)',
        backdropFilter: scrolled || mobileOpen ? 'blur(12px)' : undefined,
        borderBottom: scrolled || mobileOpen ? '1px solid var(--border-hairline)' : '1px solid transparent',
      }}
    >
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-15 sm:h-16 flex items-center justify-between">
        {/* Wordmark */}
        <a href="#top" className="flex items-center gap-2.5 py-1">
          <span
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--ink-primary)' }}
          >
            <svg viewBox="0 0 28 28" className="w-4 h-4" fill="none">
              <path
                d="M3 15h5l3-8 4 14 3-6h7"
                stroke="#f7f6f2"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          </span>
          <span className="font-display font-bold text-lg tracking-tight">StrideX</span>
        </a>

        {/* Desktop Links */}
        <nav className="hidden md:flex items-center gap-7" aria-label="Main Navigation">
          {NAV_LINKS.map((link) => {
            const active = activeId === link.id;
            return (
              <a
                key={link.id}
                href={`#${link.id}`}
                className="text-sm font-medium transition-colors"
                style={{
                  color: active ? 'var(--ink-primary)' : 'var(--ink-muted)',
                }}
              >
                {link.label}
              </a>
            );
          })}
        </nav>

        {/* Action */}
        <div className="flex items-center gap-2">
          <a
            href={PROJECT_LINKS.repo}
            target="_blank"
            rel="noreferrer"
            className="hidden sm:inline-flex items-center gap-1 text-sm font-medium px-3.5 py-1.5 rounded-full transition-colors"
            style={{
              border: '1px solid var(--border-strong)',
              color: 'var(--ink-primary)',
            }}
          >
            GitHub
            <ArrowUpRight className="w-3.5 h-3.5 opacity-70" />
          </a>

          <button
            type="button"
            onClick={() => setMobileOpen((o) => !o)}
            className="md:hidden w-11 h-11 inline-flex items-center justify-center rounded-xl cursor-pointer"
            style={{ color: 'var(--ink-primary)' }}
            aria-label="Toggle Menu"
            aria-expanded={mobileOpen}
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div
          className="md:hidden px-4 pb-5 pt-2"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderBottom: '1px solid var(--border-hairline)',
          }}
        >
          <div className="grid grid-cols-2 gap-2">
            {NAV_LINKS.map((link) => {
              const active = activeId === link.id;
              return (
                <a
                  key={link.id}
                  href={`#${link.id}`}
                  onClick={() => setMobileOpen(false)}
                  className="min-h-[44px] px-3.5 rounded-xl flex items-center text-sm font-medium"
                  style={{
                    backgroundColor: active ? 'var(--accent-tint)' : 'var(--bg-page)',
                    color: active ? 'var(--accent)' : 'var(--ink-primary)',
                  }}
                >
                  {link.label}
                </a>
              );
            })}
          </div>
          <a
            href={PROJECT_LINKS.repo}
            target="_blank"
            rel="noreferrer"
            onClick={() => setMobileOpen(false)}
            className="mt-3 w-full min-h-[44px] rounded-xl text-sm font-medium inline-flex items-center justify-center gap-1.5"
            style={{
              backgroundColor: 'var(--ink-primary)',
              color: '#f7f6f2',
            }}
          >
            View Repository on GitHub
            <ArrowUpRight className="w-4 h-4" />
          </a>
        </div>
      )}
    </header>
  );
};
