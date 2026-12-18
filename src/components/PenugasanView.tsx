import React, { useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { AssignmentItem } from '../types';
import { exportScheduleSpreadsheetExcel } from '../services/pdfGenerator';

interface PenugasanViewProps {
  assignments: AssignmentItem[];
}

export const PenugasanView: React.FC<PenugasanViewProps> = ({ assignments }) => {
  const [searchText, setSearchText] = useState('');
  const [jenisFilter, setJenisFilter] = useState('SEMUA');
  const [periodeFilter, setPeriodeFilter] = useState('SEMUA');
  const [tanggalFilter, setTanggalFilter] = useState('');

  const jenisOptions = useMemo(
    () => Array.from(new Set(assignments.map((a) => a.jenisPenugasan))).sort(),
    [assignments]
  );
  const periodeOptions = useMemo(
    () => Array.from(new Set(assignments.map((a) => a.periode))).sort(),
    [assignments]
  );

  const filtered = useMemo(() => {
    const q = searchText.trim().toLowerCase();
    return assignments.filter((a) => {
      if (jenisFilter !== 'SEMUA' && a.jenisPenugasan !== jenisFilter) return false;
      if (periodeFilter !== 'SEMUA' && a.periode !== periodeFilter) return false;
      if (tanggalFilter && !a.tanggal.includes(tanggalFilter)) return false;
      if (
        q &&
        !a.namaDosen.toLowerCase().includes(q) &&
        !a.npp.toLowerCase().includes(q) &&
        !a.mataKuliah.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [assignments, searchText, jenisFilter, periodeFilter, tanggalFilter]);

  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h2 className="text-base font-display font-bold text-slate-900">
              Data Detail Penugasan Dosen
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan seluruh rincian jadwal jaga dan penugasan aktual dari tab OSCE, Pengawas, Soal, Koreksi, dan Panitia ({filtered.length} dari {assignments.length} baris).
            </p>
          </div>
          <button
            type="button"
            onClick={() => exportScheduleSpreadsheetExcel(filtered)}
            className="px-3.5 py-2 text-xs font-medium bg-[#114D91] text-white rounded-lg hover:bg-[#0B3668] flex items-center gap-1.5 shrink-0 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Ekspor Rincian Jadwal (.xlsx)</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Cari NPP, nama dosen, mata kuliah..."
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          />
          <select
            value={jenisFilter}
            onChange={(e) => setJenisFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          >
            <option value="SEMUA">Semua Jenis Penugasan</option>
            {jenisOptions.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>
          <select
            value={periodeFilter}
            onChange={(e) => setPeriodeFilter(e.target.value)}
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          >
            <option value="SEMUA">Semua Periode</option>
            {periodeOptions.map((p) => (
              <option key={p} value={p}>
                {p}
              </option>
            ))}
          </select>
          <input
            type="text"
            value={tanggalFilter}
            onChange={(e) => setTanggalFilter(e.target.value)}
            placeholder="Filter tanggal (mis. 2026-05)"
            className="px-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:border-[#114D91]"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                <th className="py-3 px-3 text-center w-10">No</th>
                <th className="py-3 px-3">NPP</th>
                <th className="py-3 px-3">Nama Dosen</th>
                <th className="py-3 px-3">Jenis Penugasan</th>
                <th className="py-3 px-3">Mata Kuliah</th>
                <th className="py-3 px-3">Tanggal</th>
                <th className="py-3 px-3">Jam</th>
                <th className="py-3 px-3">Periode</th>
                <th className="py-3 px-3 text-right">Jumlah</th>
                <th className="py-3 px-3">Validasi NPP</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-10 text-center text-slate-500">
                    Tidak ada penugasan yang sesuai dengan filter atau belum ada sheet penugasan yang dipetakan.
                  </td>
                </tr>
              ) : (
                filtered.map((a, idx) => (
                  <tr key={a.id} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 px-3 text-center font-mono tabular-nums text-slate-500">
                      {idx + 1}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-800 whitespace-nowrap">
                      {a.npp}
                    </td>
                    <td className="py-2.5 px-3 font-medium text-slate-900">{a.namaDosen}</td>
                    <td className="py-2.5 px-3 text-slate-700">{a.jenisPenugasan}</td>
                    <td className="py-2.5 px-3 text-slate-700">{a.mataKuliah}</td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {a.tanggal}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-700 whitespace-nowrap">
                      {a.jam}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">{a.periode}</td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {a.jumlahPenugasan}
                    </td>
                    <td className="py-2.5 px-3 whitespace-nowrap">
                      {a.isDuplicate ? (
                        <span className="text-amber-700 font-medium">Duplikat (Diabaikan)</span>
                      ) : !a.matchedLecturer ? (
                        <span className="text-red-700 font-medium">NPP Tidak Cocok</span>
                      ) : (
                        <span className="text-emerald-700 font-medium">Cocok</span>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
