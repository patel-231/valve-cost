import { useMemo, useState } from 'react';
import { Lock, Printer, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { deleteDraftCostingRecord } from '../lib/dataService.ts';
import { formatGrams, formatInr, formatMonthLabel, formatRatePerGram } from '../lib/format.ts';
import type { CostingRecord } from '../types/models.ts';
import {
  ConfirmDialog,
  EmptyState,
  PageHeader,
  PrimaryButton,
  Surface,
} from '../components/ui.tsx';

export function ReportsPage() {
  const {
    user,
    settings,
    costingRecords,
    selectedReportId,
    setSelectedReportId,
    setActiveModule,
    refreshAll,
    notify,
    lang,
    t,
  } = useApp();
  const [deleteTarget, setDeleteTarget] = useState<CostingRecord | null>(null);

  const activeReport = useMemo(() => {
    if (selectedReportId) {
      const found = costingRecords.find((r) => r.id === selectedReportId);
      if (found) return found;
    }
    return costingRecords[0] || null;
  }, [costingRecords, selectedReportId]);

  const handleDeleteDraft = async () => {
    if (!user || !deleteTarget || deleteTarget.status === 'finalized') return;
    try {
      await deleteDraftCostingRecord(user.uid, deleteTarget.id);
      await refreshAll();
      if (selectedReportId === deleteTarget.id) setSelectedReportId('');
      notify(lang === 'gu' ? 'ડ્રાફ્ટ રિપોર્ટ કાઢી નાખ્યો.' : 'Draft costing deleted.');
    } catch {
      notify(lang === 'gu' ? 'ડ્રાફ્ટ કાઢી શકાયો નથી.' : 'Could not delete draft.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('titleReports')}
        subtitle={t('subReports')}
        action={
          activeReport && (
            <PrimaryButton onClick={() => window.print()}>
              <Printer className="w-4 h-4" />
              {t('printPdf')}
            </PrimaryButton>
          )
        }
      />

      {costingRecords.length === 0 ? (
        <Surface>
          <EmptyState
            title={
              lang === 'gu' ? 'હજુ કોઈ સેવ કરેલો રિપોર્ટ નથી' : 'No saved costing reports yet'
            }
            description={
              lang === 'gu'
                ? 'ડ્રાફ્ટ સેવ કરવા અથવા લૉક થયેલો રિપોર્ટ બનાવવા અંતિમ ખર્ચ ગણતરી ખોલો.'
                : 'Open the Final Costing Calculator to save a draft or finalize a locked historical costing report.'
            }
            action={
              <PrimaryButton onClick={() => setActiveModule('costing')}>
                {t('openFinalCosting')}
              </PrimaryButton>
            }
          />
        </Surface>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Sidebar list of saved reports */}
          <Surface className="lg:col-span-4 overflow-hidden h-fit no-print">
            <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-200 text-xs font-medium text-neutral-500">
              {t('savedSnapshots')} ({costingRecords.length})
            </div>
            <div className="divide-y divide-neutral-100 max-h-[70vh] overflow-y-auto">
              {costingRecords.map((r) => {
                const selected = activeReport?.id === r.id;
                return (
                  <div
                    key={r.id}
                    onClick={() => setSelectedReportId(r.id)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') setSelectedReportId(r.id);
                    }}
                    className={`px-4 py-3 flex items-center justify-between gap-2 transition-colors ${
                      selected ? 'bg-neutral-900 text-white' : 'hover:bg-neutral-50 text-neutral-900'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium truncate">
                        {r.snapshot.valveName} · {r.snapshot.valveSize}
                      </div>
                      <div className={`text-xs ${selected ? 'text-neutral-300' : 'text-neutral-500'}`}>
                        {formatMonthLabel(r.monthKey)} ·{' '}
                        {r.status === 'finalized' ? t('finalizedLocked') : t('draftLabel')}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className={`text-xs font-mono tabular-nums font-semibold ${selected ? 'text-emerald-300' : 'text-neutral-900'}`}>
                        {formatInr(r.snapshot.netManufacturingCost)}
                      </span>
                      {r.status === 'finalized' ? (
                        <Lock className="w-3.5 h-3.5 text-neutral-400" />
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeleteTarget(r);
                          }}
                          aria-label={t('delete')}
                          className="p-1 rounded hover:bg-red-500/20"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </Surface>

          {/* Printable A4 Report Sheet */}
          {activeReport && (
            <div className="lg:col-span-8 print-full">
              <div className="bg-white border border-neutral-200 rounded-xl p-6 sm:p-8 print-full">
                {/* Report Header */}
                <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-neutral-200">
                  <div>
                    <div className="text-lg font-semibold text-neutral-900">
                      {settings?.factoryName || 'My Valve Factory'}
                    </div>
                    {settings?.address && (
                      <div className="text-xs text-neutral-500 mt-0.5">{settings.address}</div>
                    )}
                    {settings?.gstNumber && (
                      <div className="text-xs font-mono text-neutral-500 mt-0.5">
                        GSTIN: {settings.gstNumber}
                      </div>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-xs font-semibold text-neutral-900">
                      {t('titleReports')}
                    </div>
                    <div className="text-xs text-neutral-500 mt-0.5">
                      {activeReport.status === 'finalized' ? t('finalizedLocked') : t('draftLabel')}
                    </div>
                    <div className="text-xs font-mono text-neutral-500 mt-0.5">
                      {formatMonthLabel(activeReport.monthKey)}
                    </div>
                  </div>
                </div>

                {/* Product Details */}
                <div className="py-4 border-b border-neutral-200 grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
                  <div>
                    <div className="text-neutral-500">{t('valveName')}</div>
                    <div className="font-semibold text-neutral-900 mt-0.5">
                      {activeReport.snapshot.valveName}
                    </div>
                  </div>
                  <div>
                    <div className="text-neutral-500">{t('valveModel')}</div>
                    <div className="font-semibold text-neutral-900 mt-0.5">
                      {activeReport.snapshot.valveModel}
                    </div>
                  </div>
                  <div>
                    <div className="text-neutral-500">{t('valveSize')}</div>
                    <div className="font-semibold text-neutral-900 mt-0.5">
                      {activeReport.snapshot.valveSize}
                    </div>
                  </div>
                  <div>
                    <div className="text-neutral-500">{t('productCode')} / BOM</div>
                    <div className="font-mono font-semibold text-neutral-900 mt-0.5">
                      {activeReport.snapshot.valveCode} · Rev {activeReport.snapshot.bomRevision}
                    </div>
                  </div>
                </div>

                {/* Material Cost Table */}
                <div className="py-5 border-b border-neutral-200">
                  <h3 className="text-xs font-semibold text-neutral-900 mb-3">
                    {t('reportSection1')}
                  </h3>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs">
                      <thead className="border-b border-neutral-200 text-neutral-500">
                        <tr>
                          <th className="text-left font-medium py-2 pr-3">{t('colComponent')}</th>
                          <th className="text-left font-medium py-2 pr-3">{t('colMaterial')}</th>
                          <th className="text-right font-medium py-2 px-2">{t('qty')}</th>
                          <th className="text-right font-medium py-2 px-2">{t('colInputG')}</th>
                          <th className="text-right font-medium py-2 px-2">{t('colRateG')}</th>
                          <th className="text-right font-medium py-2 px-2">{t('grossMaterialCost')}</th>
                          <th className="text-right font-medium py-2 px-2">{t('scrapRecovery')}</th>
                          <th className="text-right font-medium py-2 pl-2">{t('colNetMatCost')}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-neutral-100">
                        {activeReport.snapshot.componentLines.map((line) => (
                          <tr key={line.componentId}>
                            <td className="py-2 pr-3 font-medium text-neutral-900">
                              {line.componentName}
                              {line.specification ? ` (${line.specification})` : ''}
                            </td>
                            <td className="py-2 pr-3 text-neutral-600">
                              {line.materialLines.map((m) => m.materialName).join(', ')}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">
                              {line.qtyPerValve}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">
                              {formatGrams(
                                line.materialLines.reduce((s, m) => s + m.inputWeightGrams, 0) *
                                  line.qtyPerValve
                              )}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-neutral-600">
                              {line.materialLines.length === 1
                                ? formatRatePerGram(line.materialLines[0].ratePerGram)
                                : lang === 'gu'
                                ? 'મિશ્ર'
                                : 'Multi'}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums">
                              {formatInr(line.lineGrossCost)}
                            </td>
                            <td className="py-2 px-2 text-right font-mono tabular-nums text-emerald-700">
                              −{formatInr(line.lineScrapRecovery)}
                            </td>
                            <td className="py-2 pl-2 text-right font-mono tabular-nums font-medium">
                              {formatInr(line.lineNetCost)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Factory Expenses & Packaging */}
                <div className="py-5 border-b border-neutral-200 grid grid-cols-1 sm:grid-cols-2 gap-6 text-xs">
                  <div>
                    <h3 className="font-semibold text-neutral-900 mb-2">
                      {t('reportSection2')}
                    </h3>
                    <div className="space-y-1">
                      <div className="flex justify-between"><span className="text-neutral-600">{t('electricityBill')}</span><span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.monthlyExpenses.electricity, 0)}</span></div>
                      <div className="flex justify-between"><span className="text-neutral-600">{t('labourSalaries')}</span><span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.monthlyExpenses.labour, 0)}</span></div>
                      <div className="flex justify-between"><span className="text-neutral-600">{t('machineMaintenance')}</span><span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.monthlyExpenses.maintenance, 0)}</span></div>
                      <div className="flex justify-between"><span className="text-neutral-600">{t('factoryRent')}</span><span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.monthlyExpenses.rent, 0)}</span></div>
                      <div className="flex justify-between"><span className="text-neutral-600">{t('machineDepreciation')}</span><span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.monthlyExpenses.depreciation, 0)}</span></div>
                      <div className="flex justify-between"><span className="text-neutral-600">{t('otherExpenses')}</span><span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.monthlyExpenses.other + activeReport.snapshot.monthlyExpenses.customTotal, 0)}</span></div>
                      <div className="flex justify-between pt-1.5 border-t border-neutral-200 font-semibold">
                        <span>
                          {t('factoryOverhead')} (
                          {activeReport.allocationMethod === 'hourly'
                            ? lang === 'gu'
                              ? 'કલાક પ્રમાણે'
                              : 'hourly'
                            : lang === 'gu'
                            ? 'સાદો દર'
                            : 'simple'}
                          )
                        </span>
                        <span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.factoryExpenseAllocated)} / {lang === 'gu' ? 'વાલ્વ' : 'valve'}</span>
                      </div>
                    </div>
                  </div>
                  <div>
                    <h3 className="font-semibold text-neutral-900 mb-2">{t('reportSection3')}</h3>
                    <div className="space-y-1">
                      <div className="flex justify-between"><span className="text-neutral-600">{t('bagPerValve')}</span><span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.packaging.bagPerValve)}</span></div>
                      <div className="flex justify-between"><span className="text-neutral-600">{t('smallBoxPerValve')} ({activeReport.snapshot.packaging.valvesPerSmallBox})</span><span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.packaging.smallBoxPerValve)}</span></div>
                      <div className="flex justify-between"><span className="text-neutral-600">{t('cartonPerValve')} ({activeReport.snapshot.packaging.smallBoxesPerCarton})</span><span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.packaging.masterCartonPerValve)}</span></div>
                      <div className="flex justify-between pt-1.5 border-t border-neutral-200 font-semibold">
                        <span>{t('totalPerValve')}</span>
                        <span className="font-mono tabular-nums">{formatInr(activeReport.snapshot.packaging.totalPackagingPerValve)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Final Cost Summary */}
                <div className="pt-5 text-sm space-y-1.5 max-w-md ml-auto">
                  <div className="flex justify-between gap-3"><span className="text-neutral-600">{t('grossMaterialCost')}</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.grossComponentMaterialCost)}</span></div>
                  <div className="flex justify-between gap-3"><span className="text-neutral-600">{t('factoryOverhead')}</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.factoryExpenseAllocated)}</span></div>
                  <div className="flex justify-between gap-3"><span className="text-neutral-600">{t('colPackaging')}</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.packaging.totalPackagingPerValve)}</span></div>
                  <div className="flex justify-between gap-3 font-medium pt-1 border-t border-neutral-200"><span>{t('grossMfgCost')}</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.grossManufacturingCost)}</span></div>
                  <div className="flex justify-between gap-3 text-emerald-700"><span>{t('scrapRecovery')}</span><span className="font-mono tabular-nums shrink-0">−{formatInr(activeReport.snapshot.scrapRecovery)}</span></div>
                  <div className="flex justify-between gap-3 font-semibold text-base pt-1 border-t border-neutral-200"><span>{t('netMfgCost')}</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.netManufacturingCost)}</span></div>
                  <div className="flex justify-between gap-3"><span className="text-neutral-600">{t('transportLabel')} ({activeReport.snapshot.transportDestination})</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.transportCostPerValve)}</span></div>
                  <div className="flex justify-between gap-3 font-semibold pt-1 border-t border-neutral-200"><span>{t('deliveredCost')}</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.deliveredCost)}</span></div>
                  <div className="flex justify-between gap-3"><span className="text-neutral-600">{t('profitLabel')} ({activeReport.profitPercent}%)</span><span className="font-mono tabular-nums text-emerald-700 shrink-0">+{formatInr(activeReport.snapshot.profitAmount)}</span></div>
                  <div className="flex justify-between gap-3 font-semibold text-base pt-2 border-t-2 border-neutral-900"><span>{t('suggestedSellingPrice')}</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.suggestedSellingPrice)}</span></div>
                  <div className="flex justify-between gap-3 text-xs text-neutral-500"><span>GST ({activeReport.gstPercent}%) · {t('gstSeparate')}</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.gstAmount)}</span></div>
                  <div className="flex justify-between gap-3 text-xs font-medium text-neutral-900"><span>{t('quotationTotal')}</span><span className="font-mono tabular-nums shrink-0">{formatInr(activeReport.snapshot.quotationPriceWithGst)}</span></div>
                </div>

                {activeReport.manualOverrideReason && (
                  <div className="mt-5 pt-4 border-t border-neutral-200 text-xs text-neutral-600">
                    <strong className="text-neutral-900">{t('overrideReason')}:</strong> {activeReport.manualOverrideReason}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={lang === 'gu' ? 'ડ્રાફ્ટ રિપોર્ટ કાઢી નાખવો છે?' : 'Delete draft report?'}
        description={
          lang === 'gu'
            ? 'ફાઇનલ થયેલા રિપોર્ટ કાઢી શકાતા નથી. આ ફક્ત પસંદ કરેલ ડ્રાફ્ટ કાઢી નાખશે.'
            : 'Finalized reports cannot be deleted. This removes the selected draft estimate.'
        }
        confirmLabel={t('delete')}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDeleteDraft()}
      />
    </div>
  );
}
