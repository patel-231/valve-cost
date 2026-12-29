import { useMemo, useState } from 'react';
import { Calculator, Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { deleteValve, saveValve } from '../lib/dataService.ts';
import {
  calculateComponentMaterialLine,
  calculatePackagingCostPerValve,
} from '../lib/costingEngine.ts';
import { formatInr, generateShortCode, getTodayIso, toNumber } from '../lib/format.ts';
import type { BomItem, PackagingConfig, ValveRecord, ValveStatus } from '../types/models.ts';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  Surface,
  TextField,
  TextareaField,
} from '../components/ui.tsx';

const DEFAULT_PKG: PackagingConfig = {
  bagCost: 0.5,
  smallBoxCost: 12,
  valvesPerSmallBox: 20,
  masterCartonCost: 40,
  smallBoxesPerCarton: 5,
};

export function ValvesPage() {
  const {
    user,
    valves,
    components,
    materials,
    refreshAll,
    notify,
    setSelectedCostingValveId,
    setActiveModule,
    t,
  } = useApp();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ValveRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ValveRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: '',
    name: '',
    model: '',
    size: '',
    status: 'active' as ValveStatus,
    bomEffectiveDate: getTodayIso(),
    revisionNote: '',
    machineHoursPerValve: '0.05',
    weightGramsPerValve: '',
    notes: '',
    bomItems: [] as BomItem[],
    packagingConfig: { ...DEFAULT_PKG },
  });

  const compMap = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);
  const matMap = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      code: generateShortCode('VLV'),
      name: '',
      model: '',
      size: '',
      status: 'active',
      bomEffectiveDate: getTodayIso(),
      revisionNote: '',
      machineHoursPerValve: '0.05',
      weightGramsPerValve: '',
      notes: '',
      bomItems: components[0] ? [{ componentId: components[0].id, quantity: 1 }] : [],
      packagingConfig: { ...DEFAULT_PKG },
    });
    setModalOpen(true);
  };

  const openEdit = (v: ValveRecord) => {
    setEditing(v);
    setForm({
      code: v.code,
      name: v.name,
      model: v.model,
      size: v.size,
      status: v.status,
      bomEffectiveDate: v.bomEffectiveDate || getTodayIso(),
      revisionNote: '',
      machineHoursPerValve: String(v.machineHoursPerValve || 0),
      weightGramsPerValve: v.weightGramsPerValve ? String(v.weightGramsPerValve) : '',
      notes: v.notes || '',
      bomItems: v.bomItems.map((b) => ({ ...b })),
      packagingConfig: { ...v.packagingConfig },
    });
    setModalOpen(true);
  };

  const addBomRow = () => {
    if (form.bomItems.length >= 30) return;
    setForm({
      ...form,
      bomItems: [...form.bomItems, { componentId: components[0]?.id || '', quantity: 1 }],
    });
  };

  const updateBomRow = (idx: number, patch: Partial<BomItem>) => {
    setForm({
      ...form,
      bomItems: form.bomItems.map((row, i) => (i === idx ? { ...row, ...patch } : row)),
    });
  };

  const removeBomRow = (idx: number) => {
    setForm({ ...form, bomItems: form.bomItems.filter((_, i) => i !== idx) });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !form.name.trim() || !form.size.trim()) return;

    const cleanBom = form.bomItems
      .filter((b) => b.componentId && b.quantity > 0)
      .map((b) => ({ componentId: b.componentId, quantity: Number(b.quantity) || 1 }));

    // Track BOM revision automatically if items changed
    let bomRevision = editing?.bomRevision || 1;
    let bomHistory = editing?.bomHistory ? [...editing.bomHistory] : [];
    if (editing) {
      const prevSig = JSON.stringify(editing.bomItems);
      const nextSig = JSON.stringify(cleanBom);
      if (prevSig !== nextSig) {
        bomHistory = [
          ...bomHistory.slice(-9),
          {
            revision: editing.bomRevision,
            effectiveDate: editing.bomEffectiveDate,
            items: editing.bomItems,
            note: form.revisionNote.trim() || 'Previous BOM revision',
          },
        ];
        bomRevision = editing.bomRevision + 1;
      }
    }

    const derivedWt =
      toNumber(form.weightGramsPerValve) ||
      cleanBom.reduce((s, b) => s + (compMap.get(b.componentId)?.standardWeightGrams || 0) * b.quantity, 0);

    setSaving(true);
    try {
      await saveValve(
        user.uid,
        {
          code: form.code.trim() || generateShortCode('VLV'),
          name: form.name.trim(),
          model: form.model.trim() || 'Standard',
          size: form.size.trim(),
          status: form.status,
          bomRevision,
          bomEffectiveDate: form.bomEffectiveDate,
          bomItems: cleanBom,
          bomHistory,
          packagingConfig: {
            bagCost: Math.max(0, Number(form.packagingConfig.bagCost) || 0),
            smallBoxCost: Math.max(0, Number(form.packagingConfig.smallBoxCost) || 0),
            valvesPerSmallBox: Math.max(1, Math.floor(Number(form.packagingConfig.valvesPerSmallBox) || 1)),
            masterCartonCost: Math.max(0, Number(form.packagingConfig.masterCartonCost) || 0),
            smallBoxesPerCarton: Math.max(1, Math.floor(Number(form.packagingConfig.smallBoxesPerCarton) || 1)),
          },
          machineHoursPerValve: Math.max(0, toNumber(form.machineHoursPerValve)),
          weightGramsPerValve: Math.max(0, derivedWt),
          notes: form.notes.trim(),
        },
        editing?.id
      );
      await refreshAll();
      setModalOpen(false);
      notify(editing ? 'Valve & BOM updated.' : 'Valve model added.');
    } catch {
      notify('Could not save valve.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteValve(user.uid, deleteTarget.id);
      await refreshAll();
      notify('Valve deleted.');
    } catch {
      notify('Could not delete valve.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const computeBomNetCost = (v: ValveRecord) =>
    v.bomItems.reduce((sum, item) => {
      const comp = compMap.get(item.componentId);
      if (!comp) return sum;
      const unitNet = comp.materials.reduce((ms, m) => {
        const rate = matMap.get(m.materialId)?.ratePerGram || 0;
        return ms + calculateComponentMaterialLine(m, rate).netCost;
      }, 0);
      return sum + unitNet * item.quantity;
    }, 0);

  return (
    <div>
      <PageHeader
        title={t('titleValves')}
        subtitle={t('subValves')}
        action={
          <PrimaryButton onClick={openAdd}>
            <Plus className="w-4 h-4" />
            {t('addValveModel')}
          </PrimaryButton>
        }
      />

      <Surface className="overflow-hidden">
        {valves.length === 0 ? (
          <EmptyState
            title={t('addFirstValve')}
            description={t('subValves')}
            action={
              <PrimaryButton onClick={openAdd}>
                <Plus className="w-4 h-4" />
                {t('addFirstValve')}
              </PrimaryButton>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                <tr>
                  <th className="text-left font-medium px-4 py-3">{t('colValveModelSize')}</th>
                  <th className="text-left font-medium px-4 py-3">{t('colBom')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('colNetMatCost')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('colPackaging')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('colMachineHrs')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {valves.map((v) => {
                  const pkg = calculatePackagingCostPerValve(v.packagingConfig);
                  return (
                    <tr key={v.id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-neutral-900">
                          {v.name} · {v.size}
                        </div>
                        <div className="text-xs text-neutral-500">
                          {v.code} · {v.model} · {v.status === 'active' ? 'Active' : 'Inactive'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {v.bomItems.length} parts · Rev {v.bomRevision}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-900">
                        {formatInr(computeBomNetCost(v))}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-600">
                        {formatInr(pkg.totalPackagingPerValve)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-600">
                        {v.machineHoursPerValve} h
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedCostingValveId(v.id);
                              setActiveModule('costing');
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-md hover:bg-neutral-100 whitespace-nowrap"
                          >
                            <Calculator className="w-3.5 h-3.5" />
                            {t('costBtn')}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEdit(v)}
                            aria-label="Edit valve"
                            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(v)}
                            aria-label="Delete valve"
                            className="p-1.5 rounded-md text-neutral-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Surface>

      <Modal
        open={modalOpen}
        title={editing ? `Edit Valve · Rev ${editing.bomRevision}` : 'Add Valve & BOM'}
        subtitle="Changing BOM items automatically creates a new revision without affecting old finalized reports."
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Valve Name"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              placeholder="e.g. Brass Valve"
              required
            />
            <TextField
              label="Valve Size"
              value={form.size}
              onChange={(v) => setForm({ ...form, size: v })}
              placeholder="e.g. ½ inch"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <TextField
              label="Model"
              value={form.model}
              onChange={(v) => setForm({ ...form, model: v })}
              placeholder="e.g. BV-Classic"
            />
            <TextField
              label="Product Code"
              value={form.code}
              onChange={(v) => setForm({ ...form, code: v })}
              required
            />
            <SelectField
              label="Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v as ValveStatus })}
              options={[
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <TextField
              label="Machine Time / Valve"
              type="number"
              unit="hrs"
              step="any"
              min="0"
              value={form.machineHoursPerValve}
              onChange={(v) => setForm({ ...form, machineHoursPerValve: v })}
              helper="Used for hourly overhead"
            />
            <TextField
              label="Finished Valve Weight"
              type="number"
              unit="g"
              step="any"
              min="0"
              value={form.weightGramsPerValve}
              onChange={(v) => setForm({ ...form, weightGramsPerValve: v })}
              helper="Auto-summed if blank"
            />
            <TextField
              label="BOM Effective Date"
              type="date"
              value={form.bomEffectiveDate}
              onChange={(v) => setForm({ ...form, bomEffectiveDate: v })}
            />
          </div>

          {/* BOM Items */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-neutral-900">Bill of Materials (Components per 1 Valve)</span>
              <SecondaryButton onClick={addBomRow} className="py-1 px-2.5 text-xs" disabled={components.length === 0}>
                <Plus className="w-3.5 h-3.5" />
                Add Component
              </SecondaryButton>
            </div>
            {components.length === 0 ? (
              <p className="text-xs text-neutral-500 p-3 bg-neutral-50 rounded-lg border border-neutral-200">
                Add components in the Component Register first, then link them here.
              </p>
            ) : (
              <div className="space-y-2">
                {form.bomItems.map((row, idx) => (
                  <div key={idx} className="flex items-end gap-2">
                    <div className="flex-1">
                      <SelectField
                        label={idx === 0 ? 'Component' : ''}
                        value={row.componentId}
                        onChange={(v) => updateBomRow(idx, { componentId: v })}
                        options={components.map((c) => ({
                          value: c.id,
                          label: `${c.name}${c.specification ? ` · ${c.specification}` : ''}`,
                        }))}
                      />
                    </div>
                    <div className="w-28">
                      <TextField
                        label={idx === 0 ? 'Qty' : ''}
                        type="number"
                        min="1"
                        step="any"
                        value={row.quantity}
                        onChange={(v) => updateBomRow(idx, { quantity: toNumber(v) })}
                      />
                    </div>
                    <button
                      type="button"
                      onClick={() => removeBomRow(idx)}
                      aria-label="Remove component row"
                      className="p-2 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 3-level packaging */}
          <div className="pt-3 border-t border-neutral-200">
            <div className="text-xs font-semibold text-neutral-900 mb-3">
              Packaging (auto-total: {formatInr(calculatePackagingCostPerValve(form.packagingConfig).totalPackagingPerValve)} / valve)
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <TextField
                label="Plastic Bag"
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.packagingConfig.bagCost}
                onChange={(v) =>
                  setForm({
                    ...form,
                    packagingConfig: { ...form.packagingConfig, bagCost: toNumber(v) },
                  })
                }
              />
              <TextField
                label="Small Box"
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.packagingConfig.smallBoxCost}
                onChange={(v) =>
                  setForm({
                    ...form,
                    packagingConfig: { ...form.packagingConfig, smallBoxCost: toNumber(v) },
                  })
                }
              />
              <TextField
                label="Valves/Box"
                type="number"
                min="1"
                value={form.packagingConfig.valvesPerSmallBox}
                onChange={(v) =>
                  setForm({
                    ...form,
                    packagingConfig: { ...form.packagingConfig, valvesPerSmallBox: toNumber(v) },
                  })
                }
              />
              <TextField
                label="Master Carton"
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.packagingConfig.masterCartonCost}
                onChange={(v) =>
                  setForm({
                    ...form,
                    packagingConfig: { ...form.packagingConfig, masterCartonCost: toNumber(v) },
                  })
                }
              />
              <TextField
                label="Boxes/Carton"
                type="number"
                min="1"
                value={form.packagingConfig.smallBoxesPerCarton}
                onChange={(v) =>
                  setForm({
                    ...form,
                    packagingConfig: { ...form.packagingConfig, smallBoxesPerCarton: toNumber(v) },
                  })
                }
              />
            </div>
          </div>

          {editing && (
            <TextField
              label="Revision Note (if changing BOM)"
              value={form.revisionNote}
              onChange={(v) => setForm({ ...form, revisionNote: v })}
              placeholder="Optional reason for BOM update"
            />
          )}

          <TextareaField
            label="Notes"
            value={form.notes}
            onChange={(v) => setForm({ ...form, notes: v })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Valve'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete valve model?"
        description={`Remove "${deleteTarget?.name} ${deleteTarget?.size}"? Historical finalized costing reports remain untouched.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
