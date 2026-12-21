import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Search } from 'lucide-react';
import {
  BOM_ITEMS,
  MODULE_ORDER,
  computeBudgetSummary,
  type BomStatus,
} from '../data/bom';

function fmt(amount: number): string {
  return `LKR ${amount.toLocaleString('en-LK', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

const PROJECTED_BREAKDOWN = [
  { label: 'Custom PCB Fabrication', amount: 10000 },
  { label: 'Contingency & Pending Passives', amount: 5000 },
  { label: 'Instrumented Insole & Cuff', amount: 4000 },
  { label: 'TENS Hydrogel Electrodes', amount: 2000 },
];

export const BudgetSection: React.FC = () => {
  const summary = useMemo(() => computeBudgetSummary(), []);
  const [ledgerOpen, setLedgerOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<'All' | BomStatus>('All');
  const [query, setQuery] = useState('');

  const visibleRows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return BOM_ITEMS.filter((item) => {
      if (statusFilter !== 'All' && item.status !== statusFilter) return false;
      if (!q) return true;
      return (
        item.description.toLowerCase().includes(q) ||
        item.partNumber.toLowerCase().includes(q) ||
        item.module.toLowerCase().includes(q) ||
        item.vendor.toLowerCase().includes(q)
      );
    });
  }, [statusFilter, query]);

  return (
    <section id="budget" className="py-16 sm:py-28 px-4 sm:px-6">
      <div className="max-w-6xl mx-auto">
        <div className="max-w-2xl mb-10 sm:mb-14">
          <p className="eyebrow mb-3">06 · Revised Budget</p>
          <h2 className="font-display text-2xl sm:text-4xl font-bold tracking-[-0.025em]">
            Transparent prototype economics.
          </h2>
          <p className="mt-3 text-sm sm:text-base leading-relaxed" style={{ color: 'var(--ink-secondary)' }}>
            Reconciled from the team’s procured electronics ledger together with projected fabrication, insole,
            electrode, and contingency allocations not yet incurred.
          </p>
        </div>

        {/* Clean 3-Column Headline Totals */}
        <div
          className="grid grid-cols-1 md:grid-cols-3 gap-6 md:gap-8 pb-8 sm:pb-10 mb-8 sm:mb-10"
          style={{ borderBottom: '1px solid var(--border-hairline)' }}
        >
          <div className="pb-5 md:pb-0 border-b md:border-b-0" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="text-xs font-mono-tech uppercase mb-1.5" style={{ color: 'var(--accent)' }}>
              Procured to Date
            </div>
            <div className="font-mono-tech text-2xl sm:text-3xl font-medium tracking-tight">
              {fmt(summary.procuredTotal)}
            </div>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
              {summary.procuredCount} electronic items in inventory
            </p>
          </div>

          <div className="pb-5 md:pb-0 border-b md:border-b-0" style={{ borderColor: 'var(--border-hairline)' }}>
            <div className="text-xs font-mono-tech uppercase mb-1.5" style={{ color: 'var(--sand-accent)' }}>
              Projected (Not Yet Incurred)
            </div>
            <div className="font-mono-tech text-2xl sm:text-3xl font-medium tracking-tight">
              {fmt(summary.projectedTotal)}
            </div>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
              PCB, insole, electrodes &amp; contingency
            </p>
          </div>

          <div>
            <div className="text-xs font-mono-tech uppercase mb-1.5" style={{ color: 'var(--ink-muted)' }}>
              Total Projected Budget
            </div>
            <div className="font-mono-tech text-2xl sm:text-3xl font-medium tracking-tight">
              {fmt(summary.grandTotal)}
            </div>
            <p className="text-xs sm:text-sm mt-1" style={{ color: 'var(--ink-muted)' }}>
              Complete working prototype target
            </p>
          </div>
        </div>

        {/* Clean Two-Column Allocation Breakdown */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-10">
          {/* Left: Subsystem Spend Bars */}
          <div className="lg:col-span-7 space-y-4">
            <h3 className="font-display font-semibold text-base mb-4 sm:mb-5">Allocation by Subsystem</h3>
            {MODULE_ORDER.map((mod) => {
              const bucket = summary.byModule[mod];
              const pct = (bucket.total / summary.grandTotal) * 100;
              const isProjected = bucket.projected > 0;
              return (
                <div key={mod}>
                  <div className="flex items-baseline justify-between gap-2 text-xs sm:text-sm mb-1.5">
                    <span className="font-medium truncate">
                      {mod}
                      {bucket.pending > 0 && (
                        <span className="ml-1.5 text-[11px] font-mono-tech" style={{ color: 'var(--ink-muted)' }}>
                          ({bucket.pending} pending)
                        </span>
                      )}
                    </span>
                    <span className="font-mono-tech text-xs shrink-0" style={{ color: 'var(--ink-secondary)' }}>
                      {fmt(bucket.total)}
                    </span>
                  </div>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: 'var(--bg-subtle)' }}
                  >
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(2, pct)}%`,
                        backgroundColor: isProjected ? 'var(--sand-accent)' : 'var(--accent)',
                      }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          {/* Right: Projected Non-Incurred Breakdown Card */}
          <div className="lg:col-span-5">
            <div className="card-clean rounded-2xl p-5 sm:p-6">
              <div className="text-xs font-mono-tech uppercase mb-1" style={{ color: 'var(--sand-accent)' }}>
                Projected Costs
              </div>
              <h3 className="font-display font-semibold text-base sm:text-lg mb-4 sm:mb-5">
                Upcoming Fabrication &amp; Reserve
              </h3>
              <div className="space-y-3">
                {PROJECTED_BREAKDOWN.map((row) => (
                  <div
                    key={row.label}
                    className="flex items-center justify-between gap-2 text-xs sm:text-sm pb-3"
                    style={{ borderBottom: '1px solid var(--border-hairline)' }}
                  >
                    <span style={{ color: 'var(--ink-secondary)' }}>{row.label}</span>
                    <span className="font-mono-tech font-medium shrink-0">{fmt(row.amount)}</span>
                  </div>
                ))}
                <div className="flex items-center justify-between text-xs sm:text-sm font-semibold pt-1">
                  <span>Projected Subtotal</span>
                  <span className="font-mono-tech">{fmt(summary.projectedTotal)}</span>
                </div>
              </div>
              <p className="text-xs mt-4 sm:mt-5 leading-relaxed" style={{ color: 'var(--ink-muted)' }}>
                The LKR 5,000 contingency covers the {summary.pendingCount} remaining unpriced passive items (WIMA film
                capacitors, LM385Z-2.5, precision resistors) and assembly spares.
              </p>
            </div>
          </div>
        </div>

        {/* Expandable Full 49-Item BOM Ledger */}
        <div className="mt-8 sm:mt-10 pt-5 sm:pt-6" style={{ borderTop: '1px solid var(--border-hairline)' }}>
          <button
            type="button"
            onClick={() => setLedgerOpen((o) => !o)}
            className="min-h-[44px] inline-flex items-center gap-2 text-sm font-medium cursor-pointer"
            style={{ color: 'var(--accent)' }}
          >
            {ledgerOpen ? 'Hide' : 'View'} full itemized Bill of Materials ({BOM_ITEMS.length} entries)
            {ledgerOpen ? <ChevronUp className="w-4 h-4 shrink-0" /> : <ChevronDown className="w-4 h-4 shrink-0" />}
          </button>

          {ledgerOpen && (
            <div className="card-clean rounded-2xl mt-4 sm:mt-5 overflow-hidden">
              <div
                className="p-3.5 sm:p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                style={{ borderBottom: '1px solid var(--border-hairline)' }}
              >
                <div className="flex flex-wrap gap-1.5">
                  {(['All', 'Procured', 'Projected', 'Pending'] as const).map((st) => (
                    <button
                      key={st}
                      type="button"
                      onClick={() => setStatusFilter(st)}
                      className="min-h-[34px] px-3 py-1 rounded-full text-xs font-medium cursor-pointer"
                      style={{
                        backgroundColor: statusFilter === st ? 'var(--ink-primary)' : 'var(--bg-subtle)',
                        color: statusFilter === st ? '#ffffff' : 'var(--ink-secondary)',
                      }}
                    >
                      {st}
                    </button>
                  ))}
                </div>
                <div className="relative w-full sm:w-64">
                  <Search
                    className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2"
                    style={{ color: 'var(--ink-muted)' }}
                  />
                  <input
                    type="text"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    placeholder="Filter part or vendor..."
                    className="w-full min-h-[38px] pl-8 pr-3 py-1.5 rounded-full text-xs outline-none"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--ink-primary)',
                    }}
                  />
                </div>
              </div>

              {/* Mobile Card List (No cramped horizontal scroll on phones) */}
              <div className="md:hidden divide-y max-h-[460px] overflow-y-auto" style={{ borderColor: 'var(--border-hairline)' }}>
                {visibleRows.map((item) => {
                  const tot = item.unitPrice !== null ? item.qty * item.unitPrice : null;
                  return (
                    <div key={item.id} className="p-4 space-y-1.5 text-xs">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-medium text-sm" style={{ color: 'var(--ink-primary)' }}>
                            {item.description}
                          </div>
                          <div className="font-mono-tech text-[11px] truncate" style={{ color: 'var(--ink-muted)' }}>
                            {item.partNumber}
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono-tech font-medium text-sm">
                            {tot !== null
                              ? `LKR ${tot.toLocaleString('en-LK', { minimumFractionDigits: 2 })}`
                              : 'Pending'}
                          </div>
                          <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                            Qty {item.qty}
                          </div>
                        </div>
                      </div>
                      <div className="flex items-center justify-between pt-1 text-[11px] font-mono-tech">
                        <span style={{ color: 'var(--ink-muted)' }}>{item.module}</span>
                        <span
                          style={{
                            color:
                              item.status === 'Procured'
                                ? 'var(--accent)'
                                : item.status === 'Projected'
                                  ? 'var(--sand-accent)'
                                  : 'var(--ink-muted)',
                          }}
                        >
                          {item.status}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Desktop Table */}
              <div className="hidden md:block overflow-x-auto max-h-[460px] overflow-y-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead
                    className="sticky top-0"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderBottom: '1px solid var(--border-hairline)',
                      color: 'var(--ink-muted)',
                    }}
                  >
                    <tr>
                      <th className="py-2.5 px-4 font-mono-tech font-medium">Module</th>
                      <th className="py-2.5 px-4 font-mono-tech font-medium">Component</th>
                      <th className="py-2.5 px-4 font-mono-tech font-medium text-center">Qty</th>
                      <th className="py-2.5 px-4 font-mono-tech font-medium text-right">Total (LKR)</th>
                      <th className="py-2.5 px-4 font-mono-tech font-medium">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visibleRows.map((item) => {
                      const tot = item.unitPrice !== null ? item.qty * item.unitPrice : null;
                      return (
                        <tr key={item.id} style={{ borderBottom: '1px solid var(--border-hairline)' }}>
                          <td className="py-2.5 px-4 whitespace-nowrap" style={{ color: 'var(--ink-muted)' }}>
                            {item.module}
                          </td>
                          <td className="py-2.5 px-4">
                            <div className="font-medium" style={{ color: 'var(--ink-primary)' }}>
                              {item.description}
                            </div>
                            <div className="font-mono-tech text-[11px]" style={{ color: 'var(--ink-muted)' }}>
                              {item.partNumber}
                            </div>
                          </td>
                          <td className="py-2.5 px-4 text-center font-mono-tech">{item.qty}</td>
                          <td className="py-2.5 px-4 text-right font-mono-tech font-medium whitespace-nowrap">
                            {tot !== null
                              ? tot.toLocaleString('en-LK', { minimumFractionDigits: 2 })
                              : 'Pending'}
                          </td>
                          <td className="py-2.5 px-4 whitespace-nowrap">
                            <span
                              className="font-mono-tech text-[11px]"
                              style={{
                                color:
                                  item.status === 'Procured'
                                    ? 'var(--accent)'
                                    : item.status === 'Projected'
                                      ? 'var(--sand-accent)'
                                      : 'var(--ink-muted)',
                              }}
                            >
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
