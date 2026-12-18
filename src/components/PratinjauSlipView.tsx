import React, { useMemo, useState } from 'react';
import {
  FileDown,
  Printer,
  ChevronLeft,
  ChevronRight,
  RotateCcw,
  AlertTriangle,
} from 'lucide-react';
import {
  AppSettings,
  LecturerHonorRecord,
  SlipPreviewOverrides,
  UserRole,
} from '../types';
import {
  formatRupiah,
  formatTanggalIndonesia,
  terbilangRupiah,
} from '../utils/terbilang';
import { buildSlipMeta } from '../services/pdfGenerator';

interface PratinjauSlipViewProps {
  records: LecturerHonorRecord[];
  selectedRecord: LecturerHonorRecord | null;
  onSelectRecord: (r: LecturerHonorRecord) => void;
  settings: AppSettings;
  userRole: UserRole;
  isSimulation: boolean;
  onDownloadPdf: (
    record: LecturerHonorRecord,
    overrides: SlipPreviewOverrides
  ) => Promise<void>;
}

const ROWS_PER_SCHEDULE_PAGE_2 = 12;
const ROWS_PER_SCHEDULE_NEXT = 22;

export const PratinjauSlipView: React.FC<PratinjauSlipViewProps> = ({
  records,
  selectedRecord,
  onSelectRecord,
  settings,
  userRole,
  isSimulation,
  onDownloadPdf,
}) => {
  const activeRecord = selectedRecord || records[0] || null;
  const [overrides, setOverrides] = useState<SlipPreviewOverrides>({});
  const [currentPage, setCurrentPage] = useState(1);
  const [downloading, setDownloading] = useState(false);

  const canGenerate = userRole !== 'Viewer';

  const schedulePages = useMemo(() => {
    if (!activeRecord) return [[]];
    const items = activeRecord.assignments;
    if (items.length <= ROWS_PER_SCHEDULE_PAGE_2) {
      return [items];
    }
    const pages = [items.slice(0, ROWS_PER_SCHEDULE_PAGE_2)];
    let idx = ROWS_PER_SCHEDULE_PAGE_2;
    while (idx < items.length) {
      pages.push(items.slice(idx, idx + ROWS_PER_SCHEDULE_NEXT));
      idx += ROWS_PER_SCHEDULE_NEXT;
    }
    return pages;
  }, [activeRecord]);

  const totalPages = 1 + schedulePages.length;
  const safePage = Math.min(currentPage, totalPages);

  if (!activeRecord) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-12 text-center text-sm text-slate-500">
        Belum ada data dosen yang tersedia untuk dipratinjau. Silakan hubungkan Google Spreadsheet atau muat data terlebih dahulu.
      </div>
    );
  }

  const previewMeta = buildSlipMeta(activeRecord, settings, 1);
  const hideZero = overrides.hideZeroComponents ?? settings.hideZeroComponents;
  const showNominalPage2 = overrides.showNominalOnPage2 ?? settings.showNominalOnPage2;
  const bankName = overrides.namaBank ?? activeRecord.namaBank;
  const accountNo = overrides.nomorRekening ?? activeRecord.nomorRekening;
  const printDateStr = formatTanggalIndonesia(overrides.tanggalCetak ?? settings.printDate);

  const chairmanName = overrides.ketuaPelaksanaNama ?? settings.chairmanName;
  const chairmanTitle = overrides.ketuaPelaksanaJabatan ?? settings.chairmanTitle;
  const viceDeanName = overrides.wakilDekanNama ?? settings.viceDeanName;
  const viceDeanTitle = overrides.wakilDekanJabatan ?? settings.viceDeanTitle;
  const deanName = overrides.dekanNama ?? settings.deanName;
  const deanTitle = overrides.dekanJabatan ?? settings.deanTitle;

  const visibleComponents = hideZero
    ? activeRecord.components.filter((c) => c.total !== 0)
    : activeRecord.components;

  const handleDownload = async () => {
    setDownloading(true);
    try {
      await onDownloadPdf(activeRecord, overrides);
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
      {/* Left Editor Panel (Temporary Overrides for This PDF Only) */}
      <div className="xl:col-span-4 bg-white border border-slate-200 rounded-xl p-5 space-y-4 no-print">
        <div>
          <h2 className="text-sm font-display font-bold text-slate-900">
            Pengaturan &amp; Koreksi Pratinjau
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Perubahan di panel ini hanya berlaku untuk dokumen PDF yang akan dicetak dan tidak mengubah spreadsheet sumber.
          </p>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Pilih Dosen Penerima
          </label>
          <select
            value={`${activeRecord.npp}__${activeRecord.periode}`}
            onChange={(e) => {
              const found = records.find((r) => `${r.npp}__${r.periode}` === e.target.value);
              if (found) {
                onSelectRecord(found);
                setOverrides({});
                setCurrentPage(1);
              }
            }}
            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          >
            {records.map((r) => (
              <option key={`${r.npp}__${r.periode}`} value={`${r.npp}__${r.periode}`}>
                {r.namaDosen} ({r.periode})
              </option>
            ))}
          </select>
        </div>

        {activeRecord.reconciliationStatus === 'selisih' && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800 flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
            <span>
              Dosen ini memiliki selisih rekonsiliasi. Lakukan validasi di menu Rekap Honor sebelum mengunduh slip resmi.
            </span>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Nama Bank</label>
            <input
              type="text"
              value={overrides.namaBank ?? activeRecord.namaBank}
              onChange={(e) => setOverrides((o) => ({ ...o, namaBank: e.target.value }))}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">No. Rekening</label>
            <input
              type="text"
              value={overrides.nomorRekening ?? activeRecord.nomorRekening}
              onChange={(e) => setOverrides((o) => ({ ...o, nomorRekening: e.target.value }))}
              className="w-full px-2.5 py-1.5 text-xs font-mono border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">Tanggal Cetak</label>
          <input
            type="date"
            value={overrides.tanggalCetak ?? settings.printDate}
            onChange={(e) => setOverrides((o) => ({ ...o, tanggalCetak: e.target.value }))}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
          />
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Ketua Pelaksana Ujian
          </label>
          <input
            type="text"
            value={chairmanName}
            onChange={(e) => setOverrides((o) => ({ ...o, ketuaPelaksanaNama: e.target.value }))}
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Wakil Dekan</label>
            <input
              type="text"
              value={viceDeanName}
              onChange={(e) => setOverrides((o) => ({ ...o, wakilDekanNama: e.target.value }))}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">Dekan</label>
            <input
              type="text"
              value={deanName}
              onChange={(e) => setOverrides((o) => ({ ...o, dekanNama: e.target.value }))}
              className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div>
          <label className="block text-[11px] font-medium text-slate-600 mb-1">
            Catatan Tambahan (Halaman 2)
          </label>
          <textarea
            rows={2}
            value={overrides.catatan ?? ''}
            onChange={(e) => setOverrides((o) => ({ ...o, catatan: e.target.value }))}
            placeholder="Opsional: catatan koreksi jadwal atau keterangan tambahan..."
            className="w-full px-2.5 py-1.5 text-xs border border-slate-300 rounded-md"
          />
        </div>

        <div className="space-y-2 pt-1 text-xs">
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={hideZero}
              onChange={(e) =>
                setOverrides((o) => ({ ...o, hideZeroComponents: e.target.checked }))
              }
            />
            <span className="text-slate-700">Sembunyikan komponen bernilai Rp 0</span>
          </label>
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showNominalPage2}
              onChange={(e) =>
                setOverrides((o) => ({ ...o, showNominalOnPage2: e.target.checked }))
              }
            />
            <span className="text-slate-700">Tampilkan nominal honor pada halaman 2</span>
          </label>
        </div>

        <div className="pt-3 border-t border-slate-100 flex flex-col gap-2">
          <button
            type="button"
            disabled={!canGenerate || downloading || activeRecord.reconciliationStatus === 'selisih'}
            onClick={handleDownload}
            className="w-full py-2.5 px-4 bg-[#114D91] text-white text-xs font-medium rounded-lg hover:bg-[#0B3668] disabled:opacity-40 flex items-center justify-center gap-2"
          >
            <FileDown className="w-4 h-4" />
            <span>{downloading ? 'Menghasilkan PDF...' : 'Download PDF Resmi'}</span>
          </button>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="py-2 px-3 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 flex items-center justify-center gap-1.5"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak</span>
            </button>
            <button
              type="button"
              onClick={() => setOverrides({})}
              className="py-2 px-3 bg-white border border-slate-300 text-slate-700 text-xs font-medium rounded-lg hover:bg-slate-50 flex items-center justify-center gap-1.5"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          </div>
        </div>
      </div>

      {/* Right Live Document Canvas */}
      <div className="xl:col-span-8 space-y-4">
        {/* Pagination Bar */}
        <div className="bg-white border border-slate-200 rounded-xl px-4 py-3 flex items-center justify-between no-print">
          <div className="text-xs text-slate-600">
            Menampilkan <strong className="text-slate-900">Halaman {safePage}</strong> dari{' '}
            <strong className="text-slate-900">{totalPages}</strong>
            <span className="mx-2 text-slate-300">·</span>
            <span className="font-mono text-[11px] text-slate-500">{previewMeta.filename}</span>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40"
              aria-label="Halaman sebelumnya"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setCurrentPage(p)}
                className={`px-2.5 py-1 text-xs font-mono rounded-md ${
                  safePage === p
                    ? 'bg-[#114D91] text-white font-semibold'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                {p}
              </button>
            ))}
            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 border border-slate-300 rounded-md hover:bg-slate-50 disabled:opacity-40"
              aria-label="Halaman berikutnya"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* A4 Sheet Preview Surface */}
        <div className="bg-white border border-slate-300 rounded-xl p-8 lg:p-10 shadow-xs text-slate-900 text-xs leading-relaxed">
          {/* Kop UDINUS */}
          <div className="flex items-center justify-between pb-3 border-b-2 border-[#114D91] mb-1">
            <div className="flex items-center gap-3.5">
              <div className="w-12 h-12 rounded-md bg-[#114D91] border-2 border-[#F3BC45] flex items-center justify-center shrink-0">
                <span className="text-white font-display font-extrabold text-sm">UDN</span>
              </div>
              <div>
                <div className="font-display font-bold text-base text-[#114D91]">
                  {settings.universityName}
                </div>
                <div className="font-display font-bold text-xs text-slate-800">
                  {settings.facultyName}
                </div>
                <div className="text-[11px] text-slate-500">{settings.universityAddress}</div>
              </div>
            </div>
            {isSimulation && (
              <span className="text-[11px] font-bold text-amber-800 border border-amber-300 bg-amber-50 px-2 py-0.5 rounded">
                SIMULASI
              </span>
            )}
          </div>
          <div className="h-0.5 bg-[#F3BC45] mb-6" />

          {safePage === 1 ? (
            /* PAGE 1: SLIP HONORARIUM */
            <div className="space-y-5">
              <div className="text-center">
                <h3 className="text-base font-display font-bold tracking-wide text-slate-900">
                  SLIP HONORARIUM
                </h3>
                <p className="text-[11px] font-mono text-slate-500">
                  No. Slip: {previewMeta.slipNumber}
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-1.5 bg-slate-50 border border-slate-200 rounded-lg p-4">
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Nama Penerima</span>
                  <span className="font-semibold text-right">{activeRecord.namaDosen}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Periode Ujian</span>
                  <span className="font-semibold text-right">{activeRecord.periode}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">NPP</span>
                  <span className="font-mono font-semibold text-right">{activeRecord.npp}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Tahun Akademik</span>
                  <span className="font-semibold text-right">{activeRecord.tahunAkademik}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Nama Bank</span>
                  <span className="font-semibold text-right">{bankName || '-'}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Tanggal Cetak</span>
                  <span className="font-semibold text-right">{printDateStr}</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Nomor Rekening</span>
                  <span className="font-mono font-semibold text-right">
                    {accountNo || 'Belum dilengkapi'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Total Penugasan</span>
                  <span className="font-mono font-semibold text-right">
                    {activeRecord.totalPenugasan} jaga
                  </span>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-200">
                <thead>
                  <tr className="bg-[#114D91] text-white text-[11px]">
                    <th className="py-2 px-3 border border-slate-200 w-10 text-center">No</th>
                    <th className="py-2 px-3 border border-slate-200 text-left">Komponen Honor</th>
                    <th className="py-2 px-3 border border-slate-200 text-right w-16">Jumlah</th>
                    <th className="py-2 px-3 border border-slate-200 text-right w-28">Tarif</th>
                    <th className="py-2 px-3 border border-slate-200 text-right w-32">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(visibleComponents.length > 0
                    ? visibleComponents
                    : [
                        {
                          key: 'main',
                          label: 'Honorarium Penugasan Ujian',
                          jumlah: 1,
                          tarif: activeRecord.effectiveHonorKotor,
                          total: activeRecord.effectiveHonorKotor,
                        },
                      ]
                  ).map((c, idx) => (
                    <tr key={c.key} className="border-b border-slate-200">
                      <td className="py-2 px-3 border-r border-slate-200 text-center font-mono">
                        {idx + 1}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200">{c.label}</td>
                      <td className="py-2 px-3 border-r border-slate-200 text-right font-mono tabular-nums">
                        {c.jumlah || 1}
                      </td>
                      <td className="py-2 px-3 border-r border-slate-200 text-right font-mono tabular-nums">
                        {c.tarif !== null ? formatRupiah(c.tarif) : '-'}
                      </td>
                      <td className="py-2 px-3 text-right font-mono tabular-nums font-semibold">
                        {formatRupiah(c.total)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              {/* Totals + Terbilang */}
              <div className="border border-slate-300 rounded-lg p-4 space-y-2">
                <div className="flex justify-between">
                  <span className="text-slate-600">Total Honor Kotor</span>
                  <span className="font-mono tabular-nums font-semibold">
                    {formatRupiah(activeRecord.effectiveHonorKotor)}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">
                    Potongan Pajak (PPh {settings.taxRatePercent}%)
                  </span>
                  <span className="font-mono tabular-nums font-semibold text-red-700">
                    - {formatRupiah(activeRecord.effectivePajak)}
                  </span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-[#114D91]">
                  <span>Total Honor Bersih Diterima</span>
                  <span className="font-mono tabular-nums">
                    {formatRupiah(activeRecord.effectiveHonorBersih)}
                  </span>
                </div>
                <p className="pt-1 text-[11px] italic text-slate-700">
                  Terbilang: {terbilangRupiah(activeRecord.effectiveHonorBersih)}
                </p>
              </div>

              {/* Signatures */}
              <div className="grid grid-cols-2 gap-8 pt-6 text-center">
                <div>
                  <p>Penerima Honorarium,</p>
                  <div className="h-14" />
                  <p className="font-bold">{activeRecord.namaDosen}</p>
                  <p className="text-[11px] font-mono text-slate-500">NPP: {activeRecord.npp}</p>
                </div>
                <div>
                  <p>Semarang, {printDateStr}</p>
                  <p>{chairmanTitle},</p>
                  <div className="h-10" />
                  <p className="font-bold">{chairmanName}</p>
                  <p className="text-[11px] font-mono text-slate-500">
                    NPP: {settings.chairmanNpp || '-'}
                  </p>
                </div>
              </div>
            </div>
          ) : (
            /* PAGE 2+ : REKAP JUMLAH JAGA & RINCIAN JADWAL */
            <div className="space-y-5">
              <div className="text-center">
                <h3 className="text-sm font-display font-bold tracking-wide text-slate-900">
                  REKAP JUMLAH JAGA DAN RINCIAN JADWAL PENUGASAN
                </h3>
                <p className="text-[11px] text-slate-500">
                  {activeRecord.namaDosen} (NPP: {activeRecord.npp}) · Periode {activeRecord.periode}{' '}
                  {activeRecord.tahunAkademik}
                </p>
              </div>

              {safePage === 2 && (
                <div>
                  <h4 className="text-xs font-bold text-[#114D91] mb-2">
                    Tabel B — Rekap Jumlah Penugasan
                  </h4>
                  <table className="w-full border-collapse border border-slate-200">
                    <thead>
                      <tr className="bg-[#114D91] text-white text-[11px]">
                        <th className="py-1.5 px-3 border border-slate-200 w-10 text-center">No</th>
                        <th className="py-1.5 px-3 border border-slate-200 text-left">
                          Kategori Penugasan
                        </th>
                        <th className="py-1.5 px-3 border border-slate-200 text-right w-20">
                          Jumlah
                        </th>
                        {showNominalPage2 && (
                          <th className="py-1.5 px-3 border border-slate-200 text-right w-32">
                            Nominal Referensi
                          </th>
                        )}
                      </tr>
                    </thead>
                    <tbody>
                      {(activeRecord.rekapJaga.length > 0
                        ? activeRecord.rekapJaga
                        : [
                            {
                              key: 'default',
                              label: 'Penugasan Terdaftar',
                              jumlah: activeRecord.totalPenugasan,
                              nominal: activeRecord.effectiveHonorKotor,
                            },
                          ]
                      ).map((b, idx) => (
                        <tr key={b.key} className="border-b border-slate-200">
                          <td className="py-1.5 px-3 border-r border-slate-200 text-center font-mono">
                            {idx + 1}
                          </td>
                          <td className="py-1.5 px-3 border-r border-slate-200">{b.label}</td>
                          <td className="py-1.5 px-3 border-r border-slate-200 text-right font-mono tabular-nums">
                            {b.jumlah}
                          </td>
                          {showNominalPage2 && (
                            <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                              {formatRupiah(b.nominal)}
                            </td>
                          )}
                        </tr>
                      ))}
                      <tr className="bg-slate-100 font-bold">
                        <td className="py-1.5 px-3 border-r border-slate-200" />
                        <td className="py-1.5 px-3 border-r border-slate-200">Total Jumlah Jaga</td>
                        <td className="py-1.5 px-3 border-r border-slate-200 text-right font-mono tabular-nums">
                          {activeRecord.totalPenugasan}
                        </td>
                        {showNominalPage2 && (
                          <td className="py-1.5 px-3 text-right font-mono tabular-nums">
                            {formatRupiah(activeRecord.effectiveHonorKotor)}
                          </td>
                        )}
                      </tr>
                    </tbody>
                  </table>
                </div>
              )}

              <div>
                <h4 className="text-xs font-bold text-[#114D91] mb-2">
                  Tabel C — Rincian Jadwal Jaga ({activeRecord.assignments.length} Jadwal
                  {totalPages > 2 ? ` · Lanjutan Bagian ${safePage - 1}` : ''})
                </h4>
                <table className="w-full border-collapse border border-slate-200">
                  <thead>
                    <tr className="bg-[#114D91] text-white text-[11px]">
                      <th className="py-1.5 px-2.5 border border-slate-200 w-10 text-center">No</th>
                      <th className="py-1.5 px-2.5 border border-slate-200 text-left">
                        Jenis Penugasan
                      </th>
                      <th className="py-1.5 px-2.5 border border-slate-200 text-left">
                        Mata Kuliah
                      </th>
                      <th className="py-1.5 px-2.5 border border-slate-200 text-left w-24">
                        Tanggal
                      </th>
                      <th className="py-1.5 px-2.5 border border-slate-200 text-left w-24">Jam</th>
                    </tr>
                  </thead>
                  <tbody>
                    {schedulePages[safePage - 2]?.length ? (
                      schedulePages[safePage - 2].map((a, idx) => {
                        const globalIndex =
                          safePage === 2
                            ? idx + 1
                            : ROWS_PER_SCHEDULE_PAGE_2 +
                              (safePage - 3) * ROWS_PER_SCHEDULE_NEXT +
                              idx +
                              1;
                        return (
                          <tr key={a.id} className="border-b border-slate-200">
                            <td className="py-1.5 px-2.5 border-r border-slate-200 text-center font-mono">
                              {globalIndex}
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200">
                              {a.jenisPenugasan}
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200">
                              {a.mataKuliah}
                            </td>
                            <td className="py-1.5 px-2.5 border-r border-slate-200 font-mono tabular-nums">
                              {a.tanggal}
                            </td>
                            <td className="py-1.5 px-2.5 font-mono tabular-nums">{a.jam}</td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td colSpan={5} className="py-4 text-center text-slate-500">
                          Tidak ada rincian jadwal penugasan tercatat.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {safePage === totalPages && (
                <div className="space-y-4 pt-2">
                  <p className="text-[11px] text-slate-500">
                    {overrides.catatan ||
                      'Catatan: Rincian jadwal dan komponen honor disusun berdasarkan data penugasan resmi fakultas pada periode ujian aktif.'}
                  </p>

                  <div className="grid grid-cols-3 gap-4 pt-3 text-center">
                    <div>
                      <p>Menyetujui,</p>
                      <p>{viceDeanTitle}</p>
                      <div className="h-12" />
                      <p className="font-bold">{viceDeanName}</p>
                    </div>
                    <div>
                      <p>Mengetahui,</p>
                      <p>{deanTitle}</p>
                      <div className="h-12" />
                      <p className="font-bold">{deanName}</p>
                    </div>
                    <div>
                      <p>Semarang, {printDateStr}</p>
                      <p>{chairmanTitle}</p>
                      <div className="h-12" />
                      <p className="font-bold">{chairmanName}</p>
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="mt-8 pt-3 border-t border-slate-200 flex items-center justify-between text-[10px] text-slate-400 font-mono">
            <span>ID Generasi: {previewMeta.generationId}</span>
            <span>
              Halaman {safePage} dari {totalPages}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
