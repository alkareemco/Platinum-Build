import React, { useState } from 'react';
import {
  Key,
  Rocket,
  CheckCircle2,
  ArrowRight,
  ArrowLeft,
  ExternalLink,
  Copy,
  Check,
  Smartphone,
  FolderGit2,
  ShieldCheck
} from 'lucide-react';

interface OnboardingTutorialModalProps {
  isOpen: boolean;
  onSkipToAccount: () => void;
  onCompleteToAccount: () => void;
}

export const OnboardingTutorialModal: React.FC<OnboardingTutorialModalProps> = ({
  isOpen,
  onSkipToAccount,
  onCompleteToAccount,
}) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [copiedScope, setCopiedScope] = useState(false);
  const [checkedScopes, setCheckedScopes] = useState<{
    repo: boolean;
    workflow: boolean;
    delete_repo: boolean;
  }>({
    repo: true,
    workflow: true,
    delete_repo: true,
  });
  const [previewPlatform, setPreviewPlatform] = useState<'android' | 'ios'>('android');
  const [previewMode, setPreviewMode] = useState<'new' | 'repo'>('new');

  if (!isOpen) return null;

  const handleCopyScopes = () => {
    navigator.clipboard.writeText('repo, workflow, delete_repo');
    setCopiedScope(true);
    setTimeout(() => setCopiedScope(false), 1800);
  };

  return (
    <div className="fixed inset-0 z-[85] flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs animate-in fade-in duration-150">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl text-slate-800 flex flex-col max-h-[90vh]">
        
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-br from-zinc-900 via-slate-900 to-zinc-950 text-white flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center space-x-2.5">
            <span className="px-2 py-0.5 rounded-md bg-white/10 border border-white/15 font-mono text-[11px] text-slate-200">
              {step} dari 3
            </span>
            <h3 className="font-semibold text-sm text-white">Panduan Singkat</h3>
          </div>

          <button
            type="button"
            onClick={onSkipToAccount}
            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 border border-white/15 text-xs font-medium text-white transition shrink-0"
          >
            Skip (Pengguna Lama)
          </button>
        </div>

        {/* Progress Bar */}
        <div className="h-1 bg-slate-100 w-full shrink-0">
          <div
            className="h-full bg-slate-900 transition-all duration-300"
            style={{ width: `${(step / 3) * 100}%` }}
          />
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 text-xs flex-1">
          
          {step === 1 && (
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Key className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-base text-slate-900">1. Siapkan Token GitHub</h4>
                  <p className="text-slate-500 mt-0.5 leading-relaxed">
                    Aplikasi ini memakai akun GitHub Anda sendiri untuk membangun APK dan IPA melalui GitHub Actions.
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800">Centang Scope Token Berikut:</span>
                  <button
                    type="button"
                    onClick={handleCopyScopes}
                    className="inline-flex items-center space-x-1 text-[11px] font-medium text-slate-700 hover:text-slate-950 bg-white border border-slate-200 px-2.5 py-1 rounded-lg transition"
                  >
                    {copiedScope ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedScope ? 'Tersalin' : 'Salin'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  {(['repo', 'workflow', 'delete_repo'] as const).map((scope) => (
                    <label
                      key={scope}
                      onClick={() => setCheckedScopes((prev) => ({ ...prev, [scope]: !prev[scope] }))}
                      className={`flex items-center justify-between p-2.5 rounded-lg border cursor-pointer transition ${
                        checkedScopes[scope]
                          ? 'bg-white border-slate-900 text-slate-900'
                          : 'bg-slate-100/60 border-slate-200 text-slate-500'
                      }`}
                    >
                      <div className="flex items-center space-x-2.5">
                        <CheckCircle2
                          className={`w-4 h-4 shrink-0 ${
                            checkedScopes[scope] ? 'text-emerald-600' : 'text-slate-300'
                          }`}
                        />
                        <span className="font-mono font-semibold">{scope}</span>
                      </div>
                      <span className="text-[11px] text-slate-500">
                        {scope === 'repo'
                          ? 'Unggah kode & rilis'
                          : scope === 'workflow'
                          ? 'Jalankan build otomatis'
                          : 'Hapus repositori lama'}
                      </span>
                    </label>
                  ))}
                </div>

                <a
                  href="https://github.com/settings/tokens/new?scopes=repo,workflow,delete_repo&description=Build+Studio"
                  target="_blank"
                  rel="noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium flex items-center justify-center space-x-2 transition"
                >
                  <span>Buat Token di GitHub</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-base text-slate-900">2. Hubungkan Akun dan Navigasi</h4>
                  <p className="text-slate-500 mt-0.5 leading-relaxed">
                    Setelah punya token, masukkan Username GitHub dan Token di menu Akun pada pojok kanan atas.
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="bg-white border border-slate-200 rounded-xl p-3 flex items-center justify-between text-[11px]">
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-1 rounded-md bg-slate-100 font-semibold text-slate-800">Profil</span>
                    <span className="text-slate-500">Panel samping menu & repositori</span>
                  </div>
                  <span className="text-slate-300">|</span>
                  <div className="flex items-center space-x-2">
                    <span className="px-2 py-1 rounded-md bg-slate-900 font-semibold text-white">Akun</span>
                    <span className="text-slate-500">Isi Username & Token</span>
                  </div>
                </div>

                <div className="space-y-2 text-[11px] text-slate-600">
                  <div className="flex items-center space-x-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Token tersimpan lokal di browser Anda dan bisa disalin kapan saja.</span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Buka panel Profil di kiri atas untuk menelusuri seluruh repositori Anda.</span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <div className="flex items-start space-x-3">
                <div className="w-9 h-9 rounded-xl bg-slate-900 text-white flex items-center justify-center shrink-0">
                  <Rocket className="w-4 h-4" />
                </div>
                <div>
                  <h4 className="font-semibold text-base text-slate-900">3. Generate dan Unduh APK</h4>
                  <p className="text-slate-500 mt-0.5 leading-relaxed">
                    Coba pilih alur kerja yang sesuai kebutuhan proyek Anda di bawah ini.
                  </p>
                </div>
              </div>

              <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('new')}
                    className={`py-2 px-3 rounded-lg border font-medium transition ${
                      previewMode === 'new'
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    New (Proyek Baru)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('repo')}
                    className={`py-2 px-3 rounded-lg border font-medium transition flex items-center justify-center space-x-1.5 ${
                      previewMode === 'repo'
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <FolderGit2 className="w-3.5 h-3.5" />
                    <span>Pilih Repo</span>
                  </button>
                </div>

                <div className="bg-white border border-slate-200 rounded-lg p-3 text-[11px] text-slate-600">
                  {previewMode === 'new'
                    ? 'Unggah file ZIP proyek React atau web Anda, isi nama aplikasi, lalu pilih Android atau iOS.'
                    : 'Pilih repositori yang sudah ada untuk menimpa kode dengan ZIP baru atau klik Rebuild tanpa ZIP.'}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setPreviewPlatform('android')}
                    className={`py-2 px-3 rounded-lg border font-medium transition flex items-center justify-center space-x-1.5 ${
                      previewPlatform === 'android'
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Android APK</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewPlatform('ios')}
                    className={`py-2 px-3 rounded-lg border font-medium transition flex items-center justify-center space-x-1.5 ${
                      previewPlatform === 'ios'
                        ? 'bg-slate-900 border-slate-900 text-white'
                        : 'bg-white border-slate-200 text-slate-700'
                    }`}
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>iPhone IPA</span>
                  </button>
                </div>

                <div className="text-[11px] text-slate-500">
                  {previewPlatform === 'android'
                    ? 'Mode Debug langsung siap pasang tanpa keystore, sedangkan Release mendukung keystore Play Store. Hasil APK bisa langsung diunduh dari menu Riwayat.'
                    : 'Mode Debug menghasilkan IPA tanpa sertifikat, sedangkan Release mendukung sertifikat .p12 dan provisioning profile App Store.'}
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-slate-50 border-t border-slate-200 flex items-center justify-between shrink-0">
          <button
            type="button"
            onClick={() => step > 1 && setStep((s) => (s - 1) as any)}
            disabled={step === 1}
            className="px-3.5 py-2 rounded-xl text-xs font-medium text-slate-600 hover:bg-slate-200/70 disabled:opacity-30 flex items-center space-x-1.5 transition"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Kembali</span>
          </button>

          {step < 3 ? (
            <button
              type="button"
              onClick={() => setStep((s) => (s + 1) as any)}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs flex items-center space-x-1.5 transition"
            >
              <span>Lanjut</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              type="button"
              onClick={onCompleteToAccount}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-medium text-xs flex items-center space-x-1.5 transition"
            >
              <span>Isi Username dan Key</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

      </div>
    </div>
  );
};
