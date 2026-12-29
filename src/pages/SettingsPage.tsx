import { useEffect, useState } from 'react';
import { LogOut, Sparkles } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { updateAppSettings } from '../lib/dataService.ts';
import { loadOptionalSampleData } from '../lib/demoSeed.ts';
import { toNumber } from '../lib/format.ts';
import { PRONUNCIATION_GLOSSARY } from '../lib/i18n.ts';
import type { AllocationMethod, PricingMode } from '../types/models.ts';
import {
  LanguageSwitcher,
  PageHeader,
  PrimaryButton,
  SecondaryButton,
  SelectField,
  SpeakButton,
  Surface,
  TextField,
  TextareaField,
} from '../components/ui.tsx';

export function SettingsPage() {
  const { user, settings, refreshAll, notify, logout, lang, t } = useApp();
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const [form, setForm] = useState({
    factoryName: 'My Valve Factory',
    ownerName: '',
    address: '',
    gstNumber: '',
    defaultAllocationMethod: 'hourly' as AllocationMethod,
    defaultPricingMode: 'margin' as PricingMode,
    defaultProfitPercent: '20',
    gstPercent: '18',
  });

  useEffect(() => {
    if (settings) {
      setForm({
        factoryName: settings.factoryName || 'My Valve Factory',
        ownerName: settings.ownerName || '',
        address: settings.address || '',
        gstNumber: settings.gstNumber || '',
        defaultAllocationMethod: settings.defaultAllocationMethod || 'hourly',
        defaultPricingMode: settings.defaultPricingMode || 'margin',
        defaultProfitPercent: String(settings.defaultProfitPercent ?? 20),
        gstPercent: String(settings.gstPercent ?? 18),
      });
    }
  }, [settings]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user || !settings) return;
    setSaving(true);
    try {
      await updateAppSettings(user.uid, {
        factoryName: form.factoryName.trim() || 'My Valve Factory',
        ownerName: form.ownerName.trim(),
        address: form.address.trim(),
        gstNumber: form.gstNumber.trim(),
        defaultAllocationMethod: form.defaultAllocationMethod,
        defaultPricingMode: form.defaultPricingMode,
        defaultProfitPercent: toNumber(form.defaultProfitPercent),
        gstPercent: toNumber(form.gstPercent),
        demoLoaded: settings.demoLoaded,
      });
      await refreshAll();
      notify(lang === 'gu' ? 'સેટિંગ્સ સેવ થઈ ગઈ.' : 'Settings saved.');
    } catch {
      notify(lang === 'gu' ? 'સેટિંગ્સ સેવ થઈ શકી નથી.' : 'Could not save settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleLoadSample = async () => {
    if (!user || !settings || settings.demoLoaded) return;
    setSeeding(true);
    try {
      await loadOptionalSampleData(user.uid, settings);
      await refreshAll();
      notify(lang === 'gu' ? 'નમૂના ફેક્ટરી ડેટા ઉમેરાઈ ગયો.' : 'Sample factory data loaded.');
    } catch {
      notify(lang === 'gu' ? 'નમૂના ડેટા ઉમેરી શકાયો નથી.' : 'Could not load sample data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div>
      <PageHeader title={t('titleSettings')} subtitle={t('subSettings')} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <Surface className="p-6">
            <form onSubmit={(e) => void handleSave(e)} className="space-y-5">
              <h2 className="text-sm font-semibold text-neutral-900">{t('factoryProfileTitle')}</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <TextField
                  label={t('factoryName')}
                  value={form.factoryName}
                  onChange={(v) => setForm({ ...form, factoryName: v })}
                  required
                />
                <TextField
                  label={t('ownerName')}
                  value={form.ownerName}
                  onChange={(v) => setForm({ ...form, ownerName: v })}
                />
              </div>
              <TextField
                label={t('gstin')}
                value={form.gstNumber}
                onChange={(v) => setForm({ ...form, gstNumber: v })}
                placeholder="24AAAAA0000A1Z5"
              />
              <TextareaField
                label={t('factoryAddress')}
                value={form.address}
                onChange={(v) => setForm({ ...form, address: v })}
              />

              <div className="pt-4 border-t border-neutral-200 space-y-4">
                <h2 className="text-sm font-semibold text-neutral-900">{t('defaultRulesTitle')}</h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <SelectField
                    label={t('defaultAllocLabel')}
                    value={form.defaultAllocationMethod}
                    onChange={(v) => setForm({ ...form, defaultAllocationMethod: v as AllocationMethod })}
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
                    helper={
                      lang === 'gu'
                        ? 'તમે અંતિમ ખર્ચ ગણતરીમાં ક્યારેય પણ રીત બદલી શકો છો.'
                        : 'You can still switch per calculation in Final Costing.'
                    }
                  />
                  <SelectField
                    label={t('defaultPricingLabel')}
                    value={form.defaultPricingMode}
                    onChange={(v) => setForm({ ...form, defaultPricingMode: v as PricingMode })}
                    options={[
                      { value: 'margin', label: t('marginOption') },
                      { value: 'markup', label: t('markupOption') },
                    ]}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <TextField
                    label={t('defaultProfitLabel')}
                    type="number"
                    unit="%"
                    step="any"
                    min="0"
                    max="500"
                    value={form.defaultProfitPercent}
                    onChange={(v) => setForm({ ...form, defaultProfitPercent: v })}
                  />
                  <TextField
                    label={t('defaultGstLabel')}
                    type="number"
                    unit="%"
                    step="any"
                    min="0"
                    max="100"
                    value={form.gstPercent}
                    onChange={(v) => setForm({ ...form, gstPercent: v })}
                    helper={
                      lang === 'gu'
                        ? 'GST ફક્ત કોટેશનમાં અલગ બતાવાય છે, બનાવટ ખર્ચમાં ક્યારેય નથી ઉમેરાતો.'
                        : 'Shown separately on quotations, never inside mfg. cost.'
                    }
                  />
                </div>
              </div>

              <div className="flex justify-end pt-2">
                <PrimaryButton type="submit" disabled={saving}>
                  {saving ? t('saving') : t('saveSettings')}
                </PrimaryButton>
              </div>
            </form>
          </Surface>

          {/* Gujarati Factory Term Pronunciation Guide */}
          <Surface className="overflow-hidden">
            <div className="px-6 py-4 border-b border-neutral-200">
              <h2 className="text-sm font-semibold text-neutral-900">
                {t('pronunciationGuideTitle')}
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">{t('pronunciationGuideSub')}</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-neutral-50 border-b border-neutral-200 text-xs text-neutral-500">
                  <tr>
                    <th className="text-left font-medium px-6 py-2.5">ગુજરાતી</th>
                    <th className="text-left font-medium px-4 py-2.5">English</th>
                    <th className="text-left font-medium px-4 py-2.5">
                      {lang === 'gu' ? 'ઉચ્ચાર' : 'Pronunciation'}
                    </th>
                    <th className="text-right font-medium px-6 py-2.5">{t('listen')}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {PRONUNCIATION_GLOSSARY.map((term) => (
                    <tr key={term.en} className="hover:bg-neutral-50/70">
                      <td className="px-6 py-3 font-medium text-neutral-900">{term.gu}</td>
                      <td className="px-4 py-3 text-neutral-600">{term.en}</td>
                      <td className="px-4 py-3 font-mono text-xs text-neutral-500">
                        {term.phonetic}
                      </td>
                      <td className="px-6 py-2.5 text-right">
                        <SpeakButton
                          text={term.speakText}
                          forceLang="gu"
                          label={t('listen')}
                          className="border border-neutral-200 bg-white px-2.5 py-1 text-neutral-700 hover:bg-neutral-50 rounded-md"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Surface>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Surface className="p-5">
            <h3 className="text-sm font-semibold text-neutral-900">{t('languagePrefTitle')}</h3>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">{t('languagePrefDesc')}</p>
            <div className="mt-4">
              <LanguageSwitcher />
            </div>
          </Surface>

          <Surface className="p-5">
            <h3 className="text-sm font-semibold text-neutral-900">{t('sampleDataTitle')}</h3>
            <p className="text-xs text-neutral-500 mt-1 leading-relaxed">{t('sampleDataDesc')}</p>
            <SecondaryButton
              onClick={() => void handleLoadSample()}
              disabled={seeding || Boolean(settings?.demoLoaded)}
              className="mt-4 w-full"
            >
              <Sparkles className="w-4 h-4" />
              {settings?.demoLoaded
                ? t('sampleLoaded')
                : seeding
                ? t('loading')
                : t('loadSampleData')}
            </SecondaryButton>
          </Surface>

          <Surface className="p-5">
            <h3 className="text-sm font-semibold text-neutral-900">{t('ownerAccountTitle')}</h3>
            <div className="text-xs text-neutral-500 mt-1 truncate">{user?.email}</div>
            <SecondaryButton onClick={() => void logout()} className="mt-4 w-full">
              <LogOut className="w-4 h-4" />
              {t('signOut')}
            </SecondaryButton>
          </Surface>
        </div>
      </div>
    </div>
  );
}
