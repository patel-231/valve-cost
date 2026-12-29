import { useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { deleteTransportRecord, saveTransportRecord } from '../lib/dataService.ts';
import { calculateTransportPerValve } from '../lib/costingEngine.ts';
import { formatInr, formatNumber, getTodayIso, toNumber } from '../lib/format.ts';
import type { TransportAllocationMethod, TransportRecord } from '../types/models.ts';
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

export function TransportPage() {
  const { user, transportRecords, refreshAll, notify, t } = useApp();
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<TransportRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TransportRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    date: getTodayIso(),
    destination: '',
    customerRef: '',
    transportCompany: '',
    totalCost: '',
    allocationMethod: 'quantity' as TransportAllocationMethod,
    shipmentQty: '',
    shipmentWeightKg: '',
    shipmentVolumeCbm: '',
    notes: '',
  });

  const openAdd = () => {
    setEditing(null);
    setForm({
      date: getTodayIso(),
      destination: '',
      customerRef: '',
      transportCompany: '',
      totalCost: '',
      allocationMethod: 'quantity',
      shipmentQty: '1000',
      shipmentWeightKg: '',
      shipmentVolumeCbm: '',
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (t: TransportRecord) => {
    setEditing(t);
    setForm({
      date: t.date,
      destination: t.destination,
      customerRef: t.customerRef || '',
      transportCompany: t.transportCompany || '',
      totalCost: String(t.totalCost),
      allocationMethod: t.allocationMethod,
      shipmentQty: String(t.shipmentQty),
      shipmentWeightKg: t.shipmentWeightKg ? String(t.shipmentWeightKg) : '',
      shipmentVolumeCbm: t.shipmentVolumeCbm ? String(t.shipmentVolumeCbm) : '',
      notes: t.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !form.destination.trim()) return;
    setSaving(true);
    try {
      await saveTransportRecord(
        user.uid,
        {
          date: form.date,
          destination: form.destination.trim(),
          customerRef: form.customerRef.trim(),
          transportCompany: form.transportCompany.trim(),
          totalCost: toNumber(form.totalCost),
          allocationMethod: form.allocationMethod,
          shipmentQty: toNumber(form.shipmentQty),
          shipmentWeightKg: toNumber(form.shipmentWeightKg),
          shipmentVolumeCbm: toNumber(form.shipmentVolumeCbm),
          notes: form.notes.trim(),
        },
        editing?.id
      );
      await refreshAll();
      setModalOpen(false);
      notify(editing ? 'Transport record updated.' : 'Transport record added.');
    } catch {
      notify('Could not save transport record.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteTransportRecord(user.uid, deleteTarget.id);
      await refreshAll();
      notify('Transport record deleted.');
    } catch {
      notify('Could not delete transport record.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const previewPerValve =
    toNumber(form.shipmentQty) > 0 ? toNumber(form.totalCost) / toNumber(form.shipmentQty) : 0;

  return (
    <div>
      <PageHeader
        title={t('titleTransport')}
        subtitle={t('subTransport')}
        action={
          <PrimaryButton onClick={openAdd}>
            <Plus className="w-4 h-4" />
            {t('addTransport')}
          </PrimaryButton>
        }
      />

      <Surface className="overflow-hidden">
        {transportRecords.length === 0 ? (
          <EmptyState
            title={t('addTransport')}
            description={t('subTransport')}
            action={
              <PrimaryButton onClick={openAdd}>
                <Plus className="w-4 h-4" />
                {t('addTransport')}
              </PrimaryButton>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                <tr>
                  <th className="text-left font-medium px-4 py-3">{t('destination')}</th>
                  <th className="text-left font-medium px-4 py-3">{t('transporterRef')}</th>
                  <th className="text-left font-medium px-4 py-3">{t('allocationMethod')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('totalFreightCost')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('qty')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('costPerValve')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {transportRecords.map((t) => {
                  const perValve = calculateTransportPerValve(t);
                  return (
                    <tr key={t.id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-neutral-900">{t.destination}</div>
                        <div className="text-xs font-mono text-neutral-500">{t.date}</div>
                      </td>
                      <td className="px-4 py-3 text-neutral-600">
                        <div>{t.transportCompany || '—'}</div>
                        {t.customerRef && <div className="text-xs text-neutral-500">{t.customerRef}</div>}
                      </td>
                      <td className="px-4 py-3 text-neutral-600 capitalize">{t.allocationMethod}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-900">
                        {formatInr(t.totalCost, 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-700">
                        {formatNumber(t.shipmentQty, 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-emerald-700">
                        {formatInr(perValve)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            aria-label="Edit transport"
                            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(t)}
                            aria-label="Delete transport"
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
        title={editing ? 'Edit Transport Record' : 'Add Transport Record'}
        subtitle="Transportation stays separate from manufacturing cost and adds to delivered cost."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <TextField
              label="Destination"
              value={form.destination}
              onChange={(v) => setForm({ ...form, destination: v })}
              placeholder="e.g. Ahmedabad or Surat"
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
            <TextField
              label="Transport Company"
              value={form.transportCompany}
              onChange={(v) => setForm({ ...form, transportCompany: v })}
            />
            <TextField
              label="Customer / Order Ref"
              value={form.customerRef}
              onChange={(v) => setForm({ ...form, customerRef: v })}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <TextField
              label="Total Freight Cost"
              type="number"
              unit="₹"
              step="any"
              min="0"
              value={form.totalCost}
              onChange={(v) => setForm({ ...form, totalCost: v })}
              required
            />
            <TextField
              label="Shipment Qty"
              type="number"
              unit="valves"
              min="1"
              value={form.shipmentQty}
              onChange={(v) => setForm({ ...form, shipmentQty: v })}
              required
            />
            <SelectField
              label="Allocation"
              value={form.allocationMethod}
              onChange={(v) => setForm({ ...form, allocationMethod: v as TransportAllocationMethod })}
              options={[
                { value: 'quantity', label: 'By Quantity' },
                { value: 'weight', label: 'By Weight' },
                { value: 'volume', label: 'By Volume' },
              ]}
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <TextField
              label="Total Weight (optional)"
              type="number"
              unit="KG"
              step="any"
              min="0"
              value={form.shipmentWeightKg}
              onChange={(v) => setForm({ ...form, shipmentWeightKg: v })}
            />
            <TextField
              label="Total Volume (optional)"
              type="number"
              unit="CBM"
              step="any"
              min="0"
              value={form.shipmentVolumeCbm}
              onChange={(v) => setForm({ ...form, shipmentVolumeCbm: v })}
            />
          </div>

          <div className="p-3 bg-neutral-50 border border-neutral-200 rounded-lg text-xs flex justify-between">
            <span className="text-neutral-500">Avg. Transport Cost per Valve (by qty)</span>
            <span className="font-mono font-semibold text-emerald-700">
              {formatInr(previewPerValve)}
            </span>
          </div>

          <TextareaField
            label="Notes"
            value={form.notes}
            onChange={(v) => setForm({ ...form, notes: v })}
          />
          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : 'Save Transport'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete transport record?"
        description={`Remove transport entry for "${deleteTarget?.destination}"?`}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
