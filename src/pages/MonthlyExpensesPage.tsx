import { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { saveMonthlyExpense } from '../lib/dataService.ts';
import { calculateMonthlyExpenseTotal } from '../lib/costingEngine.ts';
import {
  formatInr,
  formatMonthLabel,
  getCurrentMonthKey,
  toNumber,
} from '../lib/format.ts';
import type { CustomExpenseItem } from '../types/models.ts';
import {
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  Surface,
  TextField,
  TextareaField,
} from '../components/ui.tsx';

export function MonthlyExpensesPage() {
  const { user, monthlyExpenses, refreshAll, notify, t } = useApp();
  const [selectedMonth, setSelectedMonth] = useState<string>(getCurrentMonthKey());
  const [saving, setSaving] = useState(false);

  const existingExpense = useMemo(
    () => monthlyExpenses.find((e) => e.monthKey === selectedMonth) || null,
    [monthlyExpenses, selectedMonth]
  );

  const [form, setForm] = useState({
    electricity: '',
    labour: '',
    maintenance: '',
    rent: '',
    depreciation: '',
    other: '',
    notes: '',
    editReason: '',
    customItems: [] as CustomExpenseItem[],
  });

  useEffect(() => {
    if (existingExpense) {
      setForm({
        electricity: String(existingExpense.electricity || ''),
        labour: String(existingExpense.labour || ''),
        maintenance: String(existingExpense.maintenance || ''),
        rent: String(existingExpense.rent || ''),
        depreciation: String(existingExpense.depreciation || ''),
        other: String(existingExpense.other || ''),
        notes: existingExpense.notes || '',
        editReason: '',
        customItems: (existingExpense.customItems || []).map((c) => ({ ...c })),
      });
    } else {
      setForm({
        electricity: '',
        labour: '',
        maintenance: '',
        rent: '',
        depreciation: '',
        other: '',
        notes: '',
        editReason: '',
        customItems: [],
      });
    }
  }, [existingExpense, selectedMonth]);

  const liveTotal = calculateMonthlyExpenseTotal({
    electricity: toNumber(form.electricity),
    labour: toNumber(form.labour),
    maintenance: toNumber(form.maintenance),
    rent: toNumber(form.rent),
    depreciation: toNumber(form.depreciation),
    other: toNumber(form.other),
    customItems: form.customItems,
  });

  const addCustomRow = () => {
    if (form.customItems.length >= 10) return;
    setForm({ ...form, customItems: [...form.customItems, { label: '', amount: 0 }] });
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !/^\d{4}-\d{2}$/.test(selectedMonth)) return;
    const [year, month] = selectedMonth.split('-').map(Number);

    const prevTotal = existingExpense ? calculateMonthlyExpenseTotal(existingExpense) : 0;
    const auditTrail = existingExpense ? [...existingExpense.auditTrail] : [];
    auditTrail.push({
      timestamp: new Date().toISOString(),
      note: form.editReason.trim() || (existingExpense ? 'Updated monthly expenses' : 'Created monthly expenses'),
      prevTotal,
      newTotal: liveTotal,
    });

    setSaving(true);
    try {
      await saveMonthlyExpense(
        user.uid,
        {
          monthKey: selectedMonth,
          year,
          month,
          electricity: toNumber(form.electricity),
          labour: toNumber(form.labour),
          maintenance: toNumber(form.maintenance),
          rent: toNumber(form.rent),
          depreciation: toNumber(form.depreciation),
          other: toNumber(form.other),
          customItems: form.customItems
            .filter((i) => i.label.trim())
            .map((i) => ({ label: i.label.trim().slice(0, 80), amount: Math.max(0, Number(i.amount) || 0) })),
          notes: form.notes.trim(),
          auditTrail: auditTrail.slice(-15),
        },
        Boolean(existingExpense)
      );
      await refreshAll();
      notify(`Saved expenses for ${formatMonthLabel(selectedMonth)}.`);
    } catch {
      notify('Could not save monthly expenses.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageHeader
        title={t('titleExpenses')}
        subtitle={t('subExpenses')}
        action={
          <input
            type="month"
            value={selectedMonth}
            onChange={(e) => setSelectedMonth(e.target.value)}
            className="px-3 py-2 text-sm font-medium bg-white border border-neutral-200 rounded-lg focus:outline-none focus:border-neutral-900"
          />
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <Surface className="lg:col-span-8 p-6">
          <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
              <div>
                <h2 className="text-base font-semibold text-neutral-900">
                  {formatMonthLabel(selectedMonth)}
                </h2>
                <p className="text-xs text-neutral-500 mt-0.5">{t('subExpenses')}</p>
              </div>
              <div className="text-right">
                <div className="text-xs text-neutral-500">{t('totalMonthly')}</div>
                <div className="text-2xl font-semibold font-mono tabular-nums text-neutral-900">
                  {formatInr(liveTotal, 0)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <TextField
                label={t('electricityBill')}
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.electricity}
                onChange={(v) => setForm({ ...form, electricity: v })}
                placeholder="30000"
              />
              <TextField
                label={t('labourSalaries')}
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.labour}
                onChange={(v) => setForm({ ...form, labour: v })}
                placeholder="60000"
              />
              <TextField
                label={t('machineMaintenance')}
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.maintenance}
                onChange={(v) => setForm({ ...form, maintenance: v })}
                placeholder="5000"
              />
              <TextField
                label={t('factoryRent')}
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.rent}
                onChange={(v) => setForm({ ...form, rent: v })}
                placeholder="10000"
              />
              <TextField
                label={t('machineDepreciation')}
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.depreciation}
                onChange={(v) => setForm({ ...form, depreciation: v })}
                placeholder="5000"
              />
              <TextField
                label={t('otherExpenses')}
                type="number"
                unit="₹"
                step="any"
                min="0"
                value={form.other}
                onChange={(v) => setForm({ ...form, other: v })}
                placeholder="5000"
              />
            </div>

            {/* Custom categories */}
            <div className="pt-3 border-t border-neutral-100">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-neutral-700">{t('additionalCategories')}</span>
                <SecondaryButton onClick={addCustomRow} className="py-1 px-2.5 text-xs">
                  <Plus className="w-3.5 h-3.5" />
                  {t('addRow')}
                </SecondaryButton>
              </div>
              <div className="space-y-2">
                {form.customItems.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <input
                      type="text"
                      value={item.label}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          customItems: form.customItems.map((r, i) =>
                            i === idx ? { ...r, label: e.target.value } : r
                          ),
                        })
                      }
                      placeholder="Expense name (e.g. Coolant / Oil)"
                      className="flex-1 px-3 py-2 text-sm bg-white border border-neutral-200 rounded-lg"
                    />
                    <input
                      type="number"
                      min="0"
                      step="any"
                      value={item.amount || ''}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          customItems: form.customItems.map((r, i) =>
                            i === idx ? { ...r, amount: toNumber(e.target.value) } : r
                          ),
                        })
                      }
                      placeholder="₹"
                      className="w-32 px-3 py-2 text-sm font-mono tabular-nums bg-white border border-neutral-200 rounded-lg"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setForm({
                          ...form,
                          customItems: form.customItems.filter((_, i) => i !== idx),
                        })
                      }
                      aria-label="Remove row"
                      className="p-2 text-neutral-400 hover:text-red-600"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {existingExpense && (
              <TextField
                label="Correction / Update Note (Audit Trail)"
                value={form.editReason}
                onChange={(v) => setForm({ ...form, editReason: v })}
                placeholder="Reason for updating this month's expenses"
              />
            )}

            <TextareaField
              label="Notes"
              value={form.notes}
              onChange={(v) => setForm({ ...form, notes: v })}
            />

            <div className="flex justify-end pt-2">
              <PrimaryButton type="submit" disabled={saving}>
                {saving ? t('saving') : `${t('save')} · ${formatMonthLabel(selectedMonth)}`}
              </PrimaryButton>
            </div>
          </form>
        </Surface>

        {/* Past Months + Audit Trail */}
        <div className="lg:col-span-4 space-y-6">
          <Surface className="overflow-hidden">
            <div className="px-4 py-3 bg-neutral-50 border-b border-neutral-200 text-xs font-medium text-neutral-500">
              {t('savedMonths')}
            </div>
            {monthlyExpenses.length === 0 ? (
              <div className="p-6 text-center text-xs text-neutral-400">{t('noMonthsSaved')}</div>
            ) : (
              <div className="divide-y divide-neutral-100">
                {monthlyExpenses.map((e) => (
                  <button
                    key={e.id}
                    type="button"
                    onClick={() => setSelectedMonth(e.monthKey)}
                    className={`w-full px-4 py-3 flex items-center justify-between text-left transition-colors ${
                      e.monthKey === selectedMonth ? 'bg-neutral-900 text-white' : 'hover:bg-neutral-50 text-neutral-900'
                    }`}
                  >
                    <span className="text-sm font-medium">{formatMonthLabel(e.monthKey)}</span>
                    <span className="text-sm font-mono tabular-nums">
                      {formatInr(calculateMonthlyExpenseTotal(e), 0)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Surface>

          {existingExpense && existingExpense.auditTrail.length > 0 && (
            <Surface className="p-4">
              <h3 className="text-xs font-semibold text-neutral-900 mb-3">Change History</h3>
              <div className="space-y-2.5 text-xs">
                {[...existingExpense.auditTrail].reverse().map((a, idx) => (
                  <div key={idx} className="border-b border-neutral-100 last:border-0 pb-2">
                    <div className="text-neutral-900 font-medium">{a.note}</div>
                    <div className="text-neutral-500 font-mono tabular-nums mt-0.5">
                      {formatInr(a.prevTotal, 0)} → {formatInr(a.newTotal, 0)}
                    </div>
                  </div>
                ))}
              </div>
            </Surface>
          )}
        </div>
      </div>
    </div>
  );
}
