import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { deleteScrapRecord, saveScrapRecord } from '../lib/dataService.ts';
import {
  formatGrams,
  formatInr,
  formatRatePerGram,
  generateShortCode,
  getTodayIso,
  toNumber,
} from '../lib/format.ts';
import type { ScrapDisposition, ScrapRecord } from '../types/models.ts';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  StatCell,
  Surface,
  TextField,
  TextareaField,
} from '../components/ui.tsx';

export function ScrapPage() {
  const { user, scrapRecords, materials, components, refreshAll, notify, t } = useApp();
  const [filterDisp, setFilterDisp] = useState<'all' | ScrapDisposition>('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ScrapRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ScrapRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    code: '',
    date: getTodayIso(),
    materialId: '',
    sourceComponentId: '',
    weightGrams: '',
    ratePerGram: '',
    disposition: 'generated' as ScrapDisposition,
    saleDate: '',
    amountReceived: '',
    batchRef: '',
    notes: '',
  });

  const matMap = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);
  const compMap = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);

  const filtered = useMemo(() => {
    if (filterDisp === 'all') return scrapRecords;
    return scrapRecords.filter((s) => s.disposition === filterDisp);
  }, [scrapRecords, filterDisp]);

  const stats = useMemo(() => {
    let generatedGrams = 0;
    let soldGrams = 0;
    let reusedGrams = 0;
    let totalReceived = 0;
    for (const s of scrapRecords) {
      if (s.disposition === 'generated') generatedGrams += s.weightGrams;
      if (s.disposition === 'sold') {
        soldGrams += s.weightGrams;
        totalReceived += s.amountReceived || 0;
      }
      if (s.disposition === 'reused') reusedGrams += s.weightGrams;
    }
    return { generatedGrams, soldGrams, reusedGrams, totalReceived };
  }, [scrapRecords]);

  const openAdd = () => {
    setEditing(null);
    setForm({
      code: generateShortCode('SCR'),
      date: getTodayIso(),
      materialId: materials[0]?.id || '',
      sourceComponentId: '',
      weightGrams: '',
      ratePerGram: '0.35',
      disposition: 'generated',
      saleDate: '',
      amountReceived: '',
      batchRef: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (s: ScrapRecord) => {
    setEditing(s);
    setForm({
      code: s.code,
      date: s.date,
      materialId: s.materialId,
      sourceComponentId: s.sourceComponentId || '',
      weightGrams: String(s.weightGrams),
      ratePerGram: String(s.ratePerGram),
      disposition: s.disposition,
      saleDate: s.saleDate || '',
      amountReceived: s.amountReceived ? String(s.amountReceived) : '',
      batchRef: s.batchRef || '',
      notes: s.notes || '',
    });
    setModalOpen(true);
  };

  const estValue =
    form.disposition === 'reused'
      ? 0
      : toNumber(form.weightGrams) * toNumber(form.ratePerGram);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !form.materialId) return;
    setSaving(true);
    try {
      const amt =
        form.disposition === 'sold'
          ? toNumber(form.amountReceived) || estValue
          : 0;
      await saveScrapRecord(
        user.uid,
        {
          code: form.code.trim() || generateShortCode('SCR'),
          date: form.date,
          materialId: form.materialId,
          sourceComponentId: form.sourceComponentId,
          weightGrams: toNumber(form.weightGrams),
          ratePerGram: toNumber(form.ratePerGram),
          disposition: form.disposition,
          saleDate: form.disposition === 'sold' ? form.saleDate || form.date : '',
          amountReceived: amt,
          batchRef: form.batchRef.trim(),
          notes: form.notes.trim(),
        },
        editing?.id
      );
      await refreshAll();
      setModalOpen(false);
      notify(editing ? 'Scrap entry updated.' : 'Scrap entry logged.');
    } catch {
      notify('Could not save scrap record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteScrapRecord(user.uid, deleteTarget.id);
      await refreshAll();
      notify('Scrap entry deleted.');
    } catch {
      notify('Could not delete scrap entry.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('titleScrap')}
        subtitle={t('subScrap')}
        action={
          <PrimaryButton onClick={openAdd} disabled={materials.length === 0}>
            <Plus className="w-4 h-4" />
            {t('logScrap')}
          </PrimaryButton>
        }
      />

      <Surface className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-y lg:divide-y-0 divide-neutral-200 mb-5">
        <StatCell label={t('generatedUnsold')} value={formatGrams(stats.generatedGrams)} />
        <StatCell label={t('soldScrap')} value={formatGrams(stats.soldGrams)} />
        <StatCell label={t('reusedInHouse')} value={formatGrams(stats.reusedGrams)} hint={t('zeroRevenueHint')} />
        <StatCell label={t('amountReceived')} value={formatInr(stats.totalReceived, 0)} positive />
      </Surface>

      <div className="mb-4">
        <div className="inline-flex items-center p-1 bg-neutral-200/70 rounded-lg">
          {(
            [
              { key: 'all', label: t('all') },
              { key: 'generated', label: t('generated') },
              { key: 'sold', label: t('sold') },
              { key: 'reused', label: t('reused') },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilterDisp(item.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterDisp === item.key
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      <Surface className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title="No scrap records yet"
            description="Record turning chips, cut-offs, and rejected scrap separately by raw material."
            action={
              materials.length > 0 ? (
                <PrimaryButton onClick={openAdd}>
                  <Plus className="w-4 h-4" />
                  Log First Scrap Entry
                </PrimaryButton>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                <tr>
                  <th className="text-left font-medium px-4 py-3">Date / ID</th>
                  <th className="text-left font-medium px-4 py-3">Material / Source</th>
                  <th className="text-left font-medium px-4 py-3">Status</th>
                  <th className="text-right font-medium px-4 py-3">Weight (g)</th>
                  <th className="text-right font-medium px-4 py-3">Rate (₹/g)</th>
                  <th className="text-right font-medium px-4 py-3">Value / Recd.</th>
                  <th className="text-right font-medium px-4 py-3">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((s) => {
                  const mat = matMap.get(s.materialId);
                  const comp = compMap.get(s.sourceComponentId);
                  const displayVal =
                    s.disposition === 'reused'
                      ? 0
                      : s.disposition === 'sold'
                      ? s.amountReceived
                      : s.weightGrams * s.ratePerGram;
                  return (
                    <tr key={s.id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3">
                        <div className="font-mono text-xs text-neutral-900">{s.code}</div>
                        <div className="text-xs text-neutral-500">{s.date}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-neutral-900">{mat?.name || 'Unknown'}</div>
                        <div className="text-xs text-neutral-500">
                          {comp ? comp.name : 'General production'}
                          {s.batchRef ? ` · ${s.batchRef}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-neutral-700 capitalize">{s.disposition}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-900">
                        {formatGrams(s.weightGrams)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-600">
                        {formatRatePerGram(s.ratePerGram)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-emerald-700">
                        {s.disposition === 'reused' ? 'Reused (₹0)' : formatInr(displayVal)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            aria-label="Edit scrap record"
                            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(s)}
                            aria-label="Delete scrap record"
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
        title={editing ? 'Edit Scrap Record' : 'Log Scrap Entry'}
        subtitle="Keep scrap sales separate from reused scrap for accurate profit tracking."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <TextField
              label="Scrap ID"
              value={form.code}
              onChange={(v) => setForm({ ...form, code: v })}
              required
            />
            <TextField
              label="Date"
              type="date"
              value={form.date}
              onChange={(v) => setForm({ ...form, date: v })}
              required
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <SelectField
              label="Raw Material"
              value={form.materialId}
              onChange={(v) => setForm({ ...form, materialId: v })}
              options={materials.map((m) => ({ value: m.id, label: m.name }))}
              required
            />
            <SelectField
              label="Source Component (optional)"
              value={form.sourceComponentId}
              onChange={(v) => setForm({ ...form, sourceComponentId: v })}
              placeholder="General / Mixed"
              options={components.map((c) => ({
                value: c.id,
                label: `${c.name}${c.specification ? ` · ${c.specification}` : ''}`,
              }))}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <TextField
              label="Weight"
              type="number"
              unit="g"
              step="any"
              min="0"
              value={form.weightGrams}
              onChange={(v) => setForm({ ...form, weightGrams: v })}
              required
            />
            <TextField
              label="Rate"
              type="number"
              unit="₹/g"
              step="any"
              min="0"
              value={form.ratePerGram}
              onChange={(v) => setForm({ ...form, ratePerGram: v })}
            />
            <SelectField
              label="Disposition"
              value={form.disposition}
              onChange={(v) => setForm({ ...form, disposition: v as ScrapDisposition })}
              options={[
                { value: 'generated', label: 'Generated' },
                { value: 'sold', label: 'Sold' },
                { value: 'reused', label: 'Reused' },
              ]}
            />
          </div>

          {form.disposition === 'sold' && (
            <div className="grid grid-cols-2 gap-4">
              <TextField
                label="Sale Date"
                type="date"
                value={form.saleDate}
                onChange={(v) => setForm({ ...form, saleDate: v })}
              />
              <TextField
                label="Amount Received"
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.amountReceived}
                onChange={(v) => setForm({ ...form, amountReceived: v })}
                placeholder={estValue.toFixed(2)}
              />
            </div>
          )}

          <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-xs flex justify-between">
            <span className="text-neutral-500">Calculated Scrap Value</span>
            <span className="font-mono font-semibold text-emerald-700">
              {form.disposition === 'reused' ? '₹0.00 (reused in production)' : formatInr(estValue)}
            </span>
          </div>

          <TextField
            label="Batch Reference (optional)"
            value={form.batchRef}
            onChange={(v) => setForm({ ...form, batchRef: v })}
            placeholder="e.g. BATCH-01"
          />
          <TextareaField
            label="Notes"
            value={form.notes}
            onChange={(v) => setForm({ ...form, notes: v })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Scrap Entry'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete scrap entry?"
        description="This removes the selected scrap log permanently."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
