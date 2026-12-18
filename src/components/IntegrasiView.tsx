import React, { useState } from 'react';
import {
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Copy,
  Download,
  Upload,
  Link2,
  FlaskConical,
  EyeOff,
} from 'lucide-react';
import {
  AppSettings,
  ConnectionMode,
  SheetRole,
  SpreadsheetAuditReport,
  SpreadsheetMappingConfig,
  StandardFieldKey,
  UserRole,
} from '../types';
import { GOOGLE_APPS_SCRIPT_CODE } from '../utils/appsScriptTemplate';
import { downloadBlob } from '../services/pdfGenerator';
import { extractGidFromUrl, extractSpreadsheetId } from '../services/spreadsheetAudit';

interface IntegrasiViewProps {
  audit: SpreadsheetAuditReport | null;
  mappings: SpreadsheetMappingConfig;
  settings: AppSettings;
  connectionMode: ConnectionMode;
  userRole: UserRole;
  isSyncing: boolean;
  syncError: string | null;
  onUpdateMapping: (sheetTitle: string, role: SheetRole, fields: Partial<Record<StandardFieldKey, string>>) => void;
  onSyncGoogle: (spreadsheetId: string, gid: number) => Promise<void>;
  onConnectAppsScript: (url: string, spreadsheetId: string, gid: number) => Promise<void>;
  onImportExcel: (file: File) => Promise<void>;
  onEnableDemo: () => void;
  onGoogleLogin: () => Promise<void>;
}

const STANDARD_FIELD_LABELS: { key: StandardFieldKey; label: string; group: string }[] = [
  { key: 'npp', label: 'NPP / ID Dosen (Kunci Utama)', group: 'Identitas' },
  { key: 'nama', label: 'Nama Dosen', group: 'Identitas' },
  { key: 'bank', label: 'Nama Bank', group: 'Identitas' },
  { key: 'rekening', label: 'Nomor Rekening', group: 'Identitas' },
  { key: 'fakultas', label: 'Fakultas / Unit', group: 'Identitas' },
  { key: 'periode', label: 'Periode Ujian (UTS/UAS/OSCE/SOCA)', group: 'Penugasan' },
  { key: 'tahunAkademik', label: 'Tahun Akademik', group: 'Penugasan' },
  { key: 'jenisPenugasan', label: 'Jenis Penugasan / Jabatan', group: 'Penugasan' },
  { key: 'mataKuliah', label: 'Mata Kuliah / Blok', group: 'Penugasan' },
  { key: 'tanggal', label: 'Tanggal', group: 'Penugasan' },
  { key: 'jam', label: 'Jam / Waktu', group: 'Penugasan' },
  { key: 'jumlahJaga', label: 'Jumlah Jaga / Penugasan', group: 'Penugasan' },
  { key: 'jumlahKelas', label: 'Jumlah Kelas', group: 'Penugasan' },
  { key: 'jumlahMahasiswa', label: 'Jumlah Mahasiswa', group: 'Penugasan' },
  { key: 'tarif', label: 'Tarif Satuan', group: 'Keuangan' },
  { key: 'nominalHonor', label: 'Total Honor Kotor / Nominal', group: 'Keuangan' },
  { key: 'pajak', label: 'Potongan Pajak (PPh)', group: 'Keuangan' },
  { key: 'honorBersih', label: 'Total Honor Bersih', group: 'Keuangan' },
  { key: 'comp_panitia', label: 'Komponen: Honor Panitia', group: 'Komponen' },
  { key: 'comp_osce', label: 'Komponen: Ujian Praktik / OSCE', group: 'Komponen' },
  { key: 'comp_soca', label: 'Komponen: Honor SOCA', group: 'Komponen' },
  { key: 'comp_soal', label: 'Komponen: Pembuatan Soal', group: 'Komponen' },
  { key: 'comp_koreksi', label: 'Komponen: Koreksi', group: 'Komponen' },
  { key: 'comp_koordinator_pengawas', label: 'Komponen: Koordinator Pengawas', group: 'Komponen' },
  { key: 'comp_pengawas', label: 'Komponen: Pengawas Ujian', group: 'Komponen' },
  { key: 'comp_penguji', label: 'Komponen: Penguji', group: 'Komponen' },
  { key: 'comp_probandus', label: 'Komponen: Probandus', group: 'Komponen' },
  { key: 'comp_pendamping', label: 'Komponen: Pendamping', group: 'Komponen' },
  { key: 'comp_lainnya', label: 'Komponen: Honor Lainnya', group: 'Komponen' },
];

export const IntegrasiView: React.FC<IntegrasiViewProps> = ({
  audit,
  mappings,
  settings,
  connectionMode,
  userRole,
  isSyncing,
  syncError,
  onUpdateMapping,
  onSyncGoogle,
  onConnectAppsScript,
  onImportExcel,
  onEnableDemo,
  onGoogleLogin,
}) => {
  const [sheetInput, setSheetInput] = useState(settings.spreadsheetId);
  const [gidInput, setGidInput] = useState(String(settings.initialGid));
  const [scriptUrlInput, setScriptUrlInput] = useState(settings.appsScriptUrl);
  const [selectedTabTitle, setSelectedTabTitle] = useState<string>(
    audit?.tabs[0]?.title || ''
  );
  const [copiedCode, setCopiedCode] = useState(false);

  const canModifyMapping = userRole === 'Super Admin' || userRole === 'Admin Fakultas';
  const activeAuditTab =
    audit?.tabs.find((t) => t.title === selectedTabTitle) || audit?.tabs[0] || null;
  const activeMapping = activeAuditTab ? mappings[activeAuditTab.title] : null;

  const handleSync = async () => {
    const id = extractSpreadsheetId(sheetInput);
    const extractedGid = extractGidFromUrl(sheetInput) ?? (Number(gidInput) || 1132300885);
    setSheetInput(id);
    setGidInput(String(extractedGid));
    await onSyncGoogle(id, extractedGid);
  };

  return (
    <div className="space-y-6">
      {/* Connection Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900">
              Sumber Data Google Spreadsheet (Read-Only)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Single Source of Truth: sistem membaca seluruh tab termasuk tab tersembunyi tanpa memodifikasi data asli.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onGoogleLogin}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              Hubungkan / Ganti Akun Google
            </button>
            <button
              type="button"
              onClick={onEnableDemo}
              className="px-3 py-2 text-xs font-medium bg-amber-50 border border-amber-300 text-amber-900 rounded-lg hover:bg-amber-100 flex items-center gap-1.5 whitespace-nowrap"
            >
              <FlaskConical className="w-3.5 h-3.5" />
              <span>Mode Demo Simulasi</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-3">
          <div className="lg:col-span-6">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Spreadsheet ID atau URL Lengkap
            </label>
            <input
              type="text"
              value={sheetInput}
              onChange={(e) => setSheetInput(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
            />
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              GID Referensi Awal
            </label>
            <input
              type="text"
              value={gidInput}
              onChange={(e) => setGidInput(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
            />
          </div>
          <div className="lg:col-span-4 flex items-end gap-2">
            <button
              type="button"
              disabled={isSyncing}
              onClick={handleSync}
              className="flex-1 py-2 px-4 bg-[#114D91] text-white text-xs font-medium rounded-lg hover:bg-[#0B3668] flex items-center justify-center gap-2 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Mengaudit...' : 'Periksa & Sinkronkan'}</span>
            </button>
          </div>
        </div>

        {/* Apps Script & Excel Alternative Row */}
        <div className="pt-4 border-t border-slate-100 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end">
          <div className="lg:col-span-7">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Alternatif 1: URL Google Apps Script Web App (Code.gs)
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                value={scriptUrlInput}
                onChange={(e) => setScriptUrlInput(e.target.value)}
                placeholder="https://script.google.com/macros/s/.../exec"
                className="flex-1 px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <button
                type="button"
                disabled={isSyncing || !scriptUrlInput.trim()}
                onClick={() =>
                  onConnectAppsScript(
                    scriptUrlInput.trim(),
                    extractSpreadsheetId(sheetInput),
                    Number(gidInput) || 1132300885
                  )
                }
                className="px-3.5 py-2 text-xs font-medium bg-slate-800 text-white rounded-lg hover:bg-slate-900 flex items-center gap-1.5 whitespace-nowrap disabled:opacity-40"
              >
                <Link2 className="w-3.5 h-3.5" />
                <span>Pakai Apps Script</span>
              </button>
            </div>
          </div>

          <div className="lg:col-span-5">
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              Alternatif 2: Impor File Excel (.xlsx / .xls) atau CSV
            </label>
            <label className="w-full py-2 px-3 border border-dashed border-slate-300 rounded-lg text-xs text-slate-700 hover:border-[#114D91] flex items-center justify-center gap-2 cursor-pointer">
              <Upload className="w-3.5 h-3.5 text-[#114D91]" />
              <span>Pilih File Excel / CSV Lokal</span>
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
          </div>
        </div>

        {syncError && (
          <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{syncError}</span>
          </div>
        )}
      </div>

      {/* TAHAP 1 & 2: Audit Struktur & Pemetaan Kolom */}
      {audit && (
        <div className="space-y-6">
          {/* Audit Warnings */}
          {audit.warnings.length > 0 && (
            <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 space-y-1.5 text-xs text-amber-950">
              <div className="font-bold flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-700" />
                <span>Peringatan Pemeriksaan Struktur Spreadsheet</span>
              </div>
              <ul className="list-disc pl-5 space-y-1 text-amber-900">
                {audit.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Discovered Tabs Grid */}
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-display font-bold text-slate-900">
                  Hasil Audit Tab Spreadsheet: {audit.spreadsheetTitle}
                </h3>
                <p className="text-xs text-slate-500">
                  Mode: {connectionMode} · Terdeteksi {audit.tabs.length} tab (termasuk tab tersembunyi) · Klik tab untuk memeriksa kolom dan mengatur pemetaan.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {audit.tabs.map((tab) => {
                const isSelected = activeAuditTab?.title === tab.title;
                const tabRole = mappings[tab.title]?.role || tab.detectedRole;
                return (
                  <button
                    key={tab.sheetId + tab.title}
                    type="button"
                    onClick={() => setSelectedTabTitle(tab.title)}
                    className={`text-left p-4 rounded-xl border transition-colors ${
                      isSelected
                        ? 'border-[#114D91] bg-[#114D91]/[0.04]'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-semibold text-xs text-slate-900 truncate">
                        {tab.title}
                      </span>
                      {tab.hidden && (
                        <span className="text-[10px] text-slate-500 flex items-center gap-1 shrink-0">
                          <EyeOff className="w-3 h-3" />
                          <span>Tersembunyi</span>
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">
                      GID: {tab.sheetId} {tab.isInitialGid ? '(GID Awal)' : ''}
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                      <span>Peran: <strong className="text-[#114D91]">{tabRole}</strong></span>
                      <span className="font-mono tabular-nums">
                        {tab.totalRows} brs · {tab.totalCols} klm
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Column Inspection + Interactive Pemetaan Kolom */}
          {activeAuditTab && activeMapping && (
            <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
              {/* Column Profiles Table */}
              <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-4 border-b border-slate-200">
                  <h4 className="text-sm font-display font-bold text-slate-900">
                    Inspeksi Kolom Tab &ldquo;{activeAuditTab.title}&rdquo;
                  </h4>
                  <p className="text-xs text-slate-500">
                    Baris header terdeteksi pada baris ke-{activeAuditTab.headerRowIndex + 1} · Total {activeAuditTab.totalRows} baris data.
                  </p>
                </div>
                <div className="overflow-x-auto max-h-[460px] overflow-y-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                        <th className="py-2 px-3 w-12">Kol</th>
                        <th className="py-2 px-3">Nama Header</th>
                        <th className="py-2 px-3">Tipe Data</th>
                        <th className="py-2 px-3">Contoh Nilai</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {activeAuditTab.columns.map((col) => (
                        <tr key={col.index}>
                          <td className="py-2 px-3 font-mono text-slate-500">{col.letter}</td>
                          <td className="py-2 px-3 font-medium text-slate-900">{col.header}</td>
                          <td className="py-2 px-3 font-mono text-[11px] text-[#114D91]">
                            {col.inferredType}
                          </td>
                          <td className="py-2 px-3 text-[11px] text-slate-500 truncate max-w-[180px]">
                            {col.sampleValues.join(' | ') || '-'}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Pemetaan Kolom Spreadsheet */}
              <div className="xl:col-span-6 bg-white border border-slate-200 rounded-xl p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <h4 className="text-sm font-display font-bold text-slate-900">
                      Pemetaan Kolom Spreadsheet
                    </h4>
                    <p className="text-xs text-slate-500">
                      Cocokkan kolom aktual pada tab ini ke komponen standar sistem.
                    </p>
                  </div>
                  <select
                    disabled={!canModifyMapping}
                    value={activeMapping.role}
                    onChange={(e) =>
                      onUpdateMapping(
                        activeAuditTab.title,
                        e.target.value as SheetRole,
                        activeMapping.fields
                      )
                    }
                    className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white"
                  >
                    <option value="rekap_honor">Peran: Rekap Honor</option>
                    <option value="penugasan">Peran: Data Penugasan / Jadwal</option>
                    <option value="master_dosen">Peran: Master Dosen</option>
                    <option value="tarif_referensi">Peran: Tarif Referensi</option>
                    <option value="lainnya">Peran: Lainnya / Abaikan</option>
                  </select>
                </div>

                <div className="max-h-[380px] overflow-y-auto space-y-2.5 pr-1">
                  {STANDARD_FIELD_LABELS.map((f) => {
                    const currentVal = activeMapping.fields[f.key] || '';
                    return (
                      <div key={f.key} className="grid grid-cols-12 items-center gap-2 text-xs">
                        <div className="col-span-6">
                          <span className="text-slate-700 font-medium">{f.label}</span>
                        </div>
                        <div className="col-span-6">
                          <select
                            disabled={!canModifyMapping}
                            value={currentVal}
                            onChange={(e) => {
                              const nextFields = { ...activeMapping.fields };
                              if (e.target.value) nextFields[f.key] = e.target.value;
                              else delete nextFields[f.key];
                              onUpdateMapping(activeAuditTab.title, activeMapping.role, nextFields);
                            }}
                            className={`w-full px-2.5 py-1.5 text-xs border rounded-md ${
                              currentVal
                                ? 'border-emerald-300 bg-emerald-50/40 text-slate-900'
                                : 'border-slate-300 bg-white text-slate-500'
                            }`}
                          >
                            <option value="">-- Tidak Dipetakan --</option>
                            {activeAuditTab.headers.map((h) => (
                              <option key={h} value={h}>
                                {h}
                              </option>
                            ))}
                          </select>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeAuditTab && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-5 py-3.5 border-b border-slate-200">
                <h4 className="text-sm font-display font-bold text-slate-900">
                  Pratinjau 6 Baris Data Awal — &ldquo;{activeAuditTab.title}&rdquo;
                </h4>
                <p className="text-xs text-slate-500">
                  Data dimulai dari baris ke-{activeAuditTab.dataStartRowIndex + 1} (header baris ke-{activeAuditTab.headerRowIndex + 1}).
                </p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-[11px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                      {activeAuditTab.headers.slice(0, 14).map((h, i) => (
                        <th key={i} className="py-2 px-2.5 font-semibold whitespace-nowrap">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {activeAuditTab.formattedValues
                      .slice(activeAuditTab.dataStartRowIndex, activeAuditTab.dataStartRowIndex + 6)
                      .map((row, rIdx) => (
                        <tr key={rIdx}>
                          {activeAuditTab.headers.slice(0, 14).map((_, cIdx) => (
                            <td key={cIdx} className="py-1.5 px-2.5 text-slate-700 whitespace-nowrap max-w-[180px] truncate">
                              {row[cIdx] || '-'}
                            </td>
                          ))}
                        </tr>
                      ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Apps Script Export Panel */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-display font-bold text-slate-900">
              Ekspor Skrip Google Apps Script (Code.gs)
            </h3>
            <p className="text-xs text-slate-500">
              Gunakan skrip read-only ini jika Anda ingin menghubungkan spreadsheet tanpa login OAuth per browser (misalnya pada hosting statis GitHub Pages).
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_CODE);
                setCopiedCode(true);
                setTimeout(() => setCopiedCode(false), 2000);
              }}
              className="px-3 py-1.5 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5"
            >
              {copiedCode ? <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copiedCode ? 'Tersalin' : 'Salin Code.gs'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadBlob(
                  new Blob([GOOGLE_APPS_SCRIPT_CODE], { type: 'text/plain' }),
                  'Code.gs'
                )
              }
              className="px-3 py-1.5 text-xs font-medium bg-[#114D91] text-white rounded-lg hover:bg-[#0B3668] flex items-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh Code.gs</span>
            </button>
          </div>
        </div>

        <pre className="p-4 bg-slate-900 text-slate-100 rounded-lg text-[11px] font-mono overflow-x-auto max-h-60 leading-relaxed">
          {GOOGLE_APPS_SCRIPT_CODE}
        </pre>
      </div>
    </div>
  );
};
