import { useMemo, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { deleteProductionRecord, saveProductionRecord } from '../lib/dataService.ts';
import { calculateOperatingHours } from '../lib/costingEngine.ts';
import { formatNumber, getCurrentMonthKey, getTodayIso, toNumber } from '../lib/format.ts';
import type { ProductionRecord, ProductionRecordType } from '../types/models.ts';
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

export function ProductionPage() {
  const { user, productionRecords, components, valves, refreshAll, notify, t } = useApp();
  const [filterType, setFilterType] = useState<'all' | ProductionRecordType>('all');
  const [filterMonth, setFilterMonth] = useState<string>(getCurrentMonthKey());
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ProductionRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductionRecord | null>(null);
  const [saving, setSaving] = useState(false);

  const [form, setForm] = useState({
    recordType: 'assembled' as ProductionRecordType,
    date: getTodayIso(),
    machineName: '',
    componentId: '',
    valveId: '',
    startTime: '08:00',
    endTime: '16:30',
    breakMinutes: '30',
    manualHours: '',
    totalQty: '',
    rejectedQty: '0',
    remarks: '',
  });

  const compMap = useMemo(() => new Map(components.map((c) => [c.id, c])), [components]);
  const valveMap = useMemo(() => new Map(valves.map((v) => [v.id, v])), [valves]);

  const filtered = useMemo(() => {
    return productionRecords.filter((r) => {
      if (filterMonth && r.monthKey !== filterMonth) return false;
      if (filterType !== 'all' && r.recordType !== filterType) return false;
      return true;
    });
  }, [productionRecords, filterMonth, filterType]);

  const autoHours = calculateOperatingHours(
    form.startTime,
    form.endTime,
    toNumber(form.breakMinutes)
  );
  const effectiveHours = form.manualHours !== '' ? toNumber(form.manualHours) : autoHours;
  const totalQ = toNumber(form.totalQty);
  const rejQ = Math.min(totalQ, toNumber(form.rejectedQty));
  const saleableQ = Math.max(0, totalQ - rejQ);

  const openAdd = () => {
    setEditing(null);
    setForm({
      recordType: 'assembled',
      date: getTodayIso(),
      machineName: '',
      componentId: components[0]?.id || '',
      valveId: valves[0]?.id || '',
      startTime: '08:00',
      endTime: '16:30',
      breakMinutes: '30',
      manualHours: '',
      totalQty: '',
      rejectedQty: '0',
      remarks: '',
    });
    setModalOpen(true);
  };

  const openEdit = (r: ProductionRecord) => {
    setEditing(r);
    const calc = calculateOperatingHours(r.startTime, r.endTime, r.breakMinutes);
    setForm({
      recordType: r.recordType,
      date: r.date,
      machineName: r.machineName,
      componentId: r.componentId || '',
      valveId: r.valveId || '',
      startTime: r.startTime,
      endTime: r.endTime,
      breakMinutes: String(r.breakMinutes || 0),
      manualHours: Math.abs(r.operatingHours - calc) > 0.01 ? String(r.operatingHours) : '',
      totalQty: String(r.totalQty),
      rejectedQty: String(r.rejectedQty),
      remarks: r.remarks || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !form.machineName.trim()) return;
    setSaving(true);
    try {
      await saveProductionRecord(
        user.uid,
        {
          recordType: form.recordType,
          date: form.date,
          monthKey: form.date.slice(0, 7),
          machineName: form.machineName.trim(),
          componentId: form.recordType === 'component' ? form.componentId : '',
          valveId: form.valveId,
          startTime: form.startTime,
          endTime: form.endTime,
          breakMinutes: Math.max(0, toNumber(form.breakMinutes)),
          operatingHours: Math.max(0, effectiveHours),
          totalQty: Math.max(0, totalQ),
          rejectedQty: Math.max(0, rejQ),
          saleableQty: saleableQ,
          remarks: form.remarks.trim(),
        },
        editing?.id
      );
      await refreshAll();
      setModalOpen(false);
      notify(editing ? 'Production entry updated.' : 'Production entry saved.');
    } catch {
      notify('Could not save production entry.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!user || !deleteTarget) return;
    try {
      await deleteProductionRecord(user.uid, deleteTarget.id);
      await refreshAll();
      notify('Production entry deleted.');
    } catch {
      notify('Could not delete record.', 'error');
    } finally {
      setDeleteTarget(null);
    }
  };

  const totals = useMemo(() => {
    let hrs = 0;
    let compQty = 0;
    let valveQty = 0;
    let valveRej = 0;
    for (const r of filtered) {
      hrs += r.operatingHours || 0;
      if (r.recordType === 'component') compQty += r.saleableQty || 0;
      else {
        valveQty += r.saleableQty || 0;
        valveRej += r.rejectedQty || 0;
      }
    }
    return { hrs, compQty, valveQty, valveRej };
  }, [filtered]);

  return (
    <div>
      <PageHeader
        title={t('titleProduction')}
        subtitle={t('subProduction')}
        action={
          <PrimaryButton onClick={openAdd}>
            <Plus className="w-4 h-4" />
            {t('logProduction')}
          </PrimaryButton>
        }
      />

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div className="inline-flex items-center p-1 bg-neutral-200/70 rounded-lg">
          {(
            [
              { key: 'all', label: t('all') },
              { key: 'assembled', label: t('assembledValves') },
              { key: 'component', label: t('componentsWord') },
            ] as const
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilterType(item.key)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                filterType === item.key
                  ? 'bg-white text-neutral-900 shadow-xs'
                  : 'text-neutral-600 hover:text-neutral-900'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2">
          <input
            type="month"
            value={filterMonth}
            onChange={(e) => setFilterMonth(e.target.value)}
            className="px-3 py-1.5 text-sm bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
          />
          {filterMonth && (
            <button
              type="button"
              onClick={() => setFilterMonth('')}
              className="text-xs text-neutral-500 hover:text-neutral-900"
            >
              {t('showAll')}
            </button>
          )}
        </div>
      </div>

      {/* Filtered Totals */}
      <Surface className="grid grid-cols-2 sm:grid-cols-4 divide-x divide-y sm:divide-y-0 divide-neutral-200 mb-5">
        <div className="p-4">
          <div className="text-xs text-neutral-500">{t('machineHours')}</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-neutral-900 mt-0.5">
            {formatNumber(totals.hrs, 2)} h
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500">{t('saleableComponents')}</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-neutral-900 mt-0.5">
            {formatNumber(totals.compQty, 0)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500">{t('kpiSaleableValves')}</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-emerald-700 mt-0.5">
            {formatNumber(totals.valveQty, 0)}
          </div>
        </div>
        <div className="p-4">
          <div className="text-xs text-neutral-500">{t('rejectedValves')}</div>
          <div className="text-lg font-semibold font-mono tabular-nums text-neutral-900 mt-0.5">
            {formatNumber(totals.valveRej, 0)}
          </div>
        </div>
      </Surface>

      <Surface className="overflow-hidden">
        {filtered.length === 0 ? (
          <EmptyState
            title={t('logFirstEntry')}
            description={t('subProduction')}
            action={
              <PrimaryButton onClick={openAdd}>
                <Plus className="w-4 h-4" />
                {t('logFirstEntry')}
              </PrimaryButton>
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                <tr>
                  <th className="text-left font-medium px-4 py-3">{t('machineLineName')}</th>
                  <th className="text-left font-medium px-4 py-3">{t('componentsWord')} / {t('assembledValves')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('machineHours')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('totalQty')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('rejectedQty')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('saleableQty')}</th>
                  <th className="text-right font-medium px-4 py-3">{t('actions')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {filtered.map((r) => {
                  const comp = compMap.get(r.componentId);
                  const valve = valveMap.get(r.valveId);
                  return (
                    <tr key={r.id} className="hover:bg-neutral-50">
                      <td className="px-4 py-3">
                        <div className="font-medium text-neutral-900">{r.machineName}</div>
                        <div className="text-xs font-mono text-neutral-500">{r.date}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="text-neutral-900">
                          {r.recordType === 'assembled'
                            ? valve
                              ? `${valve.name} · ${valve.size}`
                              : 'Assembled Valve'
                            : comp
                            ? `${comp.name}${comp.specification ? ` · ${comp.specification}` : ''}`
                            : 'Component'}
                        </div>
                        <div className="text-xs text-neutral-500">
                          {r.recordType === 'assembled' ? 'Assembled valve' : 'Component batch'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-700">
                        {formatNumber(r.operatingHours, 2)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-700">
                        {formatNumber(r.totalQty, 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-neutral-500">
                        {formatNumber(r.rejectedQty, 0)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums font-medium text-emerald-700">
                        {formatNumber(r.saleableQty, 0)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(r)}
                            aria-label="Edit production"
                            className="p-1.5 rounded-md text-neutral-500 hover:bg-neutral-100 hover:text-neutral-900"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(r)}
                            aria-label="Delete production"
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
        title={editing ? 'Edit Production Entry' : 'Log Daily Production'}
        subtitle="Operating hours calculate automatically from shift times (or enter total hours manually)."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSave(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <SelectField
              label="Production Type"
              value={form.recordType}
              onChange={(v) => setForm({ ...form, recordType: v as ProductionRecordType })}
              options={[
                { value: 'assembled', label: 'Assembled Valves' },
                { value: 'component', label: 'Component Run' },
              ]}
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
              label="Machine / Line Name"
              value={form.machineName}
              onChange={(v) => setForm({ ...form, machineName: v })}
              placeholder="e.g. CNC-1 or Assembly Line A"
              required
            />
            {form.recordType === 'component' ? (
              <SelectField
                label="Component"
                value={form.componentId}
                onChange={(v) => setForm({ ...form, componentId: v })}
                placeholder="Select component"
                options={components.map((c) => ({
                  value: c.id,
                  label: `${c.name}${c.specification ? ` · ${c.specification}` : ''}`,
                }))}
              />
            ) : (
              <SelectField
                label="Valve Model"
                value={form.valveId}
                onChange={(v) => setForm({ ...form, valveId: v })}
                placeholder="Select valve"
                options={valves.map((v) => ({
                  value: v.id,
                  label: `${v.name} · ${v.size}`,
                }))}
              />
            )}
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <TextField
              label="Start Time"
              type="time"
              value={form.startTime}
              onChange={(v) => setForm({ ...form, startTime: v })}
            />
            <TextField
              label="End Time"
              type="time"
              value={form.endTime}
              onChange={(v) => setForm({ ...form, endTime: v })}
            />
            <TextField
              label="Break"
              type="number"
              unit="min"
              min="0"
              value={form.breakMinutes}
              onChange={(v) => setForm({ ...form, breakMinutes: v })}
            />
            <TextField
              label="Override Hrs"
              type="number"
              unit="hrs"
              step="any"
              min="0"
              value={form.manualHours}
              onChange={(v) => setForm({ ...form, manualHours: v })}
              placeholder={autoHours.toFixed(1)}
            />
          </div>

          <div className="grid grid-cols-3 gap-3">
            <TextField
              label="Total Qty"
              type="number"
              min="0"
              value={form.totalQty}
              onChange={(v) => setForm({ ...form, totalQty: v })}
              required
            />
            <TextField
              label="Rejected Qty"
              type="number"
              min="0"
              value={form.rejectedQty}
              onChange={(v) => setForm({ ...form, rejectedQty: v })}
            />
            <div className="p-2.5 bg-neutral-50 border border-neutral-200 rounded-lg flex flex-col justify-center">
              <span className="text-[11px] text-neutral-500">Saleable / Hours</span>
              <span className="text-sm font-semibold font-mono tabular-nums text-emerald-700">
                {formatNumber(saleableQ, 0)} · {formatNumber(effectiveHours, 1)}h
              </span>
            </div>
          </div>

          <TextareaField
            label="Remarks"
            value={form.remarks}
            onChange={(v) => setForm({ ...form, remarks: v })}
          />

          <div className="flex justify-end gap-2 pt-2">
            <SecondaryButton onClick={() => setModalOpen(false)}>Cancel</SecondaryButton>
            <PrimaryButton type="submit" disabled={saving}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Save Entry'}
            </PrimaryButton>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete production entry?"
        description="This removes the entry and updates the monthly production summary."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={() => void handleDelete()}
      />
    </div>
  );
}
