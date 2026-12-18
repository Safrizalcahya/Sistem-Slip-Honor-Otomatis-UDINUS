import React, { useState } from 'react';
import {
  FileSpreadsheet,
  ShieldCheck,
  Upload,
  Link2,
  FlaskConical,
  ArrowRight,
  Lock,
} from 'lucide-react';

interface SignedOutScreenProps {
  onGoogleSignIn: () => Promise<void>;
  onConnectAppsScript: (url: string) => Promise<void>;
  onImportExcel: (file: File) => Promise<void>;
  onEnableDemo: () => void;
  isSigningIn: boolean;
  notice: string | null;
  defaultAppsScriptUrl: string;
}

export const SignedOutScreen: React.FC<SignedOutScreenProps> = ({
  onGoogleSignIn,
  onConnectAppsScript,
  onImportExcel,
  onEnableDemo,
  isSigningIn,
  notice,
  defaultAppsScriptUrl,
}) => {
  const [appsScriptUrl, setAppsScriptUrl] = useState(defaultAppsScriptUrl);
  const [showAltMode, setShowAltMode] = useState<'none' | 'apps_script'>('none');
  const [busyAlt, setBusyAlt] = useState(false);

  const handleAppsScriptSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!appsScriptUrl.trim()) return;
    setBusyAlt(true);
    try {
      await onConnectAppsScript(appsScriptUrl.trim());
    } finally {
      setBusyAlt(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* UDINUS Top Accent Bar */}
      <div className="h-1.5 w-full bg-[#114D91] flex">
        <div className="h-full w-3/4 bg-[#114D91]" />
        <div className="h-full w-1/6 bg-[#F3BC45]" />
        <div className="h-full w-1/12 bg-[#A9DD37]" />
      </div>

      <main className="flex-1 flex items-center justify-center p-6 lg:p-12">
        <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
          {/* Left Panel: Primary Google Sheets Workspace Auth */}
          <div className="lg:col-span-7 p-8 lg:p-12 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-3.5 mb-8">
                <div className="w-12 h-12 rounded-lg bg-[#114D91] flex items-center justify-center border-2 border-[#F3BC45] shrink-0">
                  <span className="text-white font-display font-extrabold text-sm tracking-tight">
                    UDN
                  </span>
                </div>
                <div>
                  <p className="text-xs font-medium text-slate-500">
                    Universitas Dian Nuswantoro
                  </p>
                  <h1 className="text-xl lg:text-2xl font-display font-bold text-slate-900 tracking-tight">
                    Sistem Slip Honor Otomatis
                  </h1>
                </div>
              </div>

              <h2 className="text-2xl lg:text-3xl font-display font-bold text-slate-900 tracking-tight leading-tight text-balance mb-4">
                Kelola, rekonsiliasi, dan terbitkan slip honorarium dosen secara akurat.
              </h2>

              <p className="text-sm lg:text-base text-slate-600 leading-relaxed mb-8">
                Terhubung langsung secara <strong className="text-slate-900">read-only</strong> ke
                Google Spreadsheet sumber untuk mengaudit seluruh tab, mencocokkan penugasan berdasarkan NPP,
                memvalidasi perhitungan honor &amp; pajak, serta menghasilkan slip PDF resmi multi-halaman.
              </p>

              {notice && (
                <div className="mb-6 p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                  {notice}
                </div>
              )}

              <div className="space-y-4">
                <button
                  type="button"
                  onClick={onGoogleSignIn}
                  disabled={isSigningIn}
                  className="gsi-material-button w-full sm:w-auto"
                >
                  <div className="gsi-material-button-state" />
                  <div className="gsi-material-button-content-wrapper">
                    <div className="gsi-material-button-icon">
                      <svg
                        version="1.1"
                        xmlns="http://www.w3.org/2000/svg"
                        viewBox="0 0 48 48"
                        style={{ display: 'block' }}
                      >
                        <path
                          fill="#EA4335"
                          d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                        />
                        <path
                          fill="#4285F4"
                          d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                        />
                        <path
                          fill="#34A853"
                          d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                        />
                      </svg>
                    </div>
                    <span className="gsi-material-button-contents">
                      {isSigningIn ? 'Menghubungkan Akun Google...' : 'Sign in with Google'}
                    </span>
                  </div>
                </button>

                <p className="text-xs text-slate-500 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-[#114D91]" />
                  <span>
                    Izin hanya baca (<span className="font-mono">spreadsheets.readonly</span>) · Data asli spreadsheet tetap aman dan tidak berubah.
                  </span>
                </p>
              </div>
            </div>

            <div className="mt-10 pt-6 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs text-slate-600">
              <div className="flex items-start gap-2.5">
                <FileSpreadsheet className="w-4 h-4 text-[#114D91] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-800">Audit Struktur Otomatis</p>
                  <p className="text-slate-500">Membaca seluruh tab termasuk sheet tersembunyi dan memetakan kolom.</p>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <ShieldCheck className="w-4 h-4 text-[#114D91] shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold text-slate-800">Single Source of Truth</p>
                  <p className="text-slate-500">Tanpa duplikasi database master; mendukung rekonsiliasi angka.</p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Panel: Alternative Read-Only Connections & Simulation Mode */}
          <div className="lg:col-span-5 bg-slate-50 border-t lg:border-t-0 lg:border-l border-slate-200 p-8 flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <h3 className="text-sm font-display font-bold text-slate-900 mb-1">
                  Opsi Koneksi Alternatif
                </h3>
                <p className="text-xs text-slate-500 leading-relaxed">
                  Jika Anda menjalankan aplikasi melalui GitHub Pages tanpa akun Google Workspace atau ingin mengimpor file lokal:
                </p>
              </div>

              {/* Apps Script Option */}
              <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-sm font-semibold text-slate-800">
                    <Link2 className="w-4 h-4 text-[#114D91]" />
                    <span>Google Apps Script Web App</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowAltMode(showAltMode === 'apps_script' ? 'none' : 'apps_script')}
                    className="text-xs font-medium text-[#114D91] hover:underline whitespace-nowrap"
                  >
                    {showAltMode === 'apps_script' ? 'Tutup' : 'Buka URL'}
                  </button>
                </div>
                <p className="text-xs text-slate-500">
                  Hubungkan endpoint <span className="font-mono">Code.gs</span> read-only untuk membaca spreadsheet tanpa login OAuth.
                </p>
                {showAltMode === 'apps_script' && (
                  <form onSubmit={handleAppsScriptSubmit} className="space-y-2.5 pt-1">
                    <input
                      type="url"
                      required
                      value={appsScriptUrl}
                      onChange={(e) => setAppsScriptUrl(e.target.value)}
                      placeholder="https://script.google.com/macros/s/.../exec"
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-md focus:outline-none focus:border-[#114D91]"
                    />
                    <button
                      type="submit"
                      disabled={busyAlt}
                      className="w-full py-2 px-3 bg-[#114D91] text-white text-xs font-medium rounded-md hover:bg-[#0B3668] transition-colors flex items-center justify-center gap-1.5"
                    >
                      <span>{busyAlt ? 'Menghubungkan...' : 'Hubungkan Apps Script'}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </form>
                )}
              </div>

              {/* Excel / CSV Import */}
              <label className="block bg-white border border-slate-200 rounded-lg p-4 cursor-pointer hover:border-[#114D91] transition-colors">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-800 mb-1">
                  <Upload className="w-4 h-4 text-[#114D91]" />
                  <span>Impor File Excel (.xlsx / .xls) atau CSV</span>
                </div>
                <p className="text-xs text-slate-500">
                  Proses data spreadsheet secara lokal di browser tanpa mengubah file sumber.
                </p>
                <input
                  type="file"
                  accept=".xlsx,.xls,.csv"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) onImportExcel(file);
                  }}
                />
              </label>

              {/* Demo Mode */}
              <div className="bg-amber-50/70 border border-amber-200 rounded-lg p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-amber-950">
                  <FlaskConical className="w-4 h-4 text-amber-700" />
                  <span>Mode Demo Simulasi</span>
                </div>
                <p className="text-xs text-amber-800 leading-relaxed">
                  Gunakan data contoh terpisah (ditandai jelas sebagai data simulasi) untuk menguji fitur audit, rekonsiliasi, dan PDF multi-halaman.
                </p>
                <button
                  type="button"
                  onClick={onEnableDemo}
                  className="w-full py-2 px-3 bg-white border border-amber-300 text-amber-950 text-xs font-semibold rounded-md hover:bg-amber-100/60 transition-colors whitespace-nowrap"
                >
                  Buka dengan Data Simulasi
                </button>
              </div>
            </div>

            <div className="pt-6 mt-6 border-t border-slate-200 text-[11px] text-slate-500 font-mono">
              Target Spreadsheet ID: 17B7ggHjdSErNOkt7cdJrGnW_kXbXJlRXM0L_KjzIIU8 · GID: 1132300885
            </div>
          </div>
        </div>
      </main>
    </div>
  );
};
