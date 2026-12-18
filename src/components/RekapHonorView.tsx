import React, { useState } from 'react';
import {
  CheckSquare,
  Square,
  Eye,
  FileDown,
  Archive,
  AlertTriangle,
  CheckCircle2,
  Printer,
  FileSpreadsheet,
  ShieldAlert,
} from 'lucide-react';
import { AppSettings, LecturerHonorRecord, UserRole } from '../types';
import { formatRupiah } from '../utils/terbilang';

interface RekapHonorViewProps {
  records: LecturerHonorRecord[];
  settings: AppSettings;
  userRole: UserRole;
  onAcknowledgeDiscrepancy: (npp: string) => void;
  onPreview: (record: LecturerHonorRecord) => void;
  onGenerateSingle: (record: LecturerHonorRecord) => Promise<void>;
  onGenerateBatchZip: (selected: LecturerHonorRecord[]) => Promise<void>;
  onExportExcel: () => void;
  onPrintSummary: () => void;
}

export const RekapHonorView: React.FC<RekapHonorViewProps> = ({
  records,
  userRole,
  onAcknowledgeDiscrepancy,
  onPreview,
  onGenerateSingle,
  onGenerateBatchZip,
  onExportExcel,
  onPrintSummary,
}) => {
  const [selectedKeys, setSelectedKeys] = useState<Set<string>>(new Set());
  const [isBusy, setIsBusy] = useState(false);
  const [actionNotice, setActionNotice] = useState<{ type: 'error' | 'info'; text: string } | null>(null);

  const canGenerate = userRole !== 'Viewer';
  const rowKey = (r: LecturerHonorRecord) => `${r.npp}__${r.periode}`;

  const toggleRow = (r: LecturerHonorRecord) => {
    const k = rowKey(r);
    setSelectedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(k)) next.delete(k);
      else next.add(k);
      return next;
    });
  };

  const selectAll = () => {
    setSelectedKeys(new Set(records.map(rowKey)));
  };

  const clearSelection = () => {
    setSelectedKeys(new Set());
  };

  const selectedRecords = records.filter((r) => selectedKeys.has(rowKey(r)));

  const handleBatch = async (targets: LecturerHonorRecord[]) => {
    setActionNotice(null);
    if (targets.length === 0) {
      setActionNotice({ type: 'error', text: 'Pilih minimal satu dosen terlebih dahulu.' });
      return;
    }

    const unvalidated = targets.filter((r) => r.reconciliationStatus === 'selisih');
    if (unvalidated.length > 0) {
      setActionNotice({
        type: 'error',
        text: `Pembuatan slip ditahan: terdapat ${unvalidated.length} dosen dengan selisih rekonsiliasi yang belum divalidasi (${unvalidated
          .map((u) => u.namaDosen)
          .slice(0, 3)
          .join(', ')}). Periksa atau klik "Validasi" terlebih dahulu.`,
      });
      return;
    }

    setIsBusy(true);
    try {
      if (targets.length === 1) {
        await onGenerateSingle(targets[0]);
        setActionNotice({
          type: 'info',
          text: `Slip PDF untuk ${targets[0].namaDosen} berhasil diunduh dan dicatat ke riwayat.`,
        });
      } else {
        await onGenerateBatchZip(targets);
        setActionNotice({
          type: 'info',
          text: `${targets.length} slip PDF berhasil dikemas menjadi satu arsip ZIP dan dicatat ke riwayat.`,
        });
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Batch Action & Reconciliation Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900">
              Rekap Honor, Rekonsiliasi &amp; Generate Slip Massal
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Bandingkan nilai spreadsheet terhadap kalkulasi komponen sebelum membuat PDF individual maupun arsip ZIP.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onExportExcel}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              <span>Ekspor Excel</span>
            </button>
            <button
              type="button"
              onClick={onPrintSummary}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Cetak Rekap</span>
            </button>
          </div>
        </div>

        {/* Mass Action Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={selectAll}
              className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>Pilih Semua</span>
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="px-3 py-1.5 text-xs font-medium bg-slate-100 text-slate-700 rounded-lg hover:bg-slate-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Square className="w-3.5 h-3.5" />
              <span>Batalkan Pilihan</span>
            </button>
            <span className="text-xs text-slate-500 ml-1 font-mono tabular-nums">
              {selectedRecords.length} terpilih
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!canGenerate || isBusy || selectedRecords.length !== 1}
              onClick={() => selectedRecords[0] && onPreview(selectedRecords[0])}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Pratinjau Slip</span>
            </button>

            <button
              type="button"
              disabled={!canGenerate || isBusy || selectedRecords.length === 0}
              onClick={() => handleBatch(selectedRecords)}
              className="px-3.5 py-2 text-xs font-medium bg-[#114D91] text-white rounded-lg hover:bg-[#0B3668] disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap"
            >
              {selectedRecords.length > 1 ? (
                <Archive className="w-3.5 h-3.5" />
              ) : (
                <FileDown className="w-3.5 h-3.5" />
              )}
              <span>
                {selectedRecords.length > 1
                  ? `Download ZIP (${selectedRecords.length})`
                  : 'Generate & Download PDF'}
              </span>
            </button>

            <button
              type="button"
              disabled={!canGenerate || isBusy || records.length === 0}
              onClick={() => handleBatch(records)}
              className="px-3.5 py-2 text-xs font-semibold bg-[#F3BC45] text-slate-950 rounded-lg hover:bg-[#e5ae34] disabled:opacity-40 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Archive className="w-3.5 h-3.5" />
              <span>Generate Semua ({records.length})</span>
            </button>
          </div>
        </div>

        {actionNotice && (
          <div
            className={`p-3 rounded-lg border text-xs flex items-start gap-2 ${
              actionNotice.type === 'error'
                ? 'bg-red-50 border-red-200 text-red-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
            <span>{actionNotice.text}</span>
          </div>
        )}
      </div>

      {/* Reconciliation Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-3 w-10 text-center">
                  <input
                    type="checkbox"
                    checked={records.length > 0 && selectedKeys.size === records.length}
                    onChange={(e) => (e.target.checked ? selectAll() : clearSelection())}
                    aria-label="Pilih semua baris"
                  />
                </th>
                <th className="py-3 px-3">NPP / Dosen</th>
                <th className="py-3 px-3">Periode</th>
                <th className="py-3 px-3 text-right">Kotor (Sheet)</th>
                <th className="py-3 px-3 text-right">Kalkulasi App</th>
                <th className="py-3 px-3 text-right">Selisih</th>
                <th className="py-3 px-3 text-right">Pajak</th>
                <th className="py-3 px-3 text-right">Honor Bersih</th>
                <th className="py-3 px-3">Rekonsiliasi</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {records.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500">
                    Belum ada data rekap honor untuk ditampilkan.
                  </td>
                </tr>
              ) : (
                records.map((r) => {
                  const key = rowKey(r);
                  const checked = selectedKeys.has(key);
                  const hasDiff = Math.abs(r.selisihKotor) > 1 || Math.abs(r.selisihBersih) > 1;
                  return (
                    <tr
                      key={key}
                      className={`hover:bg-slate-50/80 transition-colors ${
                        checked ? 'bg-[#114D91]/[0.03]' : ''
                      }`}
                    >
                      <td className="py-2.5 px-3 text-center">
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleRow(r)}
                          aria-label={`Pilih ${r.namaDosen}`}
                        />
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-medium text-slate-900">{r.namaDosen}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {r.npp} · {r.totalPenugasan} jaga
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{r.periode}</td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                        {r.spreadsheetHonorKotor !== null
                          ? formatRupiah(r.spreadsheetHonorKotor)
                          : '-'}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                        {formatRupiah(r.calculatedHonorKotor)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono tabular-nums font-medium ${
                          hasDiff ? 'text-red-700' : 'text-slate-500'
                        }`}
                      >
                        {r.selisihKotor === 0 ? 'Rp 0' : formatRupiah(r.selisihKotor)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                        {formatRupiah(r.effectivePajak)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatRupiah(r.effectiveHonorBersih)}
                      </td>
                      <td className="py-2.5 px-3 whitespace-nowrap">
                        {r.reconciliationStatus === 'selisih' ? (
                          <div className="flex items-center gap-2">
                            <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                              <AlertTriangle className="w-3.5 h-3.5" />
                              <span>Selisih</span>
                            </span>
                            {canGenerate && (
                              <button
                                type="button"
                                onClick={() => onAcknowledgeDiscrepancy(r.npp)}
                                className="px-2 py-0.5 text-[11px] font-medium bg-amber-100 text-amber-900 rounded hover:bg-amber-200"
                              >
                                Validasi
                              </button>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Tervalidasi</span>
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                        <button
                          type="button"
                          onClick={() => onPreview(r)}
                          className="px-2.5 py-1 text-[11px] font-medium border border-slate-300 text-slate-700 rounded hover:bg-slate-100"
                        >
                          Pratinjau
                        </button>
                        <button
                          type="button"
                          disabled={!canGenerate || r.reconciliationStatus === 'selisih'}
                          onClick={() => handleBatch([r])}
                          className="px-2.5 py-1 text-[11px] font-medium bg-[#114D91] text-white rounded hover:bg-[#0B3668] disabled:opacity-40"
                        >
                          PDF
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
