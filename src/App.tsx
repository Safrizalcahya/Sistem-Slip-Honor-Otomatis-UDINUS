import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Menu,
  RefreshCw,
  LogOut,
  FlaskConical,
  AlertTriangle,
} from 'lucide-react';
import {
  AppSettings,
  AppUser,
  ConnectionMode,
  LecturerHonorRecord,
  LecturerLocalOverride,
  NavTab,
  SheetRole,
  SlipHistoryRecord,
  SlipPreviewOverrides,
  SpreadsheetAuditReport,
  SpreadsheetMappingConfig,
  StandardFieldKey,
  UserRole,
} from './types';
import {
  clearAccessToken,
  getAccessToken,
  googleSignIn,
  initAuth,
  logout,
} from './services/auth';
import {
  clearAllSlipHistory,
  DEFAULT_SETTINGS,
  deleteAppUser,
  deleteSlipHistoryItem,
  importSlipHistoryBulk,
  listAppUsers,
  listLecturerOverrides,
  listSlipHistory,
  loadAppSettings,
  loadColumnMappings,
  saveAppSettings,
  saveAppUser,
  saveColumnMappings,
  saveLecturerOverride,
  saveSlipHistory,
} from './services/indexedDb';
import {
  buildAutoMappingForTab,
  buildDemoSimulationAudit,
  fetchAppsScriptAudit,
  fetchGoogleSpreadsheetAudit,
  generateAuditWarnings,
  parseExcelOrCsvAudit,
} from './services/spreadsheetAudit';
import { processSpreadsheetData } from './services/honorEngine';
import {
  buildSlipMeta,
  downloadBlob,
  downloadRekapSummaryPdf,
  downloadSingleLecturerPdf,
  exportRekapExcel,
  generateBulkZip,
} from './services/pdfGenerator';
import { SignedOutScreen } from './components/SignedOutScreen';
import { Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { DosenView } from './components/DosenView';
import { PenugasanView } from './components/PenugasanView';
import { RekapHonorView } from './components/RekapHonorView';
import { PratinjauSlipView } from './components/PratinjauSlipView';
import { RiwayatSlipView } from './components/RiwayatSlipView';
import { PengaturanView } from './components/PengaturanView';
import { IntegrasiView } from './components/IntegrasiView';
import { PanduanView } from './components/PanduanView';

const NAV_TITLES: Record<NavTab, string> = {
  dashboard: 'Dashboard Utama',
  dosen: 'Data Dosen & Anomali',
  penugasan: 'Data Detail Penugasan',
  rekap: 'Rekap Honor & Generate Slip',
  pratinjau: 'Pratinjau Slip PDF',
  riwayat: 'Riwayat Pembuatan Slip',
  pengaturan: 'Pengaturan & Hak Akses',
  integrasi: 'Integrasi & Audit Spreadsheet',
  panduan: 'Panduan Penggunaan',
};

export default function App() {
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [user, setUser] = useState<User | null>(null);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  const [connectionMode, setConnectionMode] = useState<ConnectionMode>('unconnected');
  const [activeNav, setActiveNav] = useState<NavTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [mappings, setMappings] = useState<SpreadsheetMappingConfig>({});
  const [overrides, setOverrides] = useState<Record<string, LecturerLocalOverride>>({});
  const [history, setHistory] = useState<SlipHistoryRecord[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [previewRoleOverride, setPreviewRoleOverride] = useState<UserRole | null>(null);

  const [auditReport, setAuditReport] = useState<SpreadsheetAuditReport | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [acknowledgedNpps, setAcknowledgedNpps] = useState<Set<string>>(new Set());

  // Global Dashboard Filters
  const [filterPeriod, setFilterPeriod] = useState('SEMUA');
  const [filterYear, setFilterYear] = useState('SEMUA');
  const [filterFaculty, setFilterFaculty] = useState('SEMUA');
  const [filterSearch, setFilterSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState<'semua' | 'sudah' | 'belum'>('semua');

  const [previewRecord, setPreviewRecord] = useState<LecturerHonorRecord | null>(null);

  // Merge auto-mappings with stored mappings
  const applyAuditWithMappings = useCallback(
    async (report: SpreadsheetAuditReport, existingMappings: SpreadsheetMappingConfig) => {
      const mergedMappings: SpreadsheetMappingConfig = { ...existingMappings };
      for (const tab of report.tabs) {
        const prev = mergedMappings[tab.title];
        const prevMappedHeaders = prev ? Object.values(prev.fields).filter(Boolean) as string[] : [];
        const validRatio =
          prevMappedHeaders.length > 0
            ? prevMappedHeaders.filter((h) => tab.headers.includes(h)).length /
              prevMappedHeaders.length
            : 0;
        const structureChanged =
          !prev ||
          prev.dataStartRowIndex !== tab.dataStartRowIndex ||
          validRatio < 0.7;

        if (structureChanged) {
          mergedMappings[tab.title] = buildAutoMappingForTab(tab);
        } else {
          mergedMappings[tab.title] = {
            ...prev,
            headerRowIndex: tab.headerRowIndex,
            dataStartRowIndex: tab.dataStartRowIndex,
          };
        }
      }
      const updatedWarnings = generateAuditWarnings(report.tabs, mergedMappings);
      setMappings(mergedMappings);
      setAuditReport({ ...report, warnings: updatedWarnings });
      await saveColumnMappings(mergedMappings);
    },
    []
  );

  const handleSyncGoogle = useCallback(
    async (spreadsheetId: string, gid: number, explicitToken?: string) => {
      const token = explicitToken || getAccessToken();
      if (!token) {
        setSyncError('Token Google Sheets belum aktif. Silakan klik Hubungkan Akun Google.');
        return;
      }
      setIsSyncing(true);
      setSyncError(null);
      try {
        const report = await fetchGoogleSpreadsheetAudit(spreadsheetId, gid, token);
        const savedMap = await loadColumnMappings();
        await applyAuditWithMappings(report, savedMap);
        setConnectionMode('google_oauth');
        const nextSettings = { ...settings, spreadsheetId, initialGid: gid };
        setSettings(nextSettings);
        await saveAppSettings(nextSettings);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (msg.startsWith('AUTH_401')) {
          clearAccessToken();
        }
        setSyncError(msg);
      } finally {
        setIsSyncing(false);
      }
    },
    [applyAuditWithMappings, settings]
  );

  // Initial load from IndexedDB + Firebase Auth listener
  useEffect(() => {
    let mounted = true;
    (async () => {
      const [loadedSettings, loadedMappings, loadedOverrides, loadedHistory, loadedUsers] =
        await Promise.all([
          loadAppSettings(),
          loadColumnMappings(),
          listLecturerOverrides(),
          listSlipHistory(),
          listAppUsers(),
        ]);

      if (!mounted) return;
      setSettings(loadedSettings);
      setMappings(loadedMappings);
      setOverrides(loadedOverrides);
      setHistory(loadedHistory);

      if (loadedUsers.length === 0) {
        const defaultAdmin: AppUser = {
          id: 'usr-default-admin',
          email: 'safrizal.cahya@adm.dinus.ac.id',
          name: 'Administrator Utama UDINUS',
          role: 'Super Admin',
          unitScope: 'Semua Fakultas',
          active: true,
          createdAt: new Date().toISOString(),
        };
        await saveAppUser(defaultAdmin);
        setUsers([defaultAdmin]);
      } else {
        setUsers(loadedUsers);
      }
    })();

    const unsub = initAuth(
      (signedInUser, token) => {
        if (!mounted) return;
        setUser(signedInUser);
        setIsCheckingAuth(false);
        if (token) {
          setConnectionMode((prev) => (prev === 'unconnected' ? 'google_oauth' : prev));
        }
      },
      () => {
        if (!mounted) return;
        setUser(null);
        setIsCheckingAuth(false);
      }
    );

    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  // Ensure signed-in user exists in RBAC directory
  const ensureUserInDirectory = useCallback(
    async (signedInUser: User) => {
      const email = (signedInUser.email || '').toLowerCase();
      if (!email) return;
      const existing = users.find((u) => u.email.toLowerCase() === email);
      if (!existing) {
        const newU: AppUser = {
          id: `usr-${signedInUser.uid}`,
          email,
          name: signedInUser.displayName || email.split('@')[0],
          role: users.length <= 1 ? 'Super Admin' : 'Admin Fakultas',
          unitScope: 'Semua Fakultas',
          active: true,
          createdAt: new Date().toISOString(),
        };
        await saveAppUser(newU);
        setUsers((prev) => [...prev, newU]);
      }
    },
    [users]
  );

  const handleGoogleSignIn = async () => {
    setIsSigningIn(true);
    setAuthNotice(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setUser(res.user);
        await ensureUserInDirectory(res.user);
        setConnectionMode('google_oauth');
        await handleSyncGoogle(settings.spreadsheetId, settings.initialGid, res.accessToken);
      }
    } catch (err) {
      const rawMsg = err instanceof Error ? err.message : String(err);
      if (rawMsg.includes('auth/unauthorized-domain')) {
        const host = typeof window !== 'undefined' ? window.location.hostname : 'domain ini';
        setAuthNotice(
          `Domain "${host}" belum diizinkan oleh Firebase Auth. Tambahkan "${host}" di Firebase Console (Authentication → Settings → Authorized domains) pada proyek gen-lang-client-0463683545, atau gunakan opsi "Google Apps Script Web App" di sebelah kanan.`
        );
      } else {
        setAuthNotice(
          err instanceof Error
            ? err.message
            : 'Login Google dibatalkan atau pop-up diblokir browser.'
        );
      }
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleConnectAppsScript = async (
    url: string,
    spreadsheetId = settings.spreadsheetId,
    gid = settings.initialGid
  ) => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      const report = await fetchAppsScriptAudit(url, spreadsheetId, gid);
      const savedMap = await loadColumnMappings();
      await applyAuditWithMappings(report, savedMap);
      setConnectionMode('apps_script');
      const nextSettings = { ...settings, appsScriptUrl: url, spreadsheetId, initialGid: gid };
      setSettings(nextSettings);
      await saveAppSettings(nextSettings);
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleImportExcel = async (file: File) => {
    setIsSyncing(true);
    setSyncError(null);
    try {
      const report = await parseExcelOrCsvAudit(file, settings.initialGid);
      const savedMap = await loadColumnMappings();
      await applyAuditWithMappings(report, savedMap);
      setConnectionMode('excel_import');
    } catch (err) {
      setSyncError(err instanceof Error ? err.message : String(err));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleEnableDemo = async () => {
    const report = buildDemoSimulationAudit(settings.initialGid);
    await applyAuditWithMappings(report, {});
    setConnectionMode('demo_simulation');
    setSyncError(null);
  };

  const handleManualSync = async () => {
    if (connectionMode === 'google_oauth') {
      await handleSyncGoogle(settings.spreadsheetId, settings.initialGid);
    } else if (connectionMode === 'apps_script' && settings.appsScriptUrl) {
      await handleConnectAppsScript(settings.appsScriptUrl, settings.spreadsheetId, settings.initialGid);
    } else if (connectionMode === 'demo_simulation') {
      await handleEnableDemo();
    } else {
      setActiveNav('integrasi');
    }
  };

  // Compute current active user's role
  const currentUserRecord = useMemo(() => {
    const email = (user?.email || '').toLowerCase();
    return users.find((u) => u.email.toLowerCase() === email) || null;
  }, [user, users]);

  const effectiveRole: UserRole =
    previewRoleOverride || currentUserRecord?.role || 'Super Admin';

  // Run Honor Calculation & Reconciliation Engine
  const engineData = useMemo(() => {
    if (!auditReport) {
      return {
        lecturers: [],
        assignments: [],
        anomalies: [],
        availablePeriods: [],
        availableAcademicYears: [],
        availableFaculties: [],
      };
    }
    return processSpreadsheetData(
      auditReport,
      mappings,
      overrides,
      settings,
      history,
      acknowledgedNpps
    );
  }, [auditReport, mappings, overrides, settings, history, acknowledgedNpps]);

  const filteredLecturers = useMemo(() => {
    const q = filterSearch.trim().toLowerCase();
    return engineData.lecturers.filter((r) => {
      if (filterPeriod !== 'SEMUA' && r.periode !== filterPeriod) return false;
      if (filterYear !== 'SEMUA' && r.tahunAkademik !== filterYear) return false;
      if (filterFaculty !== 'SEMUA' && r.fakultas !== filterFaculty) return false;
      if (filterStatus === 'sudah' && !r.isGenerated) return false;
      if (filterStatus === 'belum' && r.isGenerated) return false;
      if (
        q &&
        !r.namaDosen.toLowerCase().includes(q) &&
        !r.npp.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [engineData.lecturers, filterPeriod, filterYear, filterFaculty, filterStatus, filterSearch]);

  const handleUpdateMapping = async (
    sheetTitle: string,
    role: SheetRole,
    fields: Partial<Record<StandardFieldKey, string>>
  ) => {
    const tab = auditReport?.tabs.find((t) => t.title === sheetTitle);
    const nextMappings: SpreadsheetMappingConfig = {
      ...mappings,
      [sheetTitle]: {
        sheetTitle,
        role,
        headerRowIndex: tab?.headerRowIndex ?? 0,
        fields,
      },
    };
    setMappings(nextMappings);
    await saveColumnMappings(nextMappings);
    if (auditReport) {
      setAuditReport({
        ...auditReport,
        warnings: generateAuditWarnings(auditReport.tabs, nextMappings),
      });
    }
  };

  const recordGenerationToHistory = async (
    record: LecturerHonorRecord,
    meta: ReturnType<typeof buildSlipMeta>,
    slipOverrides?: SlipPreviewOverrides
  ) => {
    const item: SlipHistoryRecord = {
      id: `${meta.generationId}-${record.npp}`,
      generationId: meta.generationId,
      slipNumber: meta.slipNumber,
      npp: record.npp,
      namaDosen: record.namaDosen,
      periode: record.periode,
      tahunAkademik: record.tahunAkademik,
      fakultas: record.fakultas,
      generatedAt: meta.generatedAtIso,
      generatedBy: user?.email || 'admin',
      honorKotor: record.effectiveHonorKotor,
      pajak: record.effectivePajak,
      honorBersih: record.effectiveHonorBersih,
      status: connectionMode === 'demo_simulation' ? 'Simulasi' : 'Berhasil',
      filename: meta.filename,
      recordSnapshot: record,
      settingsSnapshot: settings,
      overridesSnapshot: slipOverrides,
    };
    await saveSlipHistory(item);
    setHistory((prev) => [item, ...prev]);
  };

  const handleGenerateSinglePdf = async (
    record: LecturerHonorRecord,
    slipOverrides?: SlipPreviewOverrides
  ) => {
    const seq = history.length + 1;
    const meta = buildSlipMeta(record, settings, seq);
    const isSim = connectionMode === 'demo_simulation';
    downloadSingleLecturerPdf(record, settings, meta, slipOverrides, isSim);
    await recordGenerationToHistory(record, meta, slipOverrides);
  };

  const handleGenerateBatchZip = async (targets: LecturerHonorRecord[]) => {
    const isSim = connectionMode === 'demo_simulation';
    const items = targets.map((record, i) => ({
      record,
      meta: buildSlipMeta(record, settings, history.length + i + 1),
    }));
    const { blob, zipFilename } = await generateBulkZip(items, settings, isSim);
    downloadBlob(blob, zipFilename);
    for (const item of items) {
      await recordGenerationToHistory(item.record, item.meta);
    }
  };

  // Gate 1: Checking Firebase Auth
  if (isCheckingAuth) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="w-10 h-10 rounded-lg bg-[#114D91] border-2 border-[#F3BC45] mx-auto flex items-center justify-center">
            <span className="text-white font-display font-bold text-xs">UDN</span>
          </div>
          <p className="text-xs text-slate-600">Memeriksa sesi autentikasi...</p>
        </div>
      </div>
    );
  }

  // Gate 2: Signed-Out / Unconnected Landing Screen (never fake populated data!)
  const needsConnectScreen = !user && connectionMode === 'unconnected';
  if (needsConnectScreen) {
    return (
      <SignedOutScreen
        onGoogleSignIn={handleGoogleSignIn}
        onConnectAppsScript={async (url) => {
          await handleConnectAppsScript(url);
        }}
        onImportExcel={handleImportExcel}
        onEnableDemo={handleEnableDemo}
        isSigningIn={isSigningIn}
        notice={authNotice || syncError}
        defaultAppsScriptUrl={settings.appsScriptUrl}
      />
    );
  }

  // Gate 3: If user signed in with Google Auth, but hasn't synced yet and has no active data
  const needsSheetsSyncPrompt =
    user && connectionMode === 'google_oauth' && !auditReport && !isSyncing;

  return (
    <div className="h-screen flex overflow-hidden bg-slate-50">
      <Sidebar
        activeTab={activeNav}
        onSelectTab={setActiveNav}
        userRole={effectiveRole}
        isOpenMobile={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        anomalyCount={engineData.anomalies.length}
      />

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Top Bar (3-zone contract) */}
        <header className="bg-white border-b border-slate-200 px-5 py-3 flex items-center justify-between gap-6 shrink-0 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-1.5 text-slate-600 hover:text-slate-900 rounded-md"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <h1 className="text-sm sm:text-base font-display font-bold text-slate-900 truncate">
              {NAV_TITLES[activeNav]}
            </h1>
          </div>

          <div className="hidden md:flex items-center gap-3 text-xs text-slate-500 whitespace-nowrap">
            <span>{user?.email || 'Mode Lokal / Offline'}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono text-[#114D91] font-semibold">{effectiveRole}</span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleManualSync}
              disabled={isSyncing}
              className="px-3.5 py-2 text-xs font-medium bg-[#114D91] text-white rounded-lg hover:bg-[#0B3668] transition-colors flex items-center gap-1.5 whitespace-nowrap"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
              <span>{isSyncing ? 'Sinkronisasi...' : 'Sinkronkan'}</span>
            </button>
            <button
              type="button"
              onClick={async () => {
                await logout();
                setConnectionMode('unconnected');
                setAuditReport(null);
              }}
              className="p-2 text-slate-600 hover:text-red-700 border border-slate-200 rounded-lg"
              title="Keluar / Ganti Koneksi"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Main Scrollable Workspace */}
        <main className="flex-1 overflow-y-auto p-5 lg:p-7 space-y-5">
          {/* Explicit Simulation Mode Banner */}
          {connectionMode === 'demo_simulation' && (
            <div className="bg-amber-50 border border-amber-300 rounded-xl px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-xs text-amber-950 no-print">
              <div className="flex items-center gap-2">
                <FlaskConical className="w-4 h-4 text-amber-700 shrink-0" />
                <span>
                  <strong>MODE DEMO SIMULASI AKTIF</strong> — Data yang ditampilkan adalah data contoh terpisah, bukan data Google Spreadsheet asli.
                </span>
              </div>
              <button
                type="button"
                onClick={() => setActiveNav('integrasi')}
                className="font-semibold text-[#114D91] hover:underline whitespace-nowrap text-left"
              >
                Hubungkan Spreadsheet Asli
              </button>
            </div>
          )}

          {/* Signed-in Google Token Expired / Needs Sync Banner */}
          {needsSheetsSyncPrompt && (
            <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <p className="font-bold text-slate-900">
                    Sesi Google Sheets Perlu Otorisasi Ulang atau Sinkronisasi Awal
                  </p>
                  <p className="text-slate-600">
                    Demi keamanan, token akses Google Sheets tidak disimpan permanen di browser. Klik tombol di kanan untuk mengotorisasi baca spreadsheet dan mengaudit seluruh tab.
                  </p>
                  {syncError && <p className="text-red-700 font-medium">{syncError}</p>}
                </div>
              </div>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="px-4 py-2 bg-[#114D91] text-white text-xs font-medium rounded-lg hover:bg-[#0B3668] shrink-0 whitespace-nowrap"
              >
                Otorisasi &amp; Baca Spreadsheet
              </button>
            </div>
          )}

          {activeNav === 'dashboard' && (
            <DashboardView
              records={filteredLecturers}
              allRecordsCount={engineData.lecturers.length}
              anomalies={engineData.anomalies}
              settings={settings}
              connectionMode={connectionMode}
              lastSyncAt={auditReport?.fetchedAt || null}
              availablePeriods={engineData.availablePeriods}
              availableYears={engineData.availableAcademicYears}
              availableFaculties={engineData.availableFaculties}
              filterPeriod={filterPeriod}
              filterYear={filterYear}
              filterFaculty={filterFaculty}
              filterSearch={filterSearch}
              filterStatus={filterStatus}
              onChangeFilterPeriod={setFilterPeriod}
              onChangeFilterYear={setFilterYear}
              onChangeFilterFaculty={setFilterFaculty}
              onChangeFilterSearch={setFilterSearch}
              onChangeFilterStatus={setFilterStatus}
              onNavigate={setActiveNav}
              onSyncNow={handleManualSync}
              onExportExcel={() => exportRekapExcel(filteredLecturers, settings)}
              onPrintSummary={() =>
                downloadRekapSummaryPdf(
                  filteredLecturers,
                  settings,
                  connectionMode === 'demo_simulation'
                )
              }
              isSyncing={isSyncing}
            />
          )}

          {activeNav === 'dosen' && (
            <DosenView
              records={filteredLecturers}
              anomalies={engineData.anomalies}
              settings={settings}
              userRole={effectiveRole}
              userEmail={user?.email || 'admin'}
              onSaveOverride={async (ov) => {
                await saveLecturerOverride(ov);
                setOverrides((prev) => ({ ...prev, [ov.npp]: ov }));
              }}
              onPreviewLecturer={(r) => {
                setPreviewRecord(r);
                setActiveNav('pratinjau');
              }}
            />
          )}

          {activeNav === 'penugasan' && (
            <PenugasanView assignments={engineData.assignments} />
          )}

          {activeNav === 'rekap' && (
            <RekapHonorView
              records={filteredLecturers}
              settings={settings}
              userRole={effectiveRole}
              onAcknowledgeDiscrepancy={(npp) =>
                setAcknowledgedNpps((prev) => new Set(prev).add(npp))
              }
              onPreview={(r) => {
                setPreviewRecord(r);
                setActiveNav('pratinjau');
              }}
              onGenerateSingle={(r) => handleGenerateSinglePdf(r)}
              onGenerateBatchZip={handleGenerateBatchZip}
              onExportExcel={() => exportRekapExcel(filteredLecturers, settings)}
              onPrintSummary={() =>
                downloadRekapSummaryPdf(
                  filteredLecturers,
                  settings,
                  connectionMode === 'demo_simulation'
                )
              }
            />
          )}

          {activeNav === 'pratinjau' && (
            <PratinjauSlipView
              records={filteredLecturers}
              selectedRecord={previewRecord}
              onSelectRecord={setPreviewRecord}
              settings={settings}
              userRole={effectiveRole}
              isSimulation={connectionMode === 'demo_simulation'}
              onDownloadPdf={handleGenerateSinglePdf}
            />
          )}

          {activeNav === 'riwayat' && (
            <RiwayatSlipView
              history={history}
              userRole={effectiveRole}
              onDeleteItem={async (id) => {
                await deleteSlipHistoryItem(id);
                setHistory((prev) => prev.filter((h) => h.id !== id));
              }}
              onClearAll={async () => {
                await clearAllSlipHistory();
                setHistory([]);
              }}
              onImportBackup={async (recs) => {
                const count = await importSlipHistoryBulk(recs);
                setHistory(await listSlipHistory());
                return count;
              }}
              onPreviewHistory={(item) => {
                setPreviewRecord(item.recordSnapshot);
                setActiveNav('pratinjau');
              }}
            />
          )}

          {activeNav === 'pengaturan' && (
            <PengaturanView
              settings={settings}
              mappings={mappings}
              users={users}
              currentUserRole={effectiveRole}
              currentUserEmail={user?.email || 'admin'}
              onSaveSettings={async (next) => {
                setSettings(next);
                await saveAppSettings(next);
              }}
              onRestoreBackup={async (nextSettings, nextMappings) => {
                setSettings(nextSettings);
                await saveAppSettings(nextSettings);
                if (nextMappings) {
                  setMappings(nextMappings);
                  await saveColumnMappings(nextMappings);
                }
              }}
              onSaveUser={async (u) => {
                await saveAppUser(u);
                setUsers(await listAppUsers());
              }}
              onDeleteUser={async (id) => {
                await deleteAppUser(id);
                setUsers(await listAppUsers());
              }}
              onPreviewRole={setPreviewRoleOverride}
              previewRoleOverride={previewRoleOverride}
            />
          )}

          {activeNav === 'integrasi' && (
            <IntegrasiView
              audit={auditReport}
              mappings={mappings}
              settings={settings}
              connectionMode={connectionMode}
              userRole={effectiveRole}
              isSyncing={isSyncing}
              syncError={syncError}
              onUpdateMapping={handleUpdateMapping}
              onSyncGoogle={(id, gid) => handleSyncGoogle(id, gid)}
              onConnectAppsScript={(url, id, gid) =>
                handleConnectAppsScript(url, id, gid)
              }
              onImportExcel={handleImportExcel}
              onEnableDemo={handleEnableDemo}
              onGoogleLogin={handleGoogleSignIn}
            />
          )}

          {activeNav === 'panduan' && <PanduanView settings={settings} />}
        </main>
      </div>
    </div>
  );
}
