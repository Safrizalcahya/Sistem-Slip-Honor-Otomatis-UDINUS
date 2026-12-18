import React from 'react';
import {
  FileSpreadsheet,
  Download,
  Printer,
  AlertTriangle,
  ArrowRight,
  RefreshCw,
} from 'lucide-react';
import {
  AppSettings,
  ConnectionMode,
  DataAnomaly,
  LecturerHonorRecord,
  NavTab,
} from '../types';
import { formatRupiah } from '../utils/terbilang';

interface DashboardViewProps {
  records: LecturerHonorRecord[];
  allRecordsCount: number;
  anomalies: DataAnomaly[];
  settings: AppSettings;
  connectionMode: ConnectionMode;
  lastSyncAt: string | null;
  availablePeriods: string[];
  availableYears: string[];
  availableFaculties: string[];
  filterPeriod: string;
  filterYear: string;
  filterFaculty: string;
  filterSearch: string;
  filterStatus: 'semua' | 'sudah' | 'belum';
  onChangeFilterPeriod: (v: string) => void;
  onChangeFilterYear: (v: string) => void;
  onChangeFilterFaculty: (v: string) => void;
  onChangeFilterSearch: (v: string) => void;
  onChangeFilterStatus: (v: 'semua' | 'sudah' | 'belum') => void;
  onNavigate: (tab: NavTab) => void;
  onSyncNow: () => void;
  onExportExcel: () => void;
  onPrintSummary: () => void;
  isSyncing: boolean;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  records,
  anomalies,
  settings,
  connectionMode,
  lastSyncAt,
  availablePeriods,
  availableYears,
  availableFaculties,
  filterPeriod,
  filterYear,
  filterFaculty,
  filterSearch,
  filterStatus,
  onChangeFilterPeriod,
  onChangeFilterYear,
  onChangeFilterFaculty,
  onChangeFilterSearch,
  onChangeFilterStatus,
  onNavigate,
  onSyncNow,
  onExportExcel,
  onPrintSummary,
  isSyncing,
}) => {
  const totalRecipients = records.length;
  const totalHonorKotor = records.reduce((s, r) => s + r.effectiveHonorKotor, 0);
  const totalPajak = records.reduce((s, r) => s + r.effectivePajak, 0);
  const totalHonorBersih = records.reduce((s, r) => s + r.effectiveHonorBersih, 0);
  const generatedCount = records.filter((r) => r.isGenerated).length;
  const ungeneratedCount = totalRecipients - generatedCount;

  const reconciliationErrors = records.filter((r) => r.reconciliationStatus === 'selisih').length;
  const missingBankCount = records.filter((r) => !r.nomorRekening).length;

  const connectionLabel =
    connectionMode === 'google_oauth'
      ? 'Google Sheets API (Read-Only)'
      : connectionMode === 'apps_script'
      ? 'Apps Script Web App (Read-Only)'
      : connectionMode === 'excel_import'
      ? 'Impor File Excel / CSV Lokal'
      : connectionMode === 'demo_simulation'
      ? 'Mode Simulasi (Data Contoh)'
      : 'Belum Terhubung';

  return (
    <div className="space-y-6">
      {/* Context Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
            <span className="font-medium text-slate-700">{settings.facultyName}</span>
            <span aria-hidden="true">·</span>
            <span>Periode Aktif: <strong className="text-slate-900">{filterPeriod === 'SEMUA' ? 'Semua Periode' : filterPeriod}</strong></span>
            <span aria-hidden="true">·</span>
            <span>Sinkronisasi: <strong className="text-slate-900">{connectionLabel}</strong></span>
            {lastSyncAt && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {new Date(lastSyncAt).toLocaleString('id-ID')}
                </span>
              </>
            )}
          </div>
          <h2 className="text-lg font-display font-bold text-slate-900">
            Ringkasan Honorarium &amp; Status Pembuatan Slip
          </h2>
          <p className="text-xs text-slate-600">
            <span className="font-mono tabular-nums font-semibold text-emerald-700">{generatedCount}</span> dosen sudah dibuatkan slip
            <span className="mx-2 text-slate-300">/</span>
            <span className="font-mono tabular-nums font-semibold text-amber-700">{ungeneratedCount}</span> dosen belum dibuatkan slip
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onSyncNow}
            disabled={isSyncing}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
            <span>{isSyncing ? 'Menyinkronkan...' : 'Refresh Data'}</span>
          </button>
          <button
            type="button"
            onClick={onExportExcel}
            className="px-3.5 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Excel</span>
          </button>
          <button
            type="button"
            onClick={onPrintSummary}
            className="px-3.5 py-2 text-xs font-medium bg-[#114D91] text-white rounded-lg hover:bg-[#0B3668] transition-colors flex items-center gap-1.5 whitespace-nowrap"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Cetak Rekap PDF</span>
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Periode Ujian
          </label>
          <select
            value={filterPeriod}
            onChange={(e) => onChangeFilterPeriod(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          >
            <option value="SEMUA">Semua Periode ({availablePeriods.length})</option>
            {availablePeriods.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Tahun Akademik
          </label>
          <select
            value={filterYear}
            onChange={(e) => onChangeFilterYear(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          >
            <option value="SEMUA">Semua Tahun</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Fakultas / Unit
          </label>
          <select
            value={filterFaculty}
            onChange={(e) => onChangeFilterFaculty(e.target.value)}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          >
            <option value="SEMUA">Semua Fakultas / Unit</option>
            {availableFaculties.map((f) => (
              <option key={f} value={f}>
                {f}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Cari Nama Dosen / NPP
          </label>
          <input
            type="text"
            value={filterSearch}
            onChange={(e) => onChangeFilterSearch(e.target.value)}
            placeholder="Ketik nama atau NPP..."
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-500 mb-1">
            Status Generate Slip
          </label>
          <select
            value={filterStatus}
            onChange={(e) => onChangeFilterStatus(e.target.value as 'semua' | 'sudah' | 'belum')}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          >
            <option value="semua">Semua Status</option>
            <option value="sudah">Sudah Digenerate</option>
            <option value="belum">Belum Digenerate</option>
          </select>
        </div>
      </div>

      {/* 4 Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Total Penerima Honor</p>
          <p className="text-2xl font-display font-bold text-slate-900 font-mono tabular-nums">
            {totalRecipients} <span className="text-sm font-sans font-normal text-slate-500">Dosen</span>
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Tervalidasi: {records.filter((r) => r.reconciliationStatus === 'tervalidasi').length} dosen
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Total Honor Kotor</p>
          <p className="text-2xl font-display font-bold text-[#114D91] font-mono tabular-nums">
            {formatRupiah(totalHonorKotor)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Akumulasi seluruh komponen honor
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Total Potongan Pajak</p>
          <p className="text-2xl font-display font-bold text-slate-900 font-mono tabular-nums">
            {formatRupiah(totalPajak)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Tarif acuan PPh: {settings.taxRatePercent}%
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Total Honor Bersih</p>
          <p className="text-2xl font-display font-bold text-emerald-700 font-mono tabular-nums">
            {formatRupiah(totalHonorBersih)}
          </p>
          <p className="text-xs text-slate-500 mt-2">
            Total bersih siap dibayarkan
          </p>
        </div>
      </div>

      {/* Audit & Anomaly Summary + Preview Table */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Operational Alerts */}
        <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="text-sm font-display font-bold text-slate-900 mb-3 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600" />
              <span>Pemeriksaan Kualitas Data</span>
            </h3>

            <div className="divide-y divide-slate-100 text-xs">
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Selisih Rekonsiliasi Honor</span>
                <span className={`font-mono tabular-nums font-semibold ${reconciliationErrors > 0 ? 'text-red-700' : 'text-emerald-700'}`}>
                  {reconciliationErrors} dosen
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Nomor Rekening Kosong</span>
                <span className={`font-mono tabular-nums font-semibold ${missingBankCount > 0 ? 'text-amber-700' : 'text-emerald-700'}`}>
                  {missingBankCount} dosen
                </span>
              </div>
              <div className="py-2.5 flex items-center justify-between">
                <span className="text-slate-600">Total Catatan Anomali</span>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {anomalies.length} temuan
                </span>
              </div>
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <button
              type="button"
              onClick={() => onNavigate('rekap')}
              className="w-full py-2.5 px-4 bg-[#114D91] text-white text-xs font-medium rounded-lg hover:bg-[#0B3668] transition-colors flex items-center justify-center gap-2"
            >
              <span>Buka Rekap &amp; Generate Massal</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('integrasi')}
              className="w-full py-2 px-4 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 transition-colors flex items-center justify-center gap-2"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Audit Struktur &amp; Pemetaan Kolom</span>
            </button>
          </div>
        </div>

        {/* Top Lecturers Overview */}
        <div className="xl:col-span-8 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h3 className="text-sm font-display font-bold text-slate-900">
                Daftar Penerima Honor Aktif
              </h3>
              <p className="text-xs text-slate-500">
                Menampilkan {Math.min(records.length, 8)} dari {records.length} dosen sesuai filter
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('dosen')}
              className="text-xs font-medium text-[#114D91] hover:underline whitespace-nowrap"
            >
              Lihat Semua Dosen
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="py-2.5 px-4">NPP / Nama Dosen</th>
                  <th className="py-2.5 px-3">Periode</th>
                  <th className="py-2.5 px-3 text-right">Jaga</th>
                  <th className="py-2.5 px-3 text-right">Honor Bersih</th>
                  <th className="py-2.5 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {records.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 text-center text-slate-500">
                      Tidak ada data dosen yang cocok dengan filter atau pemetaan kolom belum lengkap.
                    </td>
                  </tr>
                ) : (
                  records.slice(0, 8).map((r) => (
                    <tr key={`${r.npp}-${r.periode}`} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{r.namaDosen}</div>
                        <div className="text-[11px] font-mono text-slate-500">{r.npp}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{r.periode}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {r.totalPenugasan}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatRupiah(r.effectiveHonorBersih)}
                      </td>
                      <td className="py-2.5 px-4">
                        <span
                          className={`text-[11px] font-medium ${
                            r.reconciliationStatus === 'selisih'
                              ? 'text-red-700'
                              : r.isGenerated
                              ? 'text-emerald-700'
                              : 'text-slate-600'
                          }`}
                        >
                          {r.reconciliationStatus === 'selisih'
                            ? 'Perlu Rekonsiliasi'
                            : r.isGenerated
                            ? 'Slip Tersedia'
                            : 'Siap Digenerate'}
                        </span>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
