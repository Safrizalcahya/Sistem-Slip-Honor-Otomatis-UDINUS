import React, { useState } from 'react';
import { Edit3, AlertCircle, CheckCircle2, Eye, X } from 'lucide-react';
import {
  AppSettings,
  DataAnomaly,
  LecturerHonorRecord,
  LecturerLocalOverride,
  UserRole,
} from '../types';
import { formatRupiah, maskAccountNumber } from '../utils/terbilang';

interface DosenViewProps {
  records: LecturerHonorRecord[];
  anomalies: DataAnomaly[];
  settings: AppSettings;
  userRole: UserRole;
  userEmail: string;
  onSaveOverride: (override: LecturerLocalOverride) => Promise<void>;
  onPreviewLecturer: (record: LecturerHonorRecord) => void;
}

export const DosenView: React.FC<DosenViewProps> = ({
  records,
  anomalies,
  settings,
  userRole,
  userEmail,
  onSaveOverride,
  onPreviewLecturer,
}) => {
  const [filterMode, setFilterMode] = useState<'all' | 'missing_bank' | 'discrepancy'>('all');
  const [editingRecord, setEditingRecord] = useState<LecturerHonorRecord | null>(null);
  const [bankInput, setBankInput] = useState('');
  const [rekeningInput, setRekeningInput] = useState('');
  const [saving, setSaving] = useState(false);

  const canEdit = userRole !== 'Viewer';

  const filtered = records.filter((r) => {
    if (filterMode === 'missing_bank') return !r.nomorRekening;
    if (filterMode === 'discrepancy') return r.reconciliationStatus === 'selisih';
    return true;
  });

  const openEditModal = (r: LecturerHonorRecord) => {
    setEditingRecord(r);
    setBankInput(r.namaBank || '');
    setRekeningInput(r.nomorRekening || '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRecord) return;
    setSaving(true);
    try {
      await onSaveOverride({
        npp: editingRecord.npp,
        namaBank: bankInput.trim(),
        nomorRekening: rekeningInput.trim(),
        updatedAt: new Date().toISOString(),
        updatedBy: userEmail || 'admin',
      });
      setEditingRecord(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header & Filter Segmented Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-base font-display font-bold text-slate-900">
            Data Dosen Penerima Honor
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Identitas bersumber dari spreadsheet. Pelengkapan nomor rekening disimpan lokal tanpa mengubah spreadsheet sumber.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
          <button
            type="button"
            onClick={() => setFilterMode('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterMode === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Semua ({records.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('missing_bank')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterMode === 'missing_bank' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Rekening Kosong ({records.filter((r) => !r.nomorRekening).length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode('discrepancy')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              filterMode === 'discrepancy' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Selisih ({records.filter((r) => r.reconciliationStatus === 'selisih').length})
          </button>
        </div>
      </div>

      {/* Main Lecturers Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-3 text-center w-10">No</th>
                <th className="py-3 px-3">NPP</th>
                <th className="py-3 px-3">Nama Dosen</th>
                <th className="py-3 px-3">Nama Bank</th>
                <th className="py-3 px-3">Nomor Rekening</th>
                <th className="py-3 px-3 text-right">Penugasan</th>
                <th className="py-3 px-3 text-right">Honor Kotor</th>
                <th className="py-3 px-3 text-right">Pajak</th>
                <th className="py-3 px-3 text-right">Honor Bersih</th>
                <th className="py-3 px-3">Status Slip</th>
                <th className="py-3 px-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={11} className="py-10 text-center text-slate-500">
                    Tidak ada data dosen untuk kategori ini.
                  </td>
                </tr>
              ) : (
                filtered.map((r, idx) => (
                  <tr key={`${r.npp}-${r.periode}`} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {r.npp}
                    </td>
                    <td className="py-2.5 px-3">
                      <div className="font-medium text-slate-900">{r.namaDosen}</div>
                      <div className="text-[11px] text-slate-500">{r.fakultas} · {r.periode}</div>
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{r.namaBank || '-'}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums">
                      {r.nomorRekening ? (
                        <span className="text-slate-800">
                          {settings.maskBankAccountInTable
                            ? maskAccountNumber(r.nomorRekening)
                            : r.nomorRekening}
                          {r.hasLocalOverride && (
                            <span className="ml-1.5 font-sans text-[10px] text-[#114D91]">(Lokal)</span>
                          )}
                        </span>
                      ) : (
                        <span className="text-amber-700 font-sans font-medium">Belum tersedia</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {r.totalPenugasan}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                      {formatRupiah(r.effectiveHonorKotor)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">
                      {formatRupiah(r.effectivePajak)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatRupiah(r.effectiveHonorBersih)}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {r.reconciliationStatus === 'selisih' ? (
                        <span className="inline-flex items-center gap-1 text-red-700 font-medium">
                          <AlertCircle className="w-3.5 h-3.5" />
                          <span>Selisih</span>
                        </span>
                      ) : r.isGenerated ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>Sudah ({r.lastGeneratedSlipNo})</span>
                        </span>
                      ) : (
                        <span className="text-slate-600">Belum Dibuat</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right whitespace-nowrap space-x-1.5">
                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => openEditModal(r)}
                          className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 border border-slate-300 rounded hover:bg-slate-100"
                          title="Lengkapi Rekening Lokal"
                        >
                          <Edit3 className="w-3 h-3" />
                          <span>Rekening</span>
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onPreviewLecturer(r)}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#114D91] border border-[#114D91]/30 rounded hover:bg-[#114D91]/5"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Pratinjau</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Anomaly & Integrity Detector Log */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-display font-bold text-slate-900">
            Deteksi Anomali &amp; Validasi Integritas Data ({anomalies.length})
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Pemeriksaan otomatis untuk NPP kosong, nama duplikat, nomor rekening kosong, dosen tidak ditemukan, penugasan tanpa NPP cocok, dan selisih rekonsiliasi.
          </p>
        </div>
        <div className="divide-y divide-slate-100 max-h-72 overflow-y-auto text-xs">
          {anomalies.length === 0 ? (
            <div className="p-6 text-center text-emerald-700 font-medium">
              Tidak ditemukan anomali data pada spreadsheet yang dimuat.
            </div>
          ) : (
            anomalies.map((a) => (
              <div key={a.id} className="px-5 py-3 flex items-start justify-between gap-4">
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        a.severity === 'error' ? 'text-red-700' : 'text-amber-700'
                      }`}
                    >
                      {a.type.replace(/_/g, ' ').toUpperCase()}
                    </span>
                    <span className="text-slate-400">·</span>
                    <span className="text-slate-500">{a.sheetName}</span>
                    {a.rowIndex && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="font-mono text-slate-500">Baris {a.rowIndex}</span>
                      </>
                    )}
                  </div>
                  <p className="text-slate-700">{a.message}</p>
                </div>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">{a.npp}</span>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Local Bank / Rekening Editor Modal */}
      {editingRecord && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-display font-bold text-slate-900">
                Lengkapi Data Rekening Lokal
              </h3>
              <button
                type="button"
                onClick={() => setEditingRecord(null)}
                className="p-1 text-slate-400 hover:text-slate-700"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-lg p-3">
              <div><strong className="text-slate-900">{editingRecord.namaDosen}</strong></div>
              <div className="font-mono text-slate-500 mt-0.5">NPP: {editingRecord.npp}</div>
              <p className="mt-1.5 text-[11px] text-slate-500">
                Perubahan ini disimpan di penyimpanan lokal browser (IndexedDB) dan tidak memodifikasi Google Spreadsheet asli.
              </p>
            </div>

            <form onSubmit={handleSave} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Bank</label>
                <input
                  type="text"
                  value={bankInput}
                  onChange={(e) => setBankInput(e.target.value)}
                  placeholder="Contoh: Bank Jateng, Mandiri, BNI"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nomor Rekening</label>
                <input
                  type="text"
                  value={rekeningInput}
                  onChange={(e) => setRekeningInput(e.target.value)}
                  placeholder="Masukkan nomor rekening..."
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRecord(null)}
                  className="px-4 py-2 text-xs font-medium border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 text-xs font-medium bg-[#114D91] text-white rounded-lg hover:bg-[#0B3668]"
                >
                  {saving ? 'Menyimpan...' : 'Simpan Lokal'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
