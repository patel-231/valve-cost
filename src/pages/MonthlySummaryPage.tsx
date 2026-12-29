import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { calculateMonthlySummary } from '../lib/costingEngine.ts';
import { formatInr, formatMonthLabel, formatNumber, getCurrentMonthKey } from '../lib/format.ts';
import { PageHeader, StatCell, Surface } from '../components/ui.tsx';

export function MonthlySummaryPage() {
  const { monthlyExpenses, productionRecords, settings, t } = useApp();
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());

  const allMonths = useMemo(() => {
    const keys = new Set<string>([
      getCurrentMonthKey(),
      ...monthlyExpenses.map((e) => e.monthKey),
      ...productionRecords.map((p) => p.monthKey),
    ]);
    return Array.from(keys).sort().reverse();
  }, [monthlyExpenses, productionRecords]);

  const expense = monthlyExpenses.find((e) => e.monthKey === selectedMonth) || null;
  const summary = useMemo(
    () => calculateMonthlySummary(selectedMonth, expense, productionRecords),
    [selectedMonth, expense, productionRecords]
  );

  const defaultMethod = settings?.defaultAllocationMethod || 'hourly';

  return (
    <div>
      <PageHeader
        title={t('titleSummary')}
        subtitle={t('subSummary')}
        action={
          <select
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 text-sm font-medium bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
          >
            {allMonths.map((mk) => (
              <option key={mk} value={mk}>
                {formatMonthLabel(mk)}
              </option>
            ))}
          </select>
        }
      />

      <Surface className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-neutral-200 mb-6">
        <StatCell
          label={t('totalMonthly')}
          value={formatInr(summary.totalMonthlyExpenses, 0)}
          hint={expense ? t('navExpenses') : t('noMonthsSaved')}
        />
        <StatCell
          label={t('machineHours')}
          value={`${formatNumber(summary.totalMachineHours, 2)} h`}
        />
        <StatCell
          label={t('kpiSaleableValves')}
          value={formatNumber(summary.totalSaleableValves, 0)}
          hint={`${formatNumber(summary.totalRejectedValves, 0)} ${t('rejectedQty')}`}
        />
        <StatCell
          label={t('componentsMade')}
          value={formatNumber(summary.totalComponentsManufactured, 0)}
        />
      </Surface>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
        <Surface className="p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-neutral-900">{t('methodSimpleTitle')}</h2>
            {defaultMethod === 'simple' && (
              <span className="text-xs font-medium text-emerald-700">{t('defaultTag')}</span>
            )}
          </div>
          <p className="text-xs text-neutral-500 mb-4">{t('methodSimpleFormula')}</p>
          <div className="text-3xl font-semibold font-mono tabular-nums text-neutral-900">
            {summary.expensePerValveSimple !== null
              ? formatInr(summary.expensePerValveSimple)
              : '—'}
          </div>
        </Surface>

        <Surface className="p-6">
          <div className="flex items-center justify-between mb-2">
            <h2 className="text-sm font-semibold text-neutral-900">{t('methodHourlyTitle')}</h2>
            {defaultMethod === 'hourly' && (
              <span className="text-xs font-medium text-emerald-700">{t('defaultTag')}</span>
            )}
          </div>
          <p className="text-xs text-neutral-500 mb-4">{t('methodHourlyFormula')}</p>
          <div className="text-3xl font-semibold font-mono tabular-nums text-emerald-700">
            {summary.overheadPerMachineHour !== null
              ? formatInr(summary.overheadPerMachineHour)
              : '—'}
          </div>
        </Surface>
      </div>

      {/* Multi-month history table */}
      <Surface className="overflow-hidden">
        <div className="px-5 py-3.5 bg-neutral-50 border-b border-neutral-200 text-xs font-medium text-neutral-500">
          {t('monthComparison')}
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="border-b border-neutral-200 text-xs text-neutral-500">
              <tr>
                <th className="text-left font-medium px-5 py-3">Month</th>
                <th className="text-right font-medium px-5 py-3">Expenses</th>
                <th className="text-right font-medium px-5 py-3">Machine Hrs</th>
                <th className="text-right font-medium px-5 py-3">Saleable Valves</th>
                <th className="text-right font-medium px-5 py-3">₹ / Valve</th>
                <th className="text-right font-medium px-5 py-3">₹ / Hour</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-100">
              {allMonths.map((mk) => {
                const exp = monthlyExpenses.find((e) => e.monthKey === mk) || null;
                const s = calculateMonthlySummary(mk, exp, productionRecords);
                return (
                  <tr
                    key={mk}
                    onClick={() => setSelectedMonth(mk)}
                    className={`cursor-pointer hover:bg-neutral-50 ${
                      mk === selectedMonth ? 'bg-neutral-50 font-medium' : ''
                    }`}
                  >
                    <td className="px-5 py-3 text-neutral-900">{formatMonthLabel(mk)}</td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-neutral-900">
                      {formatInr(s.totalMonthlyExpenses, 0)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-neutral-700">
                      {formatNumber(s.totalMachineHours, 1)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-neutral-700">
                      {formatNumber(s.totalSaleableValves, 0)}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-neutral-900">
                      {s.expensePerValveSimple !== null ? formatInr(s.expensePerValveSimple) : '—'}
                    </td>
                    <td className="px-5 py-3 text-right font-mono tabular-nums text-emerald-700">
                      {s.overheadPerMachineHour !== null ? formatInr(s.overheadPerMachineHour) : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Surface>
    </div>
  );
}
