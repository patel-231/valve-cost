import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { deleteComponent, saveComponent } from '../lib/dataService.ts';
import { calculateComponentMaterialLine } from '../lib/costingEngine.ts';
import {
  formatGrams,
  formatInr,
  generateShortCode,
  toNumber,
} from '../lib/format.ts';
import type { ComponentMaterialInput, ComponentRecord } from '../types/models.ts';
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

export function ComponentsPage() {
  const { user, components, materials, refreshAll, notify, setActiveModule, t } = useApp();
  const [search, setSearch] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ComponentRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ComponentRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: '',
    name: '',
    category: 'Body',
    specification: '',
    standardWeightGrams: '',
    notes: '',
    materials: [] as ComponentMaterialInput[],
  });

  const matMap = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return components;
    return components.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.specification.toLowerCase().includes(q) ||
        c.code.toLowerCase().includes(q)
    );
  }, [components, search]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      code: generateShortCode('CMP'),
      name: '',
      category: 'Body',
      specification: '',
      standardWeightGrams: '',
      notes: '',
      materials: materials[0]
        ? [
            {
              materialId: materials[0].id,
              inputWeightGrams: 0,
              finishedWeightGrams: 0,
              scrapWeightGrams: 0,
              processLossGrams: 0,
              scrapRatePerGram: 0,
              isReusableScrap: false,
            },
          ]
        : [],
    });
    setModalOpen(true);
  };

  const openEdit = (c: ComponentRecord) => {
    setEditing(c);
    setForm({
      code: c.code,
      name: c.name,
      category: c.category,
      specification: c.specification,
      standardWeightGrams: c.standardWeightGrams ? String(c.standardWeightGrams) : '',
      notes: c.notes || '',
      materials: c.materials.map((m) => ({ ...m })),
    });
    setModalOpen(true);
  };

  const addMaterialRow = () => {
    if (form.materials.length >= 10) {
      notify('Maximum 10 material rows per component.', 'info');
      return;
    }
    setForm({
      ...form,
      materials: [
        ...form.materials,
        {
          materialId: materials[0]?.id || '',
          inputWeightGrams: 0,
          finishedWeightGrams: 0,
          scrapWeightGrams: 0,
          processLossGrams: 0,
          scrapRatePerGram: 0,
          isReusableScrap: false,
        },
      ],
    });
  };

  const updateMatRow = (idx: number, patch: Partial<ComponentMaterialInput>) => {
    const next = form.materials.map((row, i) => (i === idx ? { ...row, ...patch } : row));
    setForm({ ...form, materials: next });
  };

  const removeMatRow = (idx: number) => {
    setForm({ ...form, materials: form.materials.filter((_, i) => i !== idx) });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (!form.name.trim()) return;

    const cleanMats = form.materials
      .filter((m) => m.materialId)
      .map((m) => ({
        materialId: m.materialId,
        inputWeightGrams: Math.max(0, Number(m.inputWeightGrams) || 0),
        finishedWeightGrams: Math.max(0, Number(m.finishedWeightGrams) || 0),
        scrapWeightGrams: Math.max(0, Number(m.scrapWeightGrams) || 0),
        processLossGrams: Math.max(0, Number(m.processLossGrams) || 0),
        scrapRatePerGram: Math.max(0, Number(m.scrapRatePerGram) || 0),
        isReusableScrap: Boolean(m.isReusableScrap),
      }));

    const stdWeight =
      toNumber(form.standardWeightGrams) ||
      cleanMats.reduce((s, m) => s + m.finishedWeightGrams, 0);

    setSaving(true);
    try {
      await saveComponent(
        user.uid,
        {
          code: form.code.trim() || generateShortCode('CMP'),
          name: form.name.trim(),
          category: form.category.trim() || 'General',
          specification: form.specification.trim(),
          standardWeightGrams: stdWeight,
          materials: cleanMats,
          notes: form.notes.trim(),
        },
        editing?.id
      );
      await refreshAll();
      setModalOpen(false);
      notify(editing ? 'Component updated.' : 'Component added to master list.');
    } catch {
      notify('Could not save component.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteComponent(user.uid, deleteTarget.id);
      await refreshAll();
      notify('Component deleted.');
    } catch {
      notify('Could not delete component.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('titleComponents')}
        subtitle={t('subComponents')}
        action={
          <PrimaryButton onClick={openAdd} disabled={materials.length === 0}>
            <Plus className="w-4 h-4" />
            {t('addComponent')}
          </PrimaryButton>
        }
      />

      {materials.length === 0 && (
        <Surface className="p-5 mb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="text-sm font-medium text-neutral-900">{t('addFirstMaterial')}</div>
            <p className="text-xs text-neutral-500 mt-0.5">{t('subMaterials')}</p>
          </div>
          <SecondaryButton onClick={() => setActiveModule('materials')}>
            {t('navMaterials')}
          </SecondaryButton>
        </Surface>
      )}

      <div className="mb-4 flex justify-end">
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={t('searchComponents')}
          className="w-full sm:w-64 px-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
        />
      </div>

      <Surface className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title={t('addFirstComponent')}
            description={t('subComponents')}
            action={
              materials.length > 0 ? (
                <PrimaryButton onClick={openAdd}>
                  <Plus className="w-4 h-4" />
                  {t('addFirstComponent')}
                </PrimaryButton>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                <tr>
                  <th className="text-left font-medium px-4 py-3">{t('colComponent')}</th>
                  <th className="text-left font-medium px-4 py-3">{t('colRawMaterials')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('colInputG')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('colFinishedG')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('colNetMatCost')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((c) => {
                  const totalInput = c.materials.reduce((s, m) => s + m.inputWeightGrams, 0);
                  const totalFinished = c.materials.reduce((s, m) => s + m.finishedWeightGrams, 0);
                  const netCost = c.materials.reduce((s, m) => {
                    const rate = matMap.get(m.materialId)?.ratePerGram || 0;
                    return s + calculateComponentMaterialLine(m, rate).netCost;
                  }, 0);
                  const matNames = c.materials
                    .map((m) => matMap.get(m.materialId)?.name || 'Unknown')
                    .join(', ');

                  return (
                    <tr key={c.id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-neutral-900">
                          {c.name}
                          {c.specification ? ` · ${c.specification}` : ''}
                        </div>
                        <div className="text-xs text-neutral-500">
                          {c.code} · {c.category}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-neutral-600">{matNames || '—'}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-700">
                        {formatGrams(totalInput)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-700">
                        {formatGrams(totalFinished)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-emerald-700">
                        {formatInr(netCost)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(c)}
                            aria-label="Edit component"
                            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(c)}
                            aria-label="Delete component"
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

      {/* Add / Edit Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit Component' : 'Add Component'}
        subtitle="Enter raw material weights strictly in grams (g). Labour & electricity go in Monthly Expenses."
        onClose={() => setModalOpen(false)}
        maxWidth="max-w-2xl"
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Component Name"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              placeholder="e.g. Valve Body"
              required
            />
            <TextField
              label="Size / Specification"
              value={form.specification}
              onChange={(v) => setForm({ ...form, specification: v })}
              placeholder="e.g. ½ inch"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <TextField
              label="Code"
              value={form.code}
              onChange={(v) => setForm({ ...form, code: v })}
              required
            />
            <TextField
              label="Category"
              value={form.category}
              onChange={(v) => setForm({ ...form, category: v })}
              placeholder="Body, Internal, Seal"
            />
            <TextField
              label="Std. Finished Wt."
              type="number"
              unit="g"
              step="any"
              min="0"
              value={form.standardWeightGrams}
              onChange={(v) => setForm({ ...form, standardWeightGrams: v })}
              placeholder="450"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-neutral-900">Raw Material Inputs (grams)</span>
              <SecondaryButton onClick={addMaterialRow} className="py-1 px-2.5 text-xs">
                <Plus className="w-3.5 h-3.5" />
                Add Material Row
              </SecondaryButton>
            </div>
            <div className="space-y-3">
              {form.materials.map((row, idx) => {
                const matRate = matMap.get(row.materialId)?.ratePerGram || 0;
                const calc = calculateComponentMaterialLine(row, matRate);
                const suggestedScrap = Math.max(0, row.inputWeightGrams - row.finishedWeightGrams - row.processLossGrams);
                return (
                  <div key={idx} className="p-3.5 border border-neutral-200 rounded-lg space-y-3">
                    <div className="flex items-end gap-2">
                      <div className="flex-1">
                        <SelectField
                          label="Raw Material"
                          value={row.materialId}
                          onChange={(v) => updateMatRow(idx, { materialId: v })}
                          options={materials.map((m) => ({
                            value: m.id,
                            label: `${m.name} (₹${m.ratePerGram.toFixed(4).replace(/\.?0+$/, '')}/g)`,
                          }))}
                          required
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => removeMatRow(idx)}
                        aria-label="Remove material row"
                        className="p-2 text-neutral-400 hover:text-red-600 rounded-lg hover:bg-red-50"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      <TextField
                        label="Input Wt."
                        type="number"
                        unit="g"
                        step="any"
                        min="0"
                        value={row.inputWeightGrams || ''}
                        onChange={(v) => updateMatRow(idx, { inputWeightGrams: toNumber(v) })}
                      />
                      <TextField
                        label="Finished Wt."
                        type="number"
                        unit="g"
                        step="any"
                        min="0"
                        value={row.finishedWeightGrams || ''}
                        onChange={(v) => updateMatRow(idx, { finishedWeightGrams: toNumber(v) })}
                      />
                      <TextField
                        label="Scrap Wt."
                        type="number"
                        unit="g"
                        step="any"
                        min="0"
                        value={row.scrapWeightGrams || ''}
                        onChange={(v) => updateMatRow(idx, { scrapWeightGrams: toNumber(v) })}
                        helper={
                          suggestedScrap !== row.scrapWeightGrams && row.inputWeightGrams > 0
                            ? `Diff: ${suggestedScrap.toFixed(1)} g`
                            : undefined
                        }
                      />
                      <TextField
                        label="Process Loss"
                        type="number"
                        unit="g"
                        step="any"
                        min="0"
                        value={row.processLossGrams || ''}
                        onChange={(v) => updateMatRow(idx, { processLossGrams: toNumber(v) })}
                      />
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
                      <TextField
                        label="Scrap Selling Rate"
                        type="number"
                        unit="₹/g"
                        step="any"
                        min="0"
                        value={row.scrapRatePerGram || ''}
                        onChange={(v) => updateMatRow(idx, { scrapRatePerGram: toNumber(v) })}
                        disabled={row.isReusableScrap}
                      />
                      <label className="flex items-center gap-2 text-xs text-neutral-700 pt-5">
                        <input
                          type="checkbox"
                          checked={row.isReusableScrap}
                          onChange={(e) => updateMatRow(idx, { isReusableScrap: e.target.checked })}
                          className="rounded border-neutral-300"
                        />
                        Reused scrap (do not count as sales recovery)
                      </label>
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs pt-2 border-t border-neutral-100">
                      <span className="text-neutral-500">
                        Gross <strong className="font-mono text-neutral-900">{formatInr(calc.grossCost)}</strong>
                        {' · '}Scrap recovery <strong className="font-mono text-emerald-700">−{formatInr(calc.scrapRecovery)}</strong>
                        {' · '}Net <strong className="font-mono text-neutral-900">{formatInr(calc.netCost)}</strong>
                      </span>
                      {Math.abs(calc.unreconciledGrams) > 0.01 && row.inputWeightGrams > 0 && (
                        <span className="text-amber-700 font-medium">
                          Weight gap: {calc.unreconciledGrams.toFixed(1)} g
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <TextareaField
            label="Notes"
            value={form.notes}
            onChange={(v) => setForm({ ...form, notes: v })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Component'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete component?"
        description={`Delete "${deleteTarget?.name}" from the register? Existing finalized costing reports remain intact.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
