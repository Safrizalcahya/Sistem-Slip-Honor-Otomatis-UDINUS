import React, { useMemo, useState } from 'react';
import {
  Download,
  Trash2,
  Upload,
  AlertTriangle,
  FileDown,
  Eye,
} from 'lucide-react';
import { SlipHistoryRecord, UserRole } from '../types';
import { formatRupiah } from '../utils/terbilang';
import { downloadBlob, downloadSingleLecturerPdf } from '../services/pdfGenerator';

interface RiwayatSlipViewProps {
  history: SlipHistoryRecord[];
  userRole: UserRole;
  onDeleteItem: (id: string) => Promise<void>;
  onClearAll: () => Promise<void>;
  onImportBackup: (records: SlipHistoryRecord[]) => Promise<number>;
  onPreviewHistory: (item: SlipHistoryRecord) => void;
}

export const RiwayatSlipView: React.FC<RiwayatSlipViewProps> = ({
  history,
  userRole,
  onDeleteItem,
  onClearAll,
  onImportBackup,
  onPreviewHistory,
}) => {
  const [search, setSearch] = useState('');
  const [periodeFilter, setPeriodeFilter] = useState('SEMUA');
  const [confirmClearOpen, setConfirmClearOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const canDelete = userRole === 'Super Admin' || userRole === 'Admin Fakultas';

  const periodOptions = useMemo(
    () => Array.from(new Set(history.map((h) => h.periode))).sort(),
    [history]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((h) => {
      if (periodeFilter !== 'SEMUA' && h.periode !== periodeFilter) return false;
      if (
        q &&
        !h.namaDosen.toLowerCase().includes(q) &&
        !h.npp.toLowerCase().includes(q) &&
        !h.slipNumber.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [history, search, periodeFilter]);

  const handleExportBackup = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        app: 'Sistem Slip Honor Otomatis UDINUS',
        totalRecords: history.length,
        records: history,
      },
      null,
      2
    );
    downloadBlob(
      new Blob([payload], { type: 'application/json' }),
      `BACKUP_RIWAYAT_SLIP_UDINUS_${new Date().toISOString().slice(0, 10)}.json`
    );
  };

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as { records?: SlipHistoryRecord[] } | SlipHistoryRecord[];
      const arr = Array.isArray(parsed) ? parsed : parsed.records || [];
      const count = await onImportBackup(arr);
      setNotice(`Berhasil mengimpor ${count} riwayat slip ke penyimpanan lokal IndexedDB.`);
    } catch {
      setNotice('Gagal membaca file cadangan JSON. Pastikan format file valid.');
    }
    e.target.value = '';
  };

  const handleReDownload = (item: SlipHistoryRecord) => {
    downloadSingleLecturerPdf(
      item.recordSnapshot,
      item.settingsSnapshot,
      {
        slipNumber: item.slipNumber,
        generationId: item.generationId,
        generatedAtIso: item.generatedAt,
        filename: item.filename,
      },
      item.overridesSnapshot,
      item.status === 'Simulasi'
    );
  };

  return (
    <div className="space-y-6">
      {/* Local IndexedDB Storage Warning */}
      <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 flex items-start gap-3 text-xs text-amber-950">
        <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        <div className="space-y-1">
          <p className="font-semibold">Penyimpanan Riwayat Lokal Browser (IndexedDB)</p>
          <p className="text-amber-800 leading-relaxed">
            Riwayat pembuatan slip hanya tersimpan pada browser dan perangkat yang sedang digunakan serta dapat hilang apabila data browser (site data / cache) dibersihkan. Gunakan fitur <strong>Ekspor Cadangan</strong> secara berkala untuk menyimpan arsip JSON.
          </p>
        </div>
      </div>

      {/* Toolbar & Filters */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900">
              Riwayat Pembuatan Slip Honor ({history.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Unduh ulang dokumen PDF resmi yang telah dibuat atau kelola cadangan riwayat lokal.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleExportBackup}
              className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Cadangan</span>
            </button>
            <label className="px-3 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" />
              <span>Impor Cadangan</span>
              <input type="file" accept=".json" className="hidden" onChange={handleImportFile} />
            </label>
            {canDelete && history.length > 0 && (
              <button
                type="button"
                onClick={() => setConfirmClearOpen(true)}
                className="px-3 py-2 text-xs font-medium bg-red-50 border border-red-200 text-red-700 rounded-lg hover:bg-red-100 flex items-center gap-1.5 whitespace-nowrap"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Bersihkan Riwayat</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nomor slip, nama dosen, atau NPP..."
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          />
          <select
            value={periodeFilter}
            onChange={(e) => setPeriodeFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          >
            <option value="SEMUA">Semua Periode</option>
            {periodOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
        </div>

        {notice && (
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-800">
            {notice}
          </div>
        )}
      </div>

      {/* History Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-4">Nomor Slip &amp; ID</th>
                <th className="py-3 px-3">NPP / Nama Dosen</th>
                <th className="py-3 px-3">Periode</th>
                <th className="py-3 px-3">Tanggal Generate</th>
                <th className="py-3 px-3 text-right">Honor Bersih</th>
                <th className="py-3 px-3">Status</th>
                <th className="py-3 px-4 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 text-center text-slate-500">
                    Belum ada riwayat pembuatan slip yang tercatat.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-4">
                      <div className="font-mono font-semibold text-slate-900">{item.slipNumber}</div>
                      <div className="text-[11px] font-mono text-slate-500">{item.generationId}</div>
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{item.namaDosen}</div>
                      <div className="text-[11px] font-mono text-slate-500">{item.npp}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {item.periode} · {item.tahunAkademik}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                      {new Date(item.generatedAt).toLocaleString('id-ID')}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(item.honorBersih)}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`text-[11px] font-medium ${
                          item.status === 'Simulasi' ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {item.status}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-right whitespace-nowrap space-x-1.5">
                      <button
                        type="button"
                        onClick={() => onPreviewHistory(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium border border-slate-300 text-slate-700 rounded hover:bg-slate-100"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Pratinjau</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReDownload(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium bg-[#114D91] text-white rounded hover:bg-[#0B3668]"
                      >
                        <FileDown className="w-3 h-3" />
                        <span>Unduh Ulang</span>
                      </button>
                      {canDelete && (
                        <button
                          type="button"
                          onClick={() => onDeleteItem(item.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-red-700 border border-red-200 rounded hover:bg-red-50"
                          title="Hapus riwayat ini"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confirmation Modal for Clear All */}
      {confirmClearOpen && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <h3 className="text-base font-display font-bold text-slate-900">
              Konfirmasi Hapus Seluruh Riwayat
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Apakah Anda yakin ingin menghapus seluruh <strong>{history.length}</strong> catatan riwayat slip dari browser? Tindakan ini tidak memengaruhi Google Spreadsheet sumber, namun riwayat lokal tidak dapat dikembalikan kecuali Anda sudah mengekspor cadangan JSON.
            </p>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmClearOpen(false)}
                className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                onClick={async () => {
                  await onClearAll();
                  setConfirmClearOpen(false);
                }}
                className="px-4 py-2 text-xs font-medium bg-red-700 text-white rounded-lg hover:bg-red-800"
              >
                Ya, Bersihkan Semua
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
