import { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Plus, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  calculateFinalCosting,
  calculateMonthlyExpenseTotal,
  calculateMonthlySummary,
} from '../lib/costingEngine.ts';
import { formatInr, formatMonthLabel, formatNumber, getCurrentMonthKey } from '../lib/format.ts';
import { loadOptionalSampleData } from '../lib/demoSeed.ts';
import { PageHeader, PrimaryButton, SecondaryButton, StatCell, Surface } from '../components/ui.tsx';

export function DashboardPage() {
  const {
    user,
    settings,
    materials,
    components,
    valves,
    productionRecords,
    monthlyExpenses,
    transportRecords,
    costingRecords,
    setActiveModule,
    setSelectedCostingValveId,
    refreshAll,
    notify,
    t,
  } = useApp();
  const [seeding, setSeeding] = useState(false);

  const currentMonthKey = getCurrentMonthKey();
  const currentExpense = monthlyExpenses.find((e) => e.monthKey === currentMonthKey) || null;
  const currentSummary = useMemo(
    () => calculateMonthlySummary(currentMonthKey, currentExpense, productionRecords),
    [currentMonthKey, currentExpense, productionRecords]
  );

  const totalMaterialPurchaseValue = useMemo(
    () => materials.reduce((sum, m) => sum + (m.totalPurchaseValue || 0), 0),
    [materials]
  );

  // Live cost estimate per active valve for current month
  const valveCostings = useMemo(() => {
    const method = settings?.defaultAllocationMethod || 'hourly';
    const pricingMode = settings?.defaultPricingMode || 'margin';
    const profitPct = settings?.defaultProfitPercent ?? 20;
    const gstPct = settings?.gstPercent ?? 18;
    return valves
      .filter((v) => v.status === 'active')
      .map((v) => ({
        valve: v,
        costing: calculateFinalCosting({
          valve: v,
          components,
          materials,
          monthKey: currentMonthKey,
          expense: currentExpense,
          productionRecords,
          allocationMethod: method,
          transport: null,
          pricingMode,
          profitPercent: profitPct,
          gstPercent: gstPct,
        }),
      }))
      .sort((a, b) => a.costing.netManufacturingCost - b.costing.netManufacturingCost);
  }, [valves, components, materials, currentMonthKey, currentExpense, productionRecords, settings]);

  const lowestValve = valveCostings.length > 0 ? valveCostings[0] : null;
  const highestValve = valveCostings.length > 0 ? valveCostings[valveCostings.length - 1] : null;
  const latestSnapshot = costingRecords[0]?.snapshot || valveCostings[0]?.costing || null;

  // Monthly expenses & overhead chart data
  const chartData = useMemo(() => {
    const months = Array.from(
      new Set([
        ...monthlyExpenses.map((e) => e.monthKey),
        ...productionRecords.map((p) => p.monthKey),
      ])
    )
      .sort()
      .slice(-6);

    return months.map((mk) => {
      const exp = monthlyExpenses.find((e) => e.monthKey === mk) || null;
      const sum = calculateMonthlySummary(mk, exp, productionRecords);
      return {
        month: mk.slice(5) + '/' + mk.slice(2, 4),
        expenses: Math.round(sum.totalMonthlyExpenses),
        costPerValve: sum.expensePerValveSimple ? Number(sum.expensePerValveSimple.toFixed(2)) : 0,
      };
    });
  }, [monthlyExpenses, productionRecords]);

  const isEmpty = materials.length === 0 && components.length === 0 && valves.length === 0;

  const handleLoadSample = async () => {
    if (!user || !settings || settings.demoLoaded) return;
    setSeeding(true);
    try {
      await loadOptionalSampleData(user.uid, settings);
      await refreshAll();
      notify('Sample factory data loaded. Explore every module!');
    } catch {
      notify('Could not load sample data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('titleDashboard')}
        subtitle={`${formatMonthLabel(currentMonthKey)} · ${t('subDashboard')}`}
        action={
          <>
            {isEmpty && settings && !settings.demoLoaded && (
              <SecondaryButton onClick={() => void handleLoadSample()} disabled={seeding}>
                <Sparkles className="w-4 h-4" />
                {seeding ? t('loading') : t('loadSampleData')}
              </SecondaryButton>
            )}
            <PrimaryButton onClick={() => setActiveModule('costing')}>
              {t('openFinalCosting')}
              <ArrowRight className="w-4 h-4" />
            </PrimaryButton>
          </>
        }
      />

      {/* First-time guided 4-step setup */}
      {isEmpty && (
        <Surface className="mb-6 p-6">
          <h2 className="text-base font-semibold text-neutral-900">{t('getStartedTitle')}</h2>
          <p className="text-sm text-neutral-500 mt-1">{t('getStartedDesc')}</p>
          <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {[
              { step: t('step1Title'), desc: t('step1Desc'), key: 'materials' as const },
              { step: t('step2Title'), desc: t('step2Desc'), key: 'components' as const },
              { step: t('step3Title'), desc: t('step3Desc'), key: 'valves' as const },
              { step: t('step4Title'), desc: t('step4Desc'), key: 'expenses' as const },
            ].map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => setActiveModule(item.key)}
                className="p-4 border border-neutral-200 rounded-lg text-left hover:border-neutral-900 transition-colors"
              >
                <div className="text-sm font-medium text-neutral-900">{item.step}</div>
                <p className="text-xs text-neutral-500 mt-1">{item.desc}</p>
              </button>
            ))}
          </div>
        </Surface>
      )}

      {/* Primary KPI Strip */}
      <Surface className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-neutral-200 mb-6">
        <StatCell
          label={t('kpiValveModels')}
          value={formatNumber(valves.length, 0)}
          hint={`${components.length} ${t('kpiComponentTypes')}`}
        />
        <StatCell
          label={t('kpiMaterialPurchases')}
          value={formatInr(totalMaterialPurchaseValue, 0)}
          hint={`${materials.length} ${t('kpiRawMaterials')}`}
        />
        <StatCell
          label={t('kpiMonthExpenses')}
          value={formatInr(currentSummary.totalMonthlyExpenses, 0)}
          hint={
            currentSummary.expensePerValveSimple !== null
              ? `${formatInr(currentSummary.expensePerValveSimple)} ${t('kpiPerValve')}`
              : t('kpiLogProdHint')
          }
        />
        <StatCell
          label={t('kpiSaleableValves')}
          value={formatNumber(currentSummary.totalSaleableValves, 0)}
          hint={`${formatNumber(currentSummary.totalMachineHours, 1)} ${t('kpiMachineHrs')}`}
        />
      </Surface>

      {/* Secondary Cost Highlights */}
      <Surface className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-neutral-200 mb-6">
        <StatCell
          label={t('kpiGrossMfgCost')}
          value={latestSnapshot ? formatInr(latestSnapshot.grossManufacturingCost) : '—'}
          hint={latestSnapshot ? `${latestSnapshot.valveName} ${latestSnapshot.valveSize}` : '—'}
        />
        <StatCell
          label={t('kpiNetMfgCost')}
          value={latestSnapshot ? formatInr(latestSnapshot.netManufacturingCost) : '—'}
          positive={Boolean(latestSnapshot)}
          hint={t('kpiAfterScrap')}
        />
        <StatCell
          label={t('kpiLowestCost')}
          value={lowestValve ? formatInr(lowestValve.costing.netManufacturingCost) : '—'}
          hint={lowestValve ? `${lowestValve.valve.name} ${lowestValve.valve.size}` : '—'}
        />
        <StatCell
          label={t('kpiHighestCost')}
          value={highestValve ? formatInr(highestValve.costing.netManufacturingCost) : '—'}
          hint={highestValve ? `${highestValve.valve.name} ${highestValve.valve.size}` : '—'}
        />
      </Surface>

      {/* Quick Costing List + Chart */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 mb-6">
        <Surface className="lg:col-span-7 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">{t('chartTitle')}</h2>
              <p className="text-xs text-neutral-500 mt-0.5">{t('chartSub')}</p>
            </div>
            <SecondaryButton onClick={() => setActiveModule('expenses')} className="py-1.5 px-3 text-xs">
              <Plus className="w-3.5 h-3.5" />
              {t('logExpenseBtn')}
            </SecondaryButton>
          </div>
          {chartData.length > 0 ? (
            <div className="h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={chartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e5e7eb" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 12, fill: '#6b7280' }} axisLine={false} tickLine={false} />
                  <YAxis
                    tick={{ fontSize: 12, fill: '#6b7280' }}
                    axisLine={false}
                    tickLine={false}
                    tickFormatter={(v) => `₹${Math.round(v / 1000)}k`}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [formatInr(Number(val), 0), t('chartTitle')]}
                    contentStyle={{
                      borderRadius: 8,
                      border: '1px solid #e5e7eb',
                      fontSize: 12,
                    }}
                  />
                  <Bar dataKey="expenses" fill="#111827" radius={[6, 6, 0, 0]} maxBarSize={42} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-48 flex items-center justify-center text-sm text-neutral-400">
              {t('noMonthsSaved')}
            </div>
          )}
        </Surface>

        <Surface className="lg:col-span-5 p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-sm font-semibold text-neutral-900">{t('quickLookupTitle')}</h2>
              <p className="text-xs text-neutral-500 mt-0.5">{t('quickLookupSub')}</p>
            </div>
          </div>
          {valveCostings.length > 0 ? (
            <div className="divide-y divide-neutral-100">
              {valveCostings.slice(0, 6).map(({ valve, costing }) => (
                <button
                  key={valve.id}
                  type="button"
                  onClick={() => {
                    setSelectedCostingValveId(valve.id);
                    setActiveModule('costing');
                  }}
                  className="w-full py-3 flex items-center justify-between text-left hover:bg-neutral-50 -mx-2 px-2 rounded-lg transition-colors"
                >
                  <div>
                    <div className="text-sm font-medium text-neutral-900">
                      {valve.name} · {valve.size}
                    </div>
                    <div className="text-xs text-neutral-500">
                      {valve.model} · {valve.bomItems.length} {t('kpiComponentTypes')}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-semibold font-mono tabular-nums text-neutral-900">
                      {formatInr(costing.netManufacturingCost)}
                    </div>
                    <div className="text-[11px] text-emerald-700 font-mono tabular-nums">
                      {t('sellLabel')} {formatInr(costing.suggestedSellingPrice)}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="h-40 flex flex-col items-center justify-center text-center">
              <button
                type="button"
                onClick={() => setActiveModule('valves')}
                className="mt-2 text-xs font-medium text-neutral-900 underline underline-offset-4"
              >
                {t('addFirstValveLink')}
              </button>
            </div>
          )}
        </Surface>
      </div>

      {/* Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Surface className="overflow-hidden">
          <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900">{t('recentProduction')}</h2>
            <button
              type="button"
              onClick={() => setActiveModule('production')}
              className="text-xs font-medium text-neutral-600 hover:text-neutral-900"
            >
              {t('viewAll')}
            </button>
          </div>
          {productionRecords.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <tbody className="divide-y divide-neutral-100">
                  {productionRecords.slice(0, 5).map((r) => (
                    <tr key={r.id} className="hover:bg-neutral-50">
                      <td className="px-5 py-3">
                        <div className="font-medium text-neutral-900">{r.machineName}</div>
                        <div className="text-xs text-neutral-500">
                          {r.date} · {r.recordType === 'assembled' ? 'Assembled valves' : 'Components'}
                        </div>
                      </td>
                      <td className="px-5 py-3 text-right font-mono tabular-nums text-neutral-900">
                        {formatNumber(r.saleableQty, 0)} ok
                        <div className="text-xs text-neutral-500">
                          {formatNumber(r.operatingHours, 1)} hrs
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="px-5 py-8 text-sm text-neutral-400 text-center">
              No production records yet.
            </div>
          )}
        </Surface>

        <Surface className="overflow-hidden">
          <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-neutral-900">{t('recentExpensesTransport')}</h2>
            <button
              type="button"
              onClick={() => setActiveModule('expenses')}
              className="text-xs font-medium text-neutral-600 hover:text-neutral-900"
            >
              {t('viewAll')}
            </button>
          </div>
          {monthlyExpenses.length > 0 || transportRecords.length > 0 ? (
            <div className="divide-y divide-neutral-100">
              {monthlyExpenses.slice(0, 3).map((e) => (
                <div key={e.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-neutral-900">
                      {formatMonthLabel(e.monthKey)} Overhead
                    </div>
                    <div className="text-xs text-neutral-500">Electricity, labour, rent & more</div>
                  </div>
                  <div className="text-sm font-semibold font-mono tabular-nums text-neutral-900">
                    {formatInr(calculateMonthlyExpenseTotal(e), 0)}
                  </div>
                </div>
              ))}
              {transportRecords.slice(0, 3).map((t) => (
                <div key={t.id} className="px-5 py-3 flex items-center justify-between">
                  <div>
                    <div className="text-sm font-medium text-neutral-900">
                      Transport · {t.destination}
                    </div>
                    <div className="text-xs text-neutral-500">
                      {t.date} · {formatNumber(t.shipmentQty, 0)} valves
                    </div>
                  </div>
                  <div className="text-sm font-mono tabular-nums text-neutral-900">
                    {formatInr(t.totalCost, 0)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="px-5 py-8 text-sm text-neutral-400 text-center">
              No monthly expenses or transport records yet.
            </div>
          )}
        </Surface>
      </div>
    </div>
  );
}
