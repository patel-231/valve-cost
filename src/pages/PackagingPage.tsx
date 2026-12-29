import { useMemo, useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { saveValve } from '../lib/dataService.ts';
import {
  calculateOrderPackaging,
  calculatePackagingCostPerValve,
} from '../lib/costingEngine.ts';
import { formatInr, formatNumber, toNumber } from '../lib/format.ts';
import type { ValveRecord } from '../types/models.ts';
import {
  EmptyState,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  Surface,
  TextField,
} from '../components/ui.tsx';

export function PackagingPage() {
  const { user, valves, refreshAll, notify, setActiveModule, t } = useApp();
  const [editingValve, setEditingValve] = useState<ValveRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [orderQty, setOrderQty] = useState('25');
  const [calcValveId, setCalcValveId] = useState('');

  const [cfg, setCfg] = useState({
    bagCost: 0.5,
    smallBoxCost: 12,
    valvesPerSmallBox: 20,
    masterCartonCost: 40,
    smallBoxesPerCarton: 5,
  });

  const activeCalcValve = useMemo(
    () => valves.find((v) => v.id === calcValveId) || valves[0] || null,
    [valves, calcValveId]
  );

  const orderResult = useMemo(() => {
    if (!activeCalcValve) return null;
    return calculateOrderPackaging(activeCalcValve.packagingConfig, toNumber(orderQty));
  }, [activeCalcValve, orderQty]);

  const openEdit = (v: ValveRecord) => {
    setEditingValve(v);
    setCfg({ ...v.packagingConfig });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !editingValve) return;
    setSaving(true);
    try {
      await saveValve(
        user.uid,
        {
          ...editingValve,
          packagingConfig: {
            bagCost: Math.max(0, Number(cfg.bagCost) || 0),
            smallBoxCost: Math.max(0, Number(cfg.smallBoxCost) || 0),
            valvesPerSmallBox: Math.max(1, Math.floor(Number(cfg.valvesPerSmallBox) || 1)),
            masterCartonCost: Math.max(0, Number(cfg.masterCartonCost) || 0),
            smallBoxesPerCarton: Math.max(1, Math.floor(Number(cfg.smallBoxesPerCarton) || 1)),
          },
        },
        editingValve.id
      );
      await refreshAll();
      setEditingValve(null);
      notify('Packaging configuration updated.');
    } catch {
      notify('Could not update packaging.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader title={t('titlePackaging')} subtitle={t('subPackaging')} />

      {valves.length === 0 ? (
        <Surface>
          <EmptyState
            title={t('addFirstValve')}
            description={t('subPackaging')}
            action={
              <PrimaryButton onClick={() => setActiveModule('valves')}>
                {t('navValves')}
              </PrimaryButton>
            }
          />
        </Surface>
      ) : (
        <div className="space-y-6">
          <Surface className="overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-4 py-3">{t('valveSize')}</th>
                    <th className="text-right font-medium px-4 py-3">{t('bagPerValve')}</th>
                    <th className="text-right font-medium px-4 py-3">{t('smallBoxPerValve')}</th>
                    <th className="text-right font-medium px-4 py-3">{t('cartonPerValve')}</th>
                    <th className="text-right font-medium px-4 py-3">{t('totalPerValve')}</th>
                    <th className="text-right font-medium px-4 py-3">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {valves.map((v) => {
                    const p = calculatePackagingCostPerValve(v.packagingConfig);
                    return (
                      <tr key={v.id} className="hover:bg-neutral-50">
                        <td className="px-4 py-3">
                          <div className="font-medium text-neutral-900">
                            {v.name} · {v.size}
                          </div>
                          <div className="text-xs text-neutral-500">
                            {v.packagingConfig.valvesPerSmallBox}/{t('smallBoxes')} · {v.packagingConfig.smallBoxesPerCarton} ({p.valvesPerMasterCarton}/{t('masterCartons')})
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-700">
                          {formatInr(p.bagPerValve)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-700">
                          {formatInr(p.smallBoxPerValve)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-700">
                          {formatInr(p.masterCartonPerValve)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-semibold text-emerald-700">
                          {formatInr(p.totalPackagingPerValve)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <SecondaryButton onClick={() => openEdit(v)} className="py-1 px-3 text-xs">
                            {t('edit')}
                          </SecondaryButton>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Surface>

          {/* Partial Carton Order Calculator */}
          <Surface className="p-6">
            <h2 className="text-sm font-semibold text-neutral-900">{t('orderPkgCalcTitle')}</h2>
            <p className="text-xs text-neutral-500 mt-0.5 mb-4">{t('orderPkgCalcSub')}</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-5 max-w-lg">
              <label className="block">
                <span className="block text-xs font-medium text-neutral-700 mb-1.5">{t('valveSize')}</span>
                <select
                  value={activeCalcValve?.id || ''}
                  onChange={(e) => setCalcValveId(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg"
                >
                  {valves.map((v) => (
                    <option key={v.id} value={v.id}>
                      {v.name} · {v.size}
                    </option>
                  ))}
                </select>
              </label>
              <TextField
                label={t('orderQty')}
                type="number"
                unit="valves"
                min="1"
                value={orderQty}
                onChange={setOrderQty}
              />
            </div>

            {orderResult && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                  <div className="text-xs text-neutral-500">{t('plasticBags')}</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-neutral-900 mt-0.5">
                    {formatNumber(orderResult.bagsNeeded, 0)}
                  </div>
                </div>
                <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                  <div className="text-xs text-neutral-500">{t('smallBoxes')}</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-neutral-900 mt-0.5">
                    {formatNumber(orderResult.smallBoxesNeeded, 0)}
                  </div>
                </div>
                <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                  <div className="text-xs text-neutral-500">{t('masterCartons')}</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-neutral-900 mt-0.5">
                    {formatNumber(orderResult.masterCartonsNeeded, 0)}
                  </div>
                </div>
                <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                  <div className="text-xs text-neutral-500">{t('totalCost')}</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-neutral-900 mt-0.5">
                    {formatInr(orderResult.totalCost)}
                  </div>
                </div>
                <div className="p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                  <div className="text-xs text-neutral-500">{t('costPerValve')}</div>
                  <div className="text-base font-semibold font-mono tabular-nums text-emerald-700 mt-0.5">
                    {formatInr(orderResult.costPerValve)}
                  </div>
                </div>
              </div>
            )}
          </Surface>
        </div>
      )}

      <Modal
        open={Boolean(editingValve)}
        title={`Edit Packaging · ${editingValve?.name ?? ''} ${editingValve?.size ?? ''}`}
        subtitle="Changes automatically apply to future costing calculations."
        onClose={() => setEditingValve(null)}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <TextField
            label="Level 1 · Plastic Bag Cost"
            type="number"
            unit="₹ / valve"
            step="any"
            min="0"
            value={cfg.bagCost}
            onChange={(v) => setCfg({ ...cfg, bagCost: toNumber(v) })}
          />
          <div className="grid grid-cols-2 gap-4">
            <TextField
              label="Level 2 · Small Box Cost"
              type="number"
              unit="₹ / box"
              step="any"
              min="0"
              value={cfg.smallBoxCost}
              onChange={(v) => setCfg({ ...cfg, smallBoxCost: toNumber(v) })}
            />
            <TextField
              label="Valves per Small Box"
              type="number"
              min="1"
              value={cfg.valvesPerSmallBox}
              onChange={(v) => setCfg({ ...cfg, valvesPerSmallBox: toNumber(v) })}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <TextField
              label="Level 3 · Master Carton Cost"
              type="number"
              unit="₹ / carton"
              step="any"
              min="0"
              value={cfg.masterCartonCost}
              onChange={(v) => setCfg({ ...cfg, masterCartonCost: toNumber(v) })}
            />
            <TextField
              label="Small Boxes per Carton"
              type="number"
              min="1"
              value={cfg.smallBoxesPerCarton}
              onChange={(v) => setCfg({ ...cfg, smallBoxesPerCarton: toNumber(v) })}
            />
          </div>
          <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-xs flex justify-between">
            <span className="text-neutral-500">Total Packaging Cost per Valve</span>
            <span className="font-mono font-semibold text-emerald-700">
              {formatInr(calculatePackagingCostPerValve(cfg).totalPackagingPerValve)}
            </span>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setEditingValve(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Packaging'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>
    </div>
  );
}
