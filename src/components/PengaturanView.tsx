import React, { useState } from 'react';
import {
  Save,
  Download,
  Upload,
  RotateCcw,
  UserPlus,
  Trash2,
  Shield,
} from 'lucide-react';
import {
  AppSettings,
  AppUser,
  SpreadsheetMappingConfig,
  UserRole,
} from '../types';
import { DEFAULT_SETTINGS } from '../services/indexedDb';
import { downloadBlob } from '../services/pdfGenerator';

interface PengaturanViewProps {
  settings: AppSettings;
  mappings: SpreadsheetMappingConfig;
  users: AppUser[];
  currentUserRole: UserRole;
  currentUserEmail: string;
  onSaveSettings: (next: AppSettings) => Promise<void>;
  onRestoreBackup: (
    nextSettings: AppSettings,
    nextMappings?: SpreadsheetMappingConfig
  ) => Promise<void>;
  onSaveUser: (u: AppUser) => Promise<void>;
  onDeleteUser: (id: string) => Promise<void>;
  onPreviewRole: (role: UserRole | null) => void;
  previewRoleOverride: UserRole | null;
}

const ROLE_OPTIONS: UserRole[] = ['Super Admin', 'Admin Fakultas', 'Operator', 'Viewer'];

export const PengaturanView: React.FC<PengaturanViewProps> = ({
  settings,
  mappings,
  users,
  currentUserRole,
  onSaveSettings,
  onRestoreBackup,
  onSaveUser,
  onDeleteUser,
  onPreviewRole,
  previewRoleOverride,
}) => {
  const [subTab, setSubTab] = useState<'identitas' | 'komponen' | 'pengguna' | 'backup'>('identitas');
  const [draft, setDraft] = useState<AppSettings>(settings);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  // New user form
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('Operator');
  const [newUserUnit, setNewUserUnit] = useState('Semua Fakultas');

  const isSuperAdmin = currentUserRole === 'Super Admin';
  const canEditGeneral = currentUserRole === 'Super Admin' || currentUserRole === 'Admin Fakultas';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    try {
      await onSaveSettings(draft);
      setNotice('Pengaturan sistem berhasil disimpan ke penyimpanan lokal.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newUserEmail.trim() || !newUserName.trim()) return;
    await onSaveUser({
      id: `usr-${Date.now().toString(36)}`,
      email: newUserEmail.trim().toLowerCase(),
      name: newUserName.trim(),
      role: newUserRole,
      unitScope: newUserUnit.trim() || 'Semua Fakultas',
      active: true,
      createdAt: new Date().toISOString(),
    });
    setNewUserEmail('');
    setNewUserName('');
    setNotice('Pengguna baru berhasil ditambahkan ke daftar hak akses.');
  };

  const handleExportSettings = () => {
    const payload = JSON.stringify(
      {
        exportedAt: new Date().toISOString(),
        settings: draft,
        mappings,
      },
      null,
      2
    );
    downloadBlob(
      new Blob([payload], { type: 'application/json' }),
      `BACKUP_PENGATURAN_UDINUS_${new Date().toISOString().slice(0, 10)}.json`
    );
  };

  const handleImportSettings = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as {
        settings?: AppSettings;
        mappings?: SpreadsheetMappingConfig;
      };
      if (!parsed.settings) throw new Error('Invalid');
      const merged = { ...DEFAULT_SETTINGS, ...parsed.settings };
      setDraft(merged);
      await onRestoreBackup(merged, parsed.mappings);
      setNotice('Backup pengaturan berhasil dipulihkan.');
    } catch {
      setNotice('File backup pengaturan tidak valid.');
    }
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Sub-Navigation */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          {[
            { id: 'identitas', label: 'Identitas & Penandatangan' },
            { id: 'komponen', label: 'Komponen Honor' },
            { id: 'pengguna', label: 'Pengguna & Hak Akses' },
            { id: 'backup', label: 'Backup & Restore' },
          ].map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id as typeof subTab)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                subTab === t.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        {notice && <span className="text-xs font-medium text-emerald-700">{notice}</span>}
      </div>

      {subTab === 'identitas' && (
        <form
          onSubmit={handleSave}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Universitas
              </label>
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.universityName}
                onChange={(e) => setDraft({ ...draft, universityName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Alamat Kop Universitas
              </label>
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.universityAddress}
                onChange={(e) => setDraft({ ...draft, universityAddress: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Fakultas / Unit
              </label>
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.facultyName}
                onChange={(e) => setDraft({ ...draft, facultyName: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tahun Akademik
                </label>
                <input
                  type="text"
                  disabled={!canEditGeneral}
                  value={draft.academicYear}
                  onChange={(e) => setDraft({ ...draft, academicYear: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tanggal Cetak Slip
                </label>
                <input
                  type="date"
                  disabled={!canEditGeneral}
                  value={draft.printDate}
                  onChange={(e) => setDraft({ ...draft, printDate: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Tarif Pajak PPh (%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={50}
                  step={0.5}
                  disabled={!canEditGeneral}
                  value={draft.taxRatePercent}
                  onChange={(e) =>
                    setDraft({ ...draft, taxRatePercent: Number(e.target.value) || 0 })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Format Nomor Slip
                </label>
                <input
                  type="text"
                  disabled={!canEditGeneral}
                  value={draft.slipNumberFormat}
                  onChange={(e) => setDraft({ ...draft, slipNumberFormat: e.target.value })}
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg disabled:bg-slate-50"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Format Nama File PDF
              </label>
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.filenameFormat}
                onChange={(e) => setDraft({ ...draft, filenameFormat: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg disabled:bg-slate-50"
              />
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Signers */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-[#114D91]">Ketua Pelaksana Ujian</h3>
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.chairmanName}
                onChange={(e) => setDraft({ ...draft, chairmanName: e.target.value })}
                placeholder="Nama lengkap + gelar"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.chairmanNpp}
                onChange={(e) => setDraft({ ...draft, chairmanNpp: e.target.value })}
                placeholder="NPP Ketua Pelaksana"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.chairmanTitle}
                onChange={(e) => setDraft({ ...draft, chairmanTitle: e.target.value })}
                placeholder="Jabatan"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-[#114D91]">Wakil Dekan</h3>
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.viceDeanName}
                onChange={(e) => setDraft({ ...draft, viceDeanName: e.target.value })}
                placeholder="Nama lengkap + gelar"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.viceDeanNpp}
                onChange={(e) => setDraft({ ...draft, viceDeanNpp: e.target.value })}
                placeholder="NPP Wakil Dekan"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.viceDeanTitle}
                onChange={(e) => setDraft({ ...draft, viceDeanTitle: e.target.value })}
                placeholder="Jabatan"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div className="space-y-2.5">
              <h3 className="text-xs font-bold text-[#114D91]">Dekan</h3>
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.deanName}
                onChange={(e) => setDraft({ ...draft, deanName: e.target.value })}
                placeholder="Nama lengkap + gelar"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.deanNpp}
                onChange={(e) => setDraft({ ...draft, deanNpp: e.target.value })}
                placeholder="NPP Dekan"
                className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
              />
              <input
                type="text"
                disabled={!canEditGeneral}
                value={draft.deanTitle}
                onChange={(e) => setDraft({ ...draft, deanTitle: e.target.value })}
                placeholder="Jabatan"
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <hr className="border-slate-200" />

          {/* Display & Calculation Options */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEditGeneral}
                checked={draft.useSpreadsheetTaxIfAvailable}
                onChange={(e) =>
                  setDraft({ ...draft, useSpreadsheetTaxIfAvailable: e.target.checked })
                }
              />
              <span>Gunakan nilai pajak/honor bersih dari spreadsheet sebagai referensi utama</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEditGeneral}
                checked={draft.hideZeroComponents}
                onChange={(e) => setDraft({ ...draft, hideZeroComponents: e.target.checked })}
              />
              <span>Sembunyikan komponen honor bernilai nol pada Halaman 1 PDF</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEditGeneral}
                checked={draft.showNominalOnPage2}
                onChange={(e) => setDraft({ ...draft, showNominalOnPage2: e.target.checked })}
              />
              <span>Tampilkan kolom nominal referensi pada Tabel B Halaman 2 PDF</span>
            </label>
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                disabled={!canEditGeneral}
                checked={draft.maskBankAccountInTable}
                onChange={(e) =>
                  setDraft({ ...draft, maskBankAccountInTable: e.target.checked })
                }
              />
              <span>Samarkan sebagian digit nomor rekening pada tabel layar</span>
            </label>
          </div>

          {canEditGeneral && (
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2.5 bg-[#114D91] text-white text-xs font-medium rounded-lg hover:bg-[#0B3668] flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                <span>{saving ? 'Menyimpan...' : 'Simpan Pengaturan'}</span>
              </button>
            </div>
          )}
        </form>
      )}

      {subTab === 'komponen' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div>
            <h3 className="text-sm font-display font-bold text-slate-900">
              Pengaturan Label &amp; Aktivasi Komponen Honor
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Sesuaikan label komponen yang tampil pada tabel rincian slip PDF tanpa mengubah kolom spreadsheet.
            </p>
          </div>
          <div className="divide-y divide-slate-100">
            {draft.enabledComponents.map((comp, idx) => (
              <div key={comp.key} className="py-2.5 flex items-center gap-4">
                <input
                  type="checkbox"
                  disabled={!canEditGeneral}
                  checked={comp.enabled}
                  onChange={(e) => {
                    const updated = [...draft.enabledComponents];
                    updated[idx] = { ...comp, enabled: e.target.checked };
                    setDraft({ ...draft, enabledComponents: updated });
                  }}
                />
                <span className="font-mono text-[11px] text-slate-500 w-44 shrink-0">
                  {comp.key}
                </span>
                <input
                  type="text"
                  disabled={!canEditGeneral}
                  value={comp.label}
                  onChange={(e) => {
                    const updated = [...draft.enabledComponents];
                    updated[idx] = { ...comp, label: e.target.value };
                    setDraft({ ...draft, enabledComponents: updated });
                  }}
                  className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-md"
                />
              </div>
            ))}
          </div>
          {canEditGeneral && (
            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={async () => {
                  await onSaveSettings(draft);
                  setNotice('Pengaturan komponen honor disimpan.');
                }}
                className="px-4 py-2 bg-[#114D91] text-white text-xs font-medium rounded-lg hover:bg-[#0B3668]"
              >
                Simpan Komponen
              </button>
            </div>
          )}
        </div>
      )}

      {subTab === 'pengguna' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-sm font-display font-bold text-slate-900 flex items-center gap-2">
                  <Shield className="w-4 h-4 text-[#114D91]" />
                  <span>Manajemen Pengguna &amp; Pengaturan Hak Akses</span>
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Atur peran akses staf administrasi fakultas: Super Admin, Admin Fakultas, Operator, atau Viewer.
                </p>
              </div>

              {isSuperAdmin && (
                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500">Simulasi Hak Akses:</span>
                  <select
                    value={previewRoleOverride || ''}
                    onChange={(e) =>
                      onPreviewRole((e.target.value || null) as UserRole | null)
                    }
                    className="px-2.5 py-1.5 border border-slate-300 rounded-md text-xs"
                  >
                    <option value="">Sesuai Akun (Super Admin)</option>
                    {ROLE_OPTIONS.map((r) => (
                      <option key={r} value={r}>
                        Lihat sebagai {r}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {isSuperAdmin && (
              <form
                onSubmit={handleAddUser}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2 border-t border-slate-100"
              >
                <input
                  type="email"
                  required
                  value={newUserEmail}
                  onChange={(e) => setNewUserEmail(e.target.value)}
                  placeholder="Email UDINUS / Google..."
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <input
                  type="text"
                  required
                  value={newUserName}
                  onChange={(e) => setNewUserName(e.target.value)}
                  placeholder="Nama Lengkap Staf"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <select
                  value={newUserRole}
                  onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  value={newUserUnit}
                  onChange={(e) => setNewUserUnit(e.target.value)}
                  placeholder="Unit / Fakultas"
                  className="px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  className="px-3 py-2 bg-[#114D91] text-white text-xs font-medium rounded-lg hover:bg-[#0B3668] flex items-center justify-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  <span>Tambah Pengguna</span>
                </button>
              </form>
            )}

            <div className="overflow-x-auto border border-slate-200 rounded-lg">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Nama &amp; Email</th>
                    <th className="py-2.5 px-3">Unit / Scope</th>
                    <th className="py-2.5 px-3">Peran Akses</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-4 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">{u.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">{u.email}</div>
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{u.unitScope}</td>
                      <td className="py-2.5 px-3">
                        <select
                          disabled={!isSuperAdmin}
                          value={u.role}
                          onChange={(e) =>
                            onSaveUser({ ...u, role: e.target.value as UserRole })
                          }
                          className="px-2 py-1 text-xs border border-slate-300 rounded bg-white disabled:bg-slate-50"
                        >
                          {ROLE_OPTIONS.map((r) => (
                            <option key={r} value={r}>
                              {r}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-2.5 px-3">
                        <button
                          type="button"
                          disabled={!isSuperAdmin}
                          onClick={() => onSaveUser({ ...u, active: !u.active })}
                          className={`text-xs font-medium ${
                            u.active ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {u.active ? 'Aktif' : 'Nonaktif'}
                        </button>
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {isSuperAdmin && users.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteUser(u.id)}
                            className="p-1 text-red-700 hover:bg-red-50 rounded"
                            title="Hapus pengguna"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5 text-xs text-slate-600 grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <p className="font-bold text-slate-900 mb-1">Super Admin</p>
              <p>Akses penuh termasuk manajemen pengguna, pemetaan kolom, pengaturan, dan hapus riwayat.</p>
            </div>
            <div>
              <p className="font-bold text-slate-900 mb-1">Admin Fakultas</p>
              <p>Mengelola data rekening lokal, validasi rekonsiliasi, generate PDF/ZIP, dan pengaturan fakultas.</p>
            </div>
            <div>
              <p className="font-bold text-slate-900 mb-1">Operator</p>
              <p>Melihat data dosen, jadwal penugasan, melakukan pratinjau, dan mengunduh slip PDF/ZIP.</p>
            </div>
            <div>
              <p className="font-bold text-slate-900 mb-1">Viewer</p>
              <p>Akses baca (read-only) untuk pimpinan melihat rekap honor, pratinjau, dan mengunduh ulang riwayat.</p>
            </div>
          </div>
        </div>
      )}

      {subTab === 'backup' && (
        <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <h3 className="text-sm font-display font-bold text-slate-900">
            Backup &amp; Restore Pengaturan Aplikasi
          </h3>
          <p className="text-xs text-slate-600">
            Simpan seluruh konfigurasi kop, penandatangan, tarif pajak, dan pemetaan kolom spreadsheet ke dalam file JSON, atau pulihkan dari file backup sebelumnya.
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleExportSettings}
              className="px-4 py-2 text-xs font-medium bg-[#114D91] text-white rounded-lg hover:bg-[#0B3668] flex items-center gap-2"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Ekspor Pengaturan (.json)</span>
            </button>
            {canEditGeneral && (
              <>
                <label className="px-4 py-2 text-xs font-medium bg-white border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-50 flex items-center gap-2 cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  <span>Pulihkan dari JSON</span>
                  <input
                    type="file"
                    accept=".json"
                    className="hidden"
                    onChange={handleImportSettings}
                  />
                </label>
                <button
                  type="button"
                  onClick={async () => {
                    setDraft(DEFAULT_SETTINGS);
                    await onSaveSettings(DEFAULT_SETTINGS);
                    setNotice('Pengaturan dikembalikan ke standar awal.');
                  }}
                  className="px-4 py-2 text-xs font-medium bg-white border border-red-200 text-red-700 rounded-lg hover:bg-red-50 flex items-center gap-2"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Reset Default</span>
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
