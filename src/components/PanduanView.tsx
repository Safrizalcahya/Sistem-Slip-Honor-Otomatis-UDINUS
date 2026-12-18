import React from 'react';
import { FileDown, CheckCircle2, ShieldCheck, Globe } from 'lucide-react';
import { AppSettings } from '../types';
import { downloadUserGuidePdf } from '../services/pdfGenerator';

interface PanduanViewProps {
  settings: AppSettings;
}

const STEPS = [
  {
    no: '01',
    title: 'Hubungkan Sumber Google Spreadsheet (Read-Only)',
    desc: 'Masuk dengan akun Google yang memiliki hak baca terhadap Spreadsheet ID 17B7ggHjdSErNOkt7cdJrGnW_kXbXJlRXM0L_KjzIIU8, atau gunakan URL Web App Google Apps Script (Code.gs) maupun impor Excel/CSV.',
  },
  {
    no: '02',
    title: 'Audit Struktur Tab & Pemetaan Kolom',
    desc: 'Buka menu Integrasi Spreadsheet untuk melihat seluruh tab (termasuk sheet tersembunyi), memeriksa tipe data kolom, dan menyesuaikan pemetaan kolom apabila header spreadsheet berubah.',
  },
  {
    no: '03',
    title: 'Periksa Anomali & Lengkapi Nomor Rekening Lokal',
    desc: 'Pada menu Data Dosen, tinjau temuan NPP kosong, nama duplikat, atau rekening kosong. Anda dapat melengkapi rekening secara lokal (IndexedDB) tanpa menyentuh spreadsheet asli.',
  },
  {
    no: '04',
    title: 'Rekonsiliasi & Validasi Perhitungan',
    desc: 'Pada menu Rekap Honor, bandingkan angka Honor Kotor dan Bersih dari spreadsheet dengan hasil penjumlahan komponen. Jika ada selisih, lakukan validasi sebelum slip dibuat.',
  },
  {
    no: '05',
    title: 'Pratinjau & Unduh Slip PDF / Batch ZIP',
    desc: 'Gunakan menu Pratinjau Slip untuk mengecek Halaman 1 (Slip Honorarium) dan Halaman 2+ (Rekap Jaga & Jadwal). Unduh PDF individual atau kemas seluruh dosen terpilih dalam satu arsip ZIP.',
  },
  {
    no: '06',
    title: 'Backup Riwayat & Pengaturan Berkala',
    desc: 'Riwayat pembuatan slip disimpan di browser (IndexedDB). Gunakan tombol Ekspor Cadangan pada Riwayat Slip dan Pengaturan untuk menyimpan arsip JSON secara aman.',
  },
];

export const PanduanView: React.FC<PanduanViewProps> = ({ settings }) => {
  return (
    <div className="space-y-6">
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h2 className="text-base font-display font-bold text-slate-900">
            Panduan Operasional Sistem Slip Honor Otomatis UDINUS
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Alur kerja resmi staf administrasi fakultas serta panduan deployment GitHub Pages &amp; Google Apps Script.
          </p>
        </div>
        <button
          type="button"
          onClick={() => downloadUserGuidePdf(settings)}
          className="px-4 py-2.5 bg-[#114D91] text-white text-xs font-medium rounded-lg hover:bg-[#0B3668] flex items-center gap-2 shrink-0 whitespace-nowrap"
        >
          <FileDown className="w-4 h-4" />
          <span>Unduh Buku Panduan (PDF)</span>
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {STEPS.map((s) => (
          <div key={s.no} className="bg-white border border-slate-200 rounded-xl p-5 space-y-2">
            <span className="font-mono text-xs font-bold text-[#114D91]">Langkah {s.no}</span>
            <h3 className="text-sm font-display font-bold text-slate-900">{s.title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{s.desc}</p>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#114D91]" />
            <span>Standar Keamanan &amp; Integritas Data</span>
          </h3>
          <ul className="space-y-2 text-xs text-slate-600">
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
              <span>Akses strictly READ-ONLY; tidak ada operasi tulis ke Google Spreadsheet sumber.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
              <span>Token akses OAuth hanya disimpan di memori sesi browser (RAM), bukan di localStorage.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
              <span>Terbilang Bahasa Indonesia berbasis BigInt mendukung nominal hingga miliaran &amp; triliunan.</span>
            </li>
            <li className="flex items-start gap-2">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0 mt-0.5" />
              <span>Setiap PDF memiliki nomor slip, ID generasi unik, dan waktu cetak otomatis.</span>
            </li>
          </ul>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-3">
          <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#114D91]" />
            <span>Deployment GitHub Pages &amp; Apps Script</span>
          </h3>
          <ol className="list-decimal pl-5 space-y-2 text-xs text-slate-600 leading-relaxed">
            <li>
              Salin skrip <span className="font-mono text-slate-900">apps-script/Code.gs</span> ke{' '}
              <span className="font-mono">script.google.com</span>, lalu deploy sebagai Web App (Execute as: Me).
            </li>
            <li>
              Push repositori ke branch <span className="font-mono">main</span> pada GitHub. Workflow{' '}
              <span className="font-mono">.github/workflows/deploy.yml</span> otomatis membangun Vite bundle dan mempublikasikannya ke GitHub Pages.
            </li>
            <li>
              Tempel URL Web App Apps Script pada menu <strong>Integrasi Spreadsheet</strong> untuk penggunaan operasional lintas staf tanpa biaya server.
            </li>
          </ol>
        </div>
      </div>
    </div>
  );
};
