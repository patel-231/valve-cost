import { useMemo, useState } from 'react';
import { Pencil, Plus, ShoppingCart, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import {
  addMaterialPurchase,
  deleteRawMaterial,
  saveRawMaterial,
} from '../lib/dataService.ts';
import { effectivePurchaseRatePerGram, kgToGrams, ratePerGramFromKg } from '../lib/costingEngine.ts';
import {
  formatGrams,
  formatInr,
  formatNumber,
  formatRatePerGram,
  generateShortCode,
  getTodayIso,
  toNumber,
} from '../lib/format.ts';
import type { RawMaterial } from '../types/models.ts';
import {
  ConfirmDialog,
  EmptyState,
  Modal,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  Surface,
  TextField,
  TextareaField,
} from '../components/ui.tsx';

export function RawMaterialsPage() {
  const { user, materials, purchases, refreshAll, notify, t } = useApp();
  const [tab, setTab] = useState<'materials' | 'purchases'>('materials');
  const [search, setSearch] = useState('');

  // Add/Edit material modal
  const [matModalOpen, setMatModalOpen] = useState(false);
  const [editingMat, setEditingMat] = useState<RawMaterial | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    code: '',
    name: '',
    category: 'Metal',
    grade: '',
    ratePerKg: '',
    supplierName: '',
    notes: '',
  });

  // Purchase modal
  const [purchaseMat, setPurchaseMat] = useState<RawMaterial | null>(null);
  const [pForm, setPForm] = useState({
    purchaseDate: getTodayIso(),
    quantityKg: '',
    purchaseAmount: '',
    extraExpenses: '0',
    supplierName: '',
    notes: '',
  });

  const [deleteTarget, setDeleteTarget] = useState<RawMaterial | null>(null);

  const matMap = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials]);

  const filteredMaterials = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return materials;
    return materials.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q) ||
        m.category.toLowerCase().includes(q)
    );
  }, [materials, search]);

  const openAddMaterial = () => {
    setEditingMat(null);
    setForm({
      code: generateShortCode('RM'),
      name: '',
      category: 'Metal',
      grade: '',
      ratePerKg: '',
      supplierName: '',
      notes: '',
    });
    setMatModalOpen(true);
  };

  const openEditMaterial = (m: RawMaterial) => {
    setEditingMat(m);
    setForm({
      code: m.code,
      name: m.name,
      category: m.category,
      grade: m.grade || '',
      ratePerKg: m.ratePerKg ? String(Number(m.ratePerKg.toFixed(4))) : '',
      supplierName: m.supplierName || '',
      notes: m.notes || '',
    });
    setMatModalOpen(true);
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    const cleanName = form.name.trim();
    if (!cleanName) return;

    // Duplicate check
    const dup = materials.find(
      (m) => m.nameLower === cleanName.toLowerCase() && m.id !== editingMat?.id
    );
    if (dup) {
      notify(`Material "${dup.name}" already exists.`, 'error');
      return;
    }

    const rateKg = toNumber(form.ratePerKg);
    const rateG = ratePerGramFromKg(rateKg);

    setSaving(true);
    try {
      await saveRawMaterial(
        user.uid,
        {
          code: form.code.trim() || generateShortCode('RM'),
          name: cleanName,
          category: form.category.trim() || 'Metal',
          grade: form.grade.trim(),
          ratePerKg: rateKg,
          ratePerGram: rateG,
          supplierName: form.supplierName.trim(),
          lastPurchaseDate: editingMat?.lastPurchaseDate || getTodayIso(),
          totalPurchasedGrams: editingMat?.totalPurchasedGrams || 0,
          totalPurchaseValue: editingMat?.totalPurchaseValue || 0,
          stockGrams: editingMat?.stockGrams || 0,
          notes: form.notes.trim(),
        },
        editingMat?.id
      );
      await refreshAll();
      setMatModalOpen(false);
      notify(editingMat ? 'Raw material updated.' : 'Raw material added.');
    } catch {
      notify('Could not save raw material.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openPurchaseModal = (m: RawMaterial) => {
    setPurchaseMat(m);
    setPForm({
      purchaseDate: getTodayIso(),
      quantityKg: '',
      purchaseAmount: '',
      extraExpenses: '0',
      supplierName: m.supplierName || '',
      notes: '',
    });
  };

  const previewPurchaseGrams = kgToGrams(toNumber(pForm.quantityKg));
  const previewPurchaseRate = effectivePurchaseRatePerGram(
    toNumber(pForm.quantityKg),
    toNumber(pForm.purchaseAmount),
    toNumber(pForm.extraExpenses)
  );

  const handleSavePurchase = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !purchaseMat) return;
    const qtyKg = toNumber(pForm.quantityKg);
    const amt = toNumber(pForm.purchaseAmount);
    const extra = toNumber(pForm.extraExpenses);
    if (qtyKg <= 0) {
      notify('Enter purchase quantity greater than 0 KG.', 'error');
      return;
    }

    setSaving(true);
    try {
      await addMaterialPurchase(user.uid, purchaseMat, {
        purchaseDate: pForm.purchaseDate,
        quantityKg: qtyKg,
        purchaseAmount: amt,
        extraExpenses: extra,
        supplierName: pForm.supplierName.trim(),
        notes: pForm.notes.trim(),
      });
      await refreshAll();
      setPurchaseMat(null);
      notify('Purchase logged and weighted-average rate updated.');
    } catch {
      notify('Failed to record purchase.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteRawMaterial(user.uid, deleteTarget.id);
      await refreshAll();
      notify('Raw material deleted.');
    } catch {
      notify('Could not delete raw material.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('titleMaterials')}
        subtitle={t('subMaterials')}
        action={
          <PrimaryButton onClick={openAddMaterial}>
            <Plus className="w-4 h-4" />
            {t('addMaterial')}
          </PrimaryButton>
        }
      />

      {/* Tabs + Search */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
        <div className="inline-flex items-center p-1 bg-neutral-200/70 rounded-lg w-fit">
          <button
            type="button"
            onClick={() => setTab('materials')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'materials' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {t('materialsTab')} ({materials.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('purchases')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              tab === 'purchases' ? 'bg-white text-neutral-900 shadow-xs' : 'text-neutral-600 hover:text-neutral-900'
            }`}
          >
            {t('purchaseHistoryTab')} ({purchases.length})
          </button>
        </div>

        {tab === 'materials' && (
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t('searchMaterials')}
            className="w-full sm:w-64 px-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
          />
        )}
      </div>

      {tab === 'materials' ? (
        <Surface className="overflow-hidden">
          {filteredMaterials.length === 0 ? (
            <EmptyState
              title={t('addFirstMaterial')}
              description={t('subMaterials')}
              action={
                <PrimaryButton onClick={openAddMaterial}>
                  <Plus className="w-4 h-4" />
                  {t('addFirstMaterial')}
                </PrimaryButton>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-4 py-3">{t('colMaterial')}</th>
                    <th className="text-left font-medium px-4 py-3">{t('colCategoryGrade')}</th>
                    <th className="text-right font-medium px-4 py-3">{t('colRateKg')}</th>
                    <th className="text-right font-medium px-4 py-3">{t('colRateG')}</th>
                    <th className="text-right font-medium px-4 py-3">{t('colPurchasedG')}</th>
                    <th className="text-right font-medium px-4 py-3">{t('actions')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {filteredMaterials.map((m) => (
                    <tr key={m.id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-neutral-900">{m.name}</div>
                        <div className="text-xs text-neutral-500">
                          {m.code}
                          {m.supplierName ? ` · ${m.supplierName}` : ''}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        {m.category}
                        {m.grade ? ` · ${m.grade}` : ''}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-900">
                        {formatInr(m.ratePerKg)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-emerald-700">
                        {formatRatePerGram(m.ratePerGram)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-600">
                        {formatGrams(m.totalPurchasedGrams)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openPurchaseModal(m)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-neutral-700 border border-neutral-200 rounded-md hover:bg-neutral-100 whitespace-nowrap"
                          >
                            <ShoppingCart className="w-3.5 h-3.5" />
                            {t('buyKg')}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditMaterial(m)}
                            aria-label="Edit material"
                            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(m)}
                            aria-label="Delete material"
                            className="p-1.5 rounded-md text-neutral-500 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Surface>
      ) : (
        <Surface className="overflow-hidden">
          {purchases.length === 0 ? (
            <EmptyState
              title="No purchases logged yet"
              description="Click 'Buy KG' on any material to log a supplier bill with optional freight/loading expenses."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-4 py-3">Date</th>
                    <th className="text-left font-medium px-4 py-3">Material</th>
                    <th className="text-right font-medium px-4 py-3">Qty (KG)</th>
                    <th className="text-right font-medium px-4 py-3">Grams (g)</th>
                    <th className="text-right font-medium px-4 py-3">Total Bill</th>
                    <th className="text-right font-medium px-4 py-3">Eff. Rate/g</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {purchases.map((p) => {
                    const mat = matMap.get(p.materialId);
                    return (
                      <tr key={p.id} className="hover:bg-neutral-50">
                        <td className="px-4 py-3 font-mono text-xs text-neutral-600">{p.purchaseDate}</td>
                        <td className="px-4 py-3">
                          <div className="font-medium text-neutral-900">{mat?.name || 'Deleted Material'}</div>
                          {p.supplierName && <div className="text-xs text-neutral-500">{p.supplierName}</div>}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-700">
                          {formatNumber(p.quantityKg, 2)} KG
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-600">
                          {formatGrams(p.quantityGrams)}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-900">
                          {formatInr(p.purchaseAmount + p.extraExpenses)}
                          {p.extraExpenses > 0 && (
                            <div className="text-[11px] text-neutral-500">
                              incl. {formatInr(p.extraExpenses, 0)} extra
                            </div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-emerald-700">
                          {formatRatePerGram(p.effectiveRatePerGram)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Surface>
      )}

      {/* Add / Edit Material Modal */}
      <Modal
        open={matModalOpen}
        title={editingMat ? 'Edit Raw Material' : 'Add Raw Material'}
        subtitle="Enter rate per KG — rate per gram updates automatically"
        onClose={() => setMatModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveMaterial(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Material Name"
              value={form.name}
              onChange={(v) => setForm({ ...form, name: v })}
              placeholder="e.g. Brass"
              required
            />
            <TextField
              label="Material Code"
              value={form.code}
              onChange={(v) => setForm({ ...form, code: v })}
              placeholder="RM-001"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Category"
              value={form.category}
              onChange={(v) => setForm({ ...form, category: v })}
              placeholder="Metal, Elastomer, etc."
            />
            <TextField
              label="Grade"
              value={form.grade}
              onChange={(v) => setForm({ ...form, grade: v })}
              placeholder="e.g. IS-319, SS-304"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <TextField
              label="Current Rate"
              type="number"
              unit="₹ / KG"
              step="any"
              min="0"
              value={form.ratePerKg}
              onChange={(v) => setForm({ ...form, ratePerKg: v })}
              placeholder="600"
              required
            />
            <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg">
              <div className="text-[11px] text-neutral-500">Auto Rate per Gram</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-emerald-700 mt-0.5">
                {formatRatePerGram(ratePerGramFromKg(toNumber(form.ratePerKg)))}
              </div>
            </div>
          </div>
          <TextField
            label="Supplier Name (optional)"
            value={form.supplierName}
            onChange={(v) => setForm({ ...form, supplierName: v })}
            placeholder="Supplier company"
          />
          <TextareaField
            label="Notes"
            value={form.notes}
            onChange={(v) => setForm({ ...form, notes: v })}
            placeholder="Optional notes"
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setMatModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : editingMat ? 'Save Changes' : 'Add Material'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      {/* Buy KG Purchase Modal */}
      <Modal
        open={Boolean(purchaseMat)}
        title={`Record Purchase · ${purchaseMat?.name ?? ''}`}
        subtitle="Automatically converts KG to grams and updates weighted-average rate"
        onClose={() => setPurchaseMat(null)}
      >
        <form onSubmit={(e) => void handleSavePurchase(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Purchase Date"
              type="date"
              value={pForm.purchaseDate}
              onChange={(v) => setPForm({ ...pForm, purchaseDate: v })}
              required
            />
            <TextField
              label="Quantity Purchased"
              type="number"
              unit="KG"
              step="any"
              min="0.001"
              value={pForm.quantityKg}
              onChange={(v) => setPForm({ ...pForm, quantityKg: v })}
              placeholder="100"
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Purchase Amount"
              type="number"
              unit="₹"
              step="any"
              min="0"
              value={pForm.purchaseAmount}
              onChange={(v) => setPForm({ ...pForm, purchaseAmount: v })}
              placeholder="60000"
              required
            />
            <TextField
              label="Freight / Loading Expenses"
              type="number"
              unit="₹"
              step="any"
              min="0"
              value={pForm.extraExpenses}
              onChange={(v) => setPForm({ ...pForm, extraExpenses: v })}
              placeholder="0"
            />
          </div>

          <div className="p-3.5 bg-neutral-50 border border-neutral-200 rounded-lg grid grid-cols-2 gap-4">
            <div>
              <div className="text-xs text-neutral-500">Converted Weight</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-neutral-900 mt-0.5">
                {formatGrams(previewPurchaseGrams)}
              </div>
            </div>
            <div>
              <div className="text-xs text-neutral-500">Effective Rate per Gram</div>
              <div className="text-sm font-semibold font-mono tabular-nums text-emerald-700 mt-0.5">
                {formatRatePerGram(previewPurchaseRate)}
              </div>
            </div>
          </div>

          <TextField
            label="Supplier Name"
            value={pForm.supplierName}
            onChange={(v) => setPForm({ ...pForm, supplierName: v })}
          />
          <TextareaField
            label="Notes"
            value={pForm.notes}
            onChange={(v) => setPForm({ ...pForm, notes: v })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setPurchaseMat(null)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Purchase'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete raw material?"
        description={`Remove "${deleteTarget?.name}" from the master register? Existing finalized costing reports stay unchanged.`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
