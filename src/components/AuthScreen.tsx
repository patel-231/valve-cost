import { AlertCircle, CheckCircle2, Loader2, Scale, Calculator, FileSpreadsheet, Layers } from 'lucide-react';
import { useApp } from '../context/AppContext.tsx';
import { LanguageSwitcher, SpeakButton } from './ui.tsx';

export function AuthScreen() {
  const { signIn, signingIn, authError, clearAuthError, lang, t } = useApp();

  return (
    <div className="min-h-screen bg-[#f7f8fa] flex flex-col justify-between">
      <header className="px-6 py-5 border-b border-neutral-200 bg-white">
        <div className="max-w-5xl mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-2.5 text-neutral-900 font-semibold text-base tracking-tight whitespace-nowrap shrink-0">
            <span className="w-7 h-7 rounded-lg bg-neutral-900 text-white flex items-center justify-center">
              <Scale className="w-4 h-4" />
            </span>
            {t('appName')}
          </div>
          <div className="flex items-center gap-3 shrink-0">
            <LanguageSwitcher />
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signIn('auto')}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-neutral-900 rounded-lg hover:bg-neutral-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {signingIn && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              {t('signIn')}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto w-full px-6 py-12 sm:py-16 grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-7">
          <div className="flex items-start gap-2">
            <h1
              className="text-4xl sm:text-5xl font-semibold tracking-tight text-neutral-900 leading-[1.15]"
              style={{ textWrap: 'balance' }}
            >
              {t('authHeadline')}
            </h1>
            <SpeakButton text={t('authHeadline')} className="mt-2" />
          </div>
          <p className="mt-5 text-base text-neutral-600 leading-relaxed max-w-xl">
            {t('authBody')}
          </p>

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={signingIn}
              onClick={() => void signIn('auto')}
              className="inline-flex items-center gap-2.5 px-5 py-2.5 text-sm font-medium text-white bg-neutral-900 rounded-lg hover:bg-neutral-800 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              {signingIn && <Loader2 className="w-4 h-4 animate-spin" />}
              {signingIn
                ? lang === 'gu'
                  ? 'Google ખુલી રહ્યું છે...'
                  : 'Opening Google...'
                : t('continueWithGoogle')}
            </button>
            <span className="text-xs text-neutral-500">{t('authMeta')}</span>
          </div>

          {authError && (
            <div
              role="alert"
              className="mt-5 max-w-xl p-4 bg-red-50 border border-red-200 rounded-xl text-xs text-red-900 space-y-2.5"
            >
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
                <p className="leading-relaxed">{authError}</p>
              </div>
              <div className="flex flex-wrap items-center gap-3 pl-6">
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void signIn('redirect')}
                  className="font-medium underline underline-offset-2 text-red-900 hover:text-red-700"
                >
                  {lang === 'gu' ? 'ફુલ-પેજ Google લૉગ ઇન' : 'Try full-page sign-in'}
                </button>
                <button
                  type="button"
                  disabled={signingIn}
                  onClick={() => void signIn('popup')}
                  className="font-medium underline underline-offset-2 text-red-900 hover:text-red-700"
                >
                  {lang === 'gu' ? 'પોપઅપથી પ્રયાસ કરો' : 'Try popup sign-in'}
                </button>
                <button
                  type="button"
                  onClick={clearAuthError}
                  className="text-red-700 hover:text-red-900 ml-auto"
                >
                  {lang === 'gu' ? 'બંધ કરો' : 'Dismiss'}
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-5">
          <div className="bg-white border border-neutral-200 rounded-xl divide-y divide-neutral-200">
            {[
              { icon: Scale, title: t('authFeature1Title'), desc: t('authFeature1Desc') },
              { icon: Layers, title: t('authFeature2Title'), desc: t('authFeature2Desc') },
              { icon: Calculator, title: t('authFeature3Title'), desc: t('authFeature3Desc') },
              { icon: FileSpreadsheet, title: t('authFeature4Title'), desc: t('authFeature4Desc') },
            ].map((item) => {
              const Icon = item.icon;
              return (
                <div key={item.title} className="p-4 flex items-start gap-3.5">
                  <div className="mt-0.5 text-emerald-700 shrink-0">
                    <Icon className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-neutral-900">{item.title}</div>
                    <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">{item.desc}</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </main>

      <footer className="px-6 py-5 border-t border-neutral-200 bg-white">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-4 text-xs text-neutral-500">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
            {t('authFooterNote')}
          </div>
          <div>{t('appName')}</div>
        </div>
      </footer>
    </div>
  );
}
