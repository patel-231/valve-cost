import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CheckCircle2, FileText, Lock, Save } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { calculateFinalCosting } from '../lib/costingEngine.ts';
import { saveCostingRecord } from '../lib/dataService.ts';
import {
  formatGrams,
  formatInr,
  formatMonthLabel,
  formatRatePerGram,
  getCurrentMonthKey,
  toNumber,
} from '../lib/format.ts';
import type { AllocationMethod, PricingMode } from '../types/models.ts';
import {
  ConfirmDialog,
  EmptyState,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  SpeakButton,
  Surface,
  TextField,
} from '../components/ui.tsx';

export function FinalCostingPage() {
  const {
    user,
    settings,
    valves,
    components,
    materials,
    monthlyExpenses,
    productionRecords,
    transportRecords,
    selectedCostingValveId,
    setSelectedCostingValveId,
    setSelectedReportId,
    setActiveModule,
    refreshAll,
    notify,
    lang,
    t,
  } = useApp();

  const [valveId, setValveId] = useState(selectedCostingValveId || '');
  const [monthKey, setMonthKey] = useState(getCurrentMonthKey());
  const [allocationMethod, setAllocationMethod] = useState<AllocationMethod>(
    settings?.defaultAllocationMethod || 'hourly'
  );
  const [transportId, setTransportId] = useState('');
  const [pricingMode, setPricingMode] = useState<PricingMode>(
    settings?.defaultPricingMode || 'margin'
  );
  const [profitPercent, setProfitPercent] = useState(String(settings?.defaultProfitPercent ?? 20));
  const [gstPercent, setGstPercent] = useState(String(settings?.gstPercent ?? 18));
  const [overrideExpense, setOverrideExpense] = useState('');
  const [overrideReason, setOverrideReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [confirmFinalize, setConfirmFinalize] = useState(false);

  useEffect(() => {
    if (selectedCostingValveId) {
      setValveId(selectedCostingValveId);
    } else if (!valveId && valves[0]) {
      setValveId(valves[0].id);
    }
  }, [selectedCostingValveId, valves, valveId]);

  useEffect(() => {
    if (settings) {
      setAllocationMethod(settings.defaultAllocationMethod);
      setPricingMode(settings.defaultPricingMode);
      setProfitPercent(String(settings.defaultProfitPercent));
      setGstPercent(String(settings.gstPercent));
    }
  }, [settings?.defaultAllocationMethod, settings?.defaultPricingMode, settings?.defaultProfitPercent, settings?.gstPercent]);

  const selectedValve = valves.find((v) => v.id === valveId) || null;
  const selectedExpense = monthlyExpenses.find((e) => e.monthKey === monthKey) || null;
  const selectedTransport = transportRecords.find((tr) => tr.id === transportId) || null;

  const snapshot = useMemo(() => {
    if (!selectedValve) return null;
    const manualVal = overrideExpense.trim() !== '' ? toNumber(overrideExpense) : null;
    return calculateFinalCosting({
      valve: selectedValve,
      components,
      materials,
      monthKey,
      expense: selectedExpense,
      productionRecords,
      allocationMethod,
      transport: selectedTransport,
      pricingMode,
      profitPercent: toNumber(profitPercent),
      gstPercent: toNumber(gstPercent),
      manualFactoryExpenseOverride: manualVal,
    });
  }, [
    selectedValve,
    components,
    materials,
    monthKey,
    selectedExpense,
    productionRecords,
    allocationMethod,
    selectedTransport,
    pricingMode,
    profitPercent,
    gstPercent,
    overrideExpense,
  ]);

  const allMonths = useMemo(() => {
    const keys = new Set<string>([
      getCurrentMonthKey(),
      monthKey,
      ...monthlyExpenses.map((e) => e.monthKey),
      ...productionRecords.map((p) => p.monthKey),
    ]);
    return Array.from(keys).sort().reverse();
  }, [monthKey, monthlyExpenses, productionRecords]);

  const spokenSummary = useMemo(() => {
    if (!snapshot) return '';
    const net = Math.round(snapshot.netManufacturingCost);
    const delivered = Math.round(snapshot.deliveredCost);
    const sell = Math.round(snapshot.suggestedSellingPrice);
    if (lang === 'gu') {
      return `${snapshot.valveName} ${snapshot.valveSize}. ચોખ્ખો બનાવટ ખર્ચ ${net} રૂપિયા. પહોંચ ખર્ચ ${delivered} રૂપિયા. સૂચવેલ વેચાણ કિંમત જીએસટી વગર ${sell} રૂપિયા.`;
    }
    return `${snapshot.valveName} ${snapshot.valveSize}. Net manufacturing cost ${net} rupees. Delivered cost ${delivered} rupees. Suggested selling price excluding GST ${sell} rupees.`;
  }, [snapshot, lang]);

  const handleSaveSnapshot = async (status: 'draft' | 'finalized') => {
    if (!user || !selectedValve || !snapshot) return;
    if (overrideExpense.trim() !== '' && !overrideReason.trim()) {
      notify(
        lang === 'gu'
          ? 'ખર્ચ હાથેથી બદલવાનું કારણ લખો.'
          : 'Please enter a reason for the manual overhead override.',
        'error'
      );
      return;
    }

    setSaving(true);
    try {
      const id = await saveCostingRecord(user.uid, {
        valveId: selectedValve.id,
        monthKey,
        status,
        allocationMethod,
        transportId,
        pricingMode,
        profitPercent: toNumber(profitPercent),
        gstPercent: toNumber(gstPercent),
        manualOverrideReason: overrideReason.trim(),
        snapshot,
      });
      await refreshAll();
      setConfirmFinalize(false);
      notify(
        status === 'finalized'
          ? lang === 'gu'
            ? 'ખર્ચ રિપોર્ટ ફાઇનલ અને કાયમી લૉક થઈ ગયો.'
            : 'Costing report finalized and locked permanently.'
          : lang === 'gu'
          ? 'ડ્રાફ્ટ ખર્ચ સેવ થયો.'
          : 'Draft costing saved.'
      );
      if (status === 'finalized') {
        setSelectedReportId(id);
        setActiveModule('reports');
      }
    } catch {
      notify(
        lang === 'gu' ? 'ખર્ચ રિપોર્ટ સેવ થઈ શક્યો નથી.' : 'Could not save costing snapshot.',
        'error'
      );
    } finally {
      setSaving(false);
    }
  };

  if (valves.length === 0) {
    return (
      <div>
        <PageHeader title={t('titleCosting')} subtitle={t('subCosting')} />
        <Surface>
          <EmptyState
            title={lang === 'gu' ? 'પહેલાં વાલ્વ મોડેલ ઉમેરો' : 'Add a valve model first'}
            description={
              lang === 'gu'
                ? 'માલ, માસિક ખર્ચ, પેકેજિંગ, ભાડું અને વેચાણ કિંમત જોવા માટે પહેલાં BOM સાથે વાલ્વ ઉમેરો.'
                : 'Create a valve with its BOM components to see live material, overhead, packaging, transport, and selling price calculations.'
            }
            action={
              <PrimaryButton onClick={() => setActiveModule('valves')}>
                {t('addValveModel')}
              </PrimaryButton>
            }
          />
        </Surface>
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        title={t('titleCosting')}
        subtitle={t('subCosting')}
        action={
          <>
            {snapshot && (
              <SpeakButton
                text={spokenSummary}
                label={t('readAloudSummary')}
                className="px-3 py-2 bg-white border border-neutral-200 rounded-lg text-neutral-700 hover:bg-neutral-50"
              />
            )}
            <SecondaryButton onClick={() => void handleSaveSnapshot('draft')} disabled={saving || !snapshot}>
              <Save className="w-4 h-4" />
              {t('saveDraft')}
            </SecondaryButton>
            <PrimaryButton onClick={() => setConfirmFinalize(true)} disabled={saving || !snapshot}>
              <Lock className="w-4 h-4" />
              {t('finalizeReport')}
            </PrimaryButton>
          </>
        }
      />

      {/* Selection Controls */}
      <Surface className="p-5 mb-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <SelectField
            label={t('stepSelectValve')}
            value={valveId}
            onChange={(v) => {
              setValveId(v);
              setSelectedCostingValveId(v);
            }}
            options={valves.map((v) => ({
              value: v.id,
              label: `${v.name} · ${v.size} (${v.model})`,
            }))}
          />
          <SelectField
            label={t('stepSelectMonth')}
            value={monthKey}
            onChange={setMonthKey}
            options={allMonths.map((mk) => ({ value: mk, label: formatMonthLabel(mk) }))}
          />
          <SelectField
            label={t('stepSelectAllocation')}
            value={allocationMethod}
            onChange={(v) => setAllocationMethod(v as AllocationMethod)}
            options={[
              {
                value: 'hourly',
                label:
                  lang === 'gu'
                    ? 'મશીન કલાક પ્રમાણે (ભલામણ કરેલ)'
                    : 'Machine-Hour Rate (Recommended)',
              },
              {
                value: 'simple',
                label:
                  lang === 'gu'
                    ? 'સાદો પ્રતિ વેચવા યોગ્ય વાલ્વ'
                    : 'Simple Per Saleable Valve',
              },
            ]}
          />
          <SelectField
            label={t('stepSelectTransport')}
            value={transportId}
            onChange={setTransportId}
            placeholder={t('exFactoryOption')}
            options={transportRecords.map((tr) => ({
              value: tr.id,
              label: `${tr.destination} (${formatInr(tr.totalCost, 0)} / ${tr.shipmentQty})`,
            }))}
          />
        </div>

        <div className="mt-4 pt-4 border-t border-neutral-100 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <SelectField
            label={t('pricingMethod')}
            value={pricingMode}
            onChange={(v) => setPricingMode(v as PricingMode)}
            options={[
              { value: 'margin', label: t('marginOption') },
              { value: 'markup', label: t('markupOption') },
            ]}
          />
          <TextField
            label={pricingMode === 'margin' ? t('targetMargin') : t('markupLabel')}
            type="number"
            unit="%"
            step="any"
            min="0"
            max={pricingMode === 'margin' ? '99' : '500'}
            value={profitPercent}
            onChange={setProfitPercent}
          />
          <TextField
            label={t('gstQuotationOnly')}
            type="number"
            unit="%"
            step="any"
            min="0"
            max="100"
            value={gstPercent}
            onChange={setGstPercent}
          />
          <TextField
            label={t('overrideOverhead')}
            type="number"
            unit="₹"
            step="any"
            min="0"
            value={overrideExpense}
            onChange={setOverrideExpense}
            placeholder={lang === 'gu' ? 'આપમેળે' : 'Auto'}
          />
          <TextField
            label={t('overrideReason')}
            value={overrideReason}
            onChange={setOverrideReason}
            placeholder={lang === 'gu' ? 'બદલો તો કારણ લખો' : 'Required if overridden'}
            disabled={overrideExpense.trim() === ''}
          />
        </div>
      </Surface>

      {/* Missing data warnings */}
      {snapshot && snapshot.missingWarnings.length > 0 && (
        <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-1">
          <div className="flex items-center gap-2 text-xs font-semibold text-amber-900">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            {t('missingInputsWarn')}
          </div>
          <ul className="text-xs text-amber-800 list-disc list-inside space-y-0.5 pl-1">
            {snapshot.missingWarnings.map((w, i) => (
              <li key={i}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {snapshot && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Cost Waterfall Summary */}
          <Surface className="lg:col-span-5 p-6 h-fit">
            <div className="pb-4 border-b border-neutral-200 flex items-start justify-between gap-3">
              <div>
                <div className="text-xs text-neutral-500">
                  {snapshot.valveCode} · Rev {snapshot.bomRevision} · {formatMonthLabel(snapshot.monthKey)}
                </div>
                <h2 className="text-lg font-semibold text-neutral-900 mt-0.5">
                  {snapshot.valveName} · {snapshot.valveSize}
                </h2>
              </div>
              <SpeakButton text={spokenSummary} />
            </div>

            <div className="divide-y divide-neutral-100 text-sm mt-2">
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-neutral-600">{t('grossMaterialCost')}</span>
                <span className="font-mono tabular-nums text-neutral-900 shrink-0">
                  {formatInr(snapshot.grossComponentMaterialCost)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-neutral-600">
                  {t('factoryOverhead')} (
                  {snapshot.allocationMethod === 'hourly'
                    ? lang === 'gu'
                      ? 'કલાક પ્રમાણે'
                      : 'hourly'
                    : lang === 'gu'
                    ? 'સાદો દર'
                    : 'simple'}
                  )
                </span>
                <span className="font-mono tabular-nums text-neutral-900 shrink-0">
                  {formatInr(snapshot.factoryExpenseAllocated)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-neutral-600">{t('packagingLabel')}</span>
                <span className="font-mono tabular-nums text-neutral-900 shrink-0">
                  {formatInr(snapshot.packaging.totalPackagingPerValve)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-3 font-medium bg-neutral-50 -mx-2 px-2 rounded">
                <span className="text-neutral-900">{t('grossMfgCost')}</span>
                <span className="font-mono tabular-nums text-neutral-900 shrink-0">
                  {formatInr(snapshot.grossManufacturingCost)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-neutral-600">{t('scrapRecovery')}</span>
                <span className="font-mono tabular-nums text-emerald-700 shrink-0">
                  −{formatInr(snapshot.scrapRecovery)}
                </span>
              </div>
              <div className="py-3 flex justify-between gap-3 font-semibold text-base">
                <span className="text-neutral-900">{t('netMfgCost')}</span>
                <span className="font-mono tabular-nums text-neutral-900 shrink-0">
                  {formatInr(snapshot.netManufacturingCost)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-neutral-600">
                  {t('transportLabel')} ({snapshot.transportDestination})
                </span>
                <span className="font-mono tabular-nums text-neutral-900 shrink-0">
                  {formatInr(snapshot.transportCostPerValve)}
                </span>
              </div>
              <div className="py-3 flex justify-between gap-3 font-semibold">
                <span className="text-neutral-900">{t('deliveredCost')}</span>
                <span className="font-mono tabular-nums text-neutral-900 shrink-0">
                  {formatInr(snapshot.deliveredCost)}
                </span>
              </div>
              <div className="py-2.5 flex justify-between gap-3">
                <span className="text-neutral-600">
                  {t('profitLabel')} ({snapshot.profitPercent}%{' '}
                  {snapshot.pricingMode === 'margin'
                    ? lang === 'gu'
                      ? 'માર્જિન'
                      : 'margin'
                    : lang === 'gu'
                    ? 'માર્કઅપ'
                    : 'markup'}
                  )
                </span>
                <span className="font-mono tabular-nums text-emerald-700 shrink-0">
                  +{formatInr(snapshot.profitAmount)}
                </span>
              </div>
            </div>

            <div className="mt-4 p-4 rounded-xl bg-neutral-900 text-white">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs text-neutral-300">{t('suggestedSellingPrice')}</span>
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              </div>
              <div className="text-3xl font-semibold font-mono tabular-nums mt-1">
                {formatInr(snapshot.suggestedSellingPrice)}
              </div>
              <div className="mt-3 pt-3 border-t border-neutral-800 flex items-center justify-between text-xs text-neutral-300">
                <span>
                  GST ({snapshot.gstPercent}%) · {t('gstSeparate')}
                </span>
                <span className="font-mono tabular-nums text-white">
                  {formatInr(snapshot.gstAmount)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-xs font-medium text-neutral-200">
                <span>{t('quotationTotal')}</span>
                <span className="font-mono tabular-nums text-emerald-300">
                  {formatInr(snapshot.quotationPriceWithGst)}
                </span>
              </div>
            </div>
          </Surface>

          {/* Right: Detailed BOM Component Breakdown */}
          <div className="lg:col-span-7 space-y-6">
            <Surface className="overflow-hidden">
              <div className="px-5 py-4 border-b border-neutral-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-neutral-900">
                  {t('componentBreakdown')}
                </h3>
                <span className="text-xs text-neutral-500">
                  {snapshot.componentLines.length} {t('componentsWord')}
                </span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-xs sm:text-sm">
                  <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                    <tr>
                      <th className="text-left font-medium px-4 py-2.5">
                        {t('colComponent')} / {t('colMaterial')}
                      </th>
                      <th className="text-right font-medium px-3 py-2.5">{t('qty')}</th>
                      <th className="text-right font-medium px-3 py-2.5">{t('colInputG')}</th>
                      <th className="text-right font-medium px-3 py-2.5">{t('colRateG')}</th>
                      <th className="text-right font-medium px-3 py-2.5">{t('scrapRecovery')}</th>
                      <th className="text-right font-medium px-4 py-2.5">{t('colNetMatCost')}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {snapshot.componentLines.map((line) => (
                      <tr key={line.componentId}>
                        <td className="px-4 py-3">
                          <div className="font-medium text-neutral-900">
                            {line.componentName}
                            {line.specification ? ` · ${line.specification}` : ''}
                          </div>
                          <div className="text-[11px] text-neutral-500">
                            {line.materialLines.map((m) => m.materialName).join(', ')}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-neutral-700">
                          {line.qtyPerValve}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-neutral-700">
                          {formatGrams(
                            line.materialLines.reduce((s, m) => s + m.inputWeightGrams, 0) * line.qtyPerValve
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-neutral-500 text-xs">
                          {line.materialLines.length === 1
                            ? formatRatePerGram(line.materialLines[0].ratePerGram)
                            : lang === 'gu'
                            ? 'મિશ્ર'
                            : 'Multi'}
                        </td>
                        <td className="px-3 py-3 text-right font-mono tabular-nums text-emerald-700">
                          −{formatInr(line.lineScrapRecovery)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-neutral-900">
                          {formatInr(line.lineNetCost)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Surface>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <Surface className="p-5">
                <h3 className="text-sm font-semibold text-neutral-900 mb-3">
                  {t('packagingBreakdown')}
                </h3>
                <div className="space-y-2 text-xs">
                  <div className="flex justify-between">
                    <span className="text-neutral-600">{t('bagPerValve')}</span>
                    <span className="font-mono tabular-nums">{formatInr(snapshot.packaging.bagPerValve)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">
                      {t('smallBoxPerValve')} ({formatInr(snapshot.packaging.smallBoxCost, 0)} ÷ {snapshot.packaging.valvesPerSmallBox})
                    </span>
                    <span className="font-mono tabular-nums">{formatInr(snapshot.packaging.smallBoxPerValve)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">
                      {t('cartonPerValve')} ({formatInr(snapshot.packaging.masterCartonCost, 0)} ÷{' '}
                      {snapshot.packaging.valvesPerSmallBox * snapshot.packaging.smallBoxesPerCarton})
                    </span>
                    <span className="font-mono tabular-nums">{formatInr(snapshot.packaging.masterCartonPerValve)}</span>
                  </div>
                  <div className="pt-2 border-t border-neutral-200 flex justify-between font-semibold text-neutral-900">
                    <span>{t('totalPerValve')}</span>
                    <span className="font-mono tabular-nums">
                      {formatInr(snapshot.packaging.totalPackagingPerValve)}
                    </span>
                  </div>
                </div>
              </Surface>

              <Surface className="p-5">
                <h3 className="text-sm font-semibold text-neutral-900 mb-3">
                  {t('monthlyExpensePool')}
                </h3>
                <div className="space-y-1.5 text-xs">
                  <div className="flex justify-between">
                    <span className="text-neutral-600">{t('electricityBill')}</span>
                    <span className="font-mono tabular-nums">{formatInr(snapshot.monthlyExpenses.electricity, 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">{t('labourSalaries')}</span>
                    <span className="font-mono tabular-nums">{formatInr(snapshot.monthlyExpenses.labour, 0)}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-neutral-600">{t('otherExpenses')}</span>
                    <span className="font-mono tabular-nums">
                      {formatInr(
                        snapshot.monthlyExpenses.maintenance +
                          snapshot.monthlyExpenses.rent +
                          snapshot.monthlyExpenses.depreciation +
                          snapshot.monthlyExpenses.other +
                          snapshot.monthlyExpenses.customTotal,
                        0
                      )}
                    </span>
                  </div>
                  <div className="pt-2 border-t border-neutral-200 flex justify-between font-semibold text-neutral-900">
                    <span>{t('totalMonthly')}</span>
                    <span className="font-mono tabular-nums">
                      {formatInr(snapshot.monthlyExpenses.totalMonthlyExpenses, 0)}
                    </span>
                  </div>
                </div>
              </Surface>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={confirmFinalize}
        title={
          lang === 'gu'
            ? 'આ ખર્ચ રિપોર્ટ ફાઇનલ અને લૉક કરવો છે?'
            : 'Finalize and lock this costing report?'
        }
        description={
          lang === 'gu'
            ? 'ફાઇનલ કર્યા પછી આ હિસાબ કાયમી સચવાશે. ભવિષ્યમાં ભાવ, BOM કે માસિક ખર્ચ બદલાય તો પણ આ રિપોર્ટ બદલાશે નહીં.'
            : 'Once finalized, this snapshot is permanently preserved for auditing and will NOT change even if raw material prices, BOMs, or expenses change later.'
        }
        confirmLabel={lang === 'gu' ? 'ફાઇનલ અને લૉક કરો' : 'Finalize & Lock'}
        onCancel={() => setConfirmFinalize(false)}
        onConfirm={() => void handleSaveSnapshot('finalized')}
      />

      <div className="mt-6 flex justify-end">
        <button
          type="button"
          onClick={() => setActiveModule('reports')}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-600 hover:text-neutral-900"
        >
          <FileText className="w-3.5 h-3.5" />
          {t('viewSavedReports')}
        </button>
      </div>
    </div>
  );
}
