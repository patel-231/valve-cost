import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { calculateComponentMaterialLine } from '../lib/costingEngine.ts';
import { formatGrams, formatInr, formatRatePerGram } from '../lib/format.ts';
import { EmptyState, PageHeader, PrimaryButton, Surface } from '../components/ui.tsx';

export function ComponentCostPage() {
  const { components, materials, setActiveModule, t } = useApp();
  const [selectedId, setSelectedId] = useState<string>('');

  const matMap = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);

  const rows = useMemo(() => {
    return components.map((c) => {
      const details = c.materials.map((m) => {
        const mat = matMap.get(m.materialId);
        const rate = mat?.ratePerGram || 0;
        const calc = calculateComponentMaterialLine(m, rate);
        return {
          ...m,
          materialName: mat?.name || 'Missing Material',
          ratePerGram: rate,
          ...calc,
        };
      });
      const grossTotal = details.reduce((s, d) => s + d.grossCost, 0);
      const scrapTotal = details.reduce((s, d) => s + d.scrapRecovery, 0);
      const netTotal = grossTotal - scrapTotal;
      const inputTotal = details.reduce((s, d) => s + d.inputWeightGrams, 0);
      const finishedTotal = details.reduce((s, d) => s + d.finishedWeightGrams, 0);
      const scrapWtTotal = details.reduce((s, d) => s + d.scrapWeightGrams, 0);
      const lossTotal = details.reduce((s, d) => s + d.processLossGrams, 0);
      return {
        component: c,
        details,
        grossTotal,
        scrapTotal,
        netTotal,
        inputTotal,
        finishedTotal,
        scrapWtTotal,
        lossTotal,
      };
    });
  }, [components, matMap]);

  const activeRow = rows.find((r) => r.component.id === selectedId) || rows[0] || null;

  return (
    <div>
      <PageHeader
        title={t('titleComponentCost')}
        subtitle={t('subComponentCost')}
        action={
          <PrimaryButton onClick={() => setActiveModule('components')}>
            {t('editComponentWeights')}
          </PrimaryButton>
        }
      />

      {rows.length === 0 ? (
        <Surface>
          <EmptyState
            title={t('addFirstComponent')}
            description={t('subComponentCost')}
            action={
              <PrimaryButton onClick={() => setActiveModule('components')}>
                {t('addComponent')}
              </PrimaryButton>
            }
          />
        </Surface>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left selector list */}
          <Surface className="lg:col-span-5 overflow-hidden h-fit">
            <div className="px-4 py-3 border-b border-neutral-200 bg-neutral-50 text-xs font-medium text-neutral-500">
              {t('selectComponent')}
            </div>
            <div className="divide-y divide-neutral-100">
              {rows.map((r) => {
                const selected = activeRow?.component.id === r.component.id;
                return (
                  <button
                    key={r.component.id}
                    type="button"
                    onClick={() => setSelectedId(r.component.id)}
                    className={`w-full px-4 py-3 text-left flex items-center justify-between transition-colors ${
                      selected ? 'bg-neutral-900 text-white' : 'hover:bg-neutral-50 text-neutral-900'
                    }`}
                  >
                    <div>
                      <div className="text-sm font-medium">
                        {r.component.name}
                        {r.component.specification ? ` · ${r.component.specification}` : ''}
                      </div>
                      <div className={`text-xs ${selected ? 'text-neutral-300' : 'text-neutral-500'}`}>
                        {formatGrams(r.inputTotal)} → {formatGrams(r.finishedTotal)}
                      </div>
                    </div>
                    <div
                      className={`text-sm font-semibold font-mono tabular-nums ${
                        selected ? 'text-emerald-300' : 'text-emerald-700'
                      }`}
                    >
                      {formatInr(r.netTotal)}
                    </div>
                  </button>
                );
              })}
            </div>
          </Surface>

          {/* Right breakdown */}
          {activeRow && (
            <Surface className="lg:col-span-7 p-6">
              <div className="flex items-start justify-between gap-4 pb-4 border-b border-neutral-200">
                <div>
                  <h2 className="text-lg font-semibold text-neutral-900">
                    {activeRow.component.name}
                    {activeRow.component.specification ? ` · ${activeRow.component.specification}` : ''}
                  </h2>
                  <p className="text-xs text-neutral-500 mt-0.5">
                    {activeRow.component.code} · {t('subComponentCost')}
                  </p>
                </div>
                <div className="text-right">
                  <div className="text-xs text-neutral-500">{t('netMaterialCost')}</div>
                  <div className="text-2xl font-semibold font-mono tabular-nums text-emerald-700">
                    {formatInr(activeRow.netTotal)}
                  </div>
                </div>
              </div>

              <div className="mt-5 space-y-4">
                {activeRow.details.map((d, idx) => (
                  <div key={idx} className="border border-neutral-200 rounded-lg overflow-hidden">
                    <div className="px-4 py-2.5 bg-neutral-50 border-b border-neutral-200 flex items-center justify-between">
                      <span className="text-sm font-medium text-neutral-900">{d.materialName}</span>
                      <span className="text-xs font-mono text-neutral-600">
                        {formatRatePerGram(d.ratePerGram)}
                      </span>
                    </div>
                    <table className="w-full text-sm">
                      <tbody className="divide-y divide-neutral-100">
                        <tr>
                          <td className="px-4 py-2.5 text-neutral-600">{t('inputWeight')}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-neutral-900">
                            {formatGrams(d.inputWeightGrams)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-neutral-600">{t('grossMaterialCost')}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-neutral-900">
                            {formatInr(d.grossCost)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-neutral-600">{t('finishedCompWeight')}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-neutral-900">
                            {formatGrams(d.finishedWeightGrams)}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-neutral-600">
                            {t('scrapGenerated')} {d.isReusableScrap ? `(${t('reused')})` : ''}
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-neutral-900">
                            {formatGrams(d.scrapWeightGrams)}
                            {d.processLossGrams > 0 && (
                              <span className="text-xs text-neutral-500 ml-1">
                                (+{formatGrams(d.processLossGrams)})
                              </span>
                            )}
                          </td>
                        </tr>
                        <tr>
                          <td className="px-4 py-2.5 text-neutral-600">
                            {t('scrapRecovery')} ({formatRatePerGram(d.scrapRatePerGram)})
                          </td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-emerald-700">
                            −{formatInr(d.scrapRecovery)}
                          </td>
                        </tr>
                        <tr className="bg-neutral-50 font-medium">
                          <td className="px-4 py-2.5 text-neutral-900">{t('netMaterialCost')}</td>
                          <td className="px-4 py-2.5 text-right font-mono tabular-nums text-neutral-900">
                            {formatInr(d.netCost)}
                          </td>
                        </tr>
                      </tbody>
                    </table>
                    {Math.abs(d.unreconciledGrams) > 0.01 && (
                      <div className="px-4 py-2 bg-amber-50 border-t border-amber-200 text-xs text-amber-800">
                        Weight reconciliation gap: {d.unreconciledGrams.toFixed(2)} g unaccounted.
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Surface>
          )}
        </div>
      )}
    </div>
  );
}
