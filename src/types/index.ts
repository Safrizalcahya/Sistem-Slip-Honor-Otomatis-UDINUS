export type NavTab =
  | 'dashboard'
  | 'dosen'
  | 'penugasan'
  | 'rekap'
  | 'pratinjau'
  | 'riwayat'
  | 'pengaturan'
  | 'integrasi'
  | 'panduan';

export type ConnectionMode =
  | 'unconnected'
  | 'google_oauth'
  | 'apps_script'
  | 'excel_import'
  | 'demo_simulation';

export type UserRole = 'Super Admin' | 'Admin Fakultas' | 'Operator' | 'Viewer';

export interface AppUser {
  id: string;
  email: string;
  name: string;
  role: UserRole;
  unitScope: string;
  active: boolean;
  createdAt: string;
}

export type SheetRole =
  | 'master_dosen'
  | 'penugasan'
  | 'rekap_honor'
  | 'tarif_referensi'
  | 'lainnya';

export type ColumnDataType = 'identifier' | 'currency' | 'number' | 'date' | 'text' | 'empty';

export interface ColumnProfile {
  index: number;
  letter: string;
  header: string;
  inferredType: ColumnDataType;
  nonEmptyCount: number;
  sampleValues: string[];
}

export interface SheetMetadataInfo {
  sheetId: number;
  title: string;
  index: number;
  hidden: boolean;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetTabAudit {
  sheetId: number;
  title: string;
  hidden: boolean;
  isInitialGid: boolean;
  totalRows: number;
  totalCols: number;
  headerRowIndex: number; // 0-based index of top header row
  dataStartRowIndex: number; // 0-based index of first data row (headerRowIndex + 1 or + 2 for 2-row merged headers)
  detectedPeriod?: string;
  detectedAcademicYear?: string;
  headers: string[];
  columns: ColumnProfile[];
  detectedRole: SheetRole;
  rawValues: (string | number | boolean | null)[][];
  formattedValues: string[][];
}

export interface SpreadsheetAuditReport {
  spreadsheetId: string;
  spreadsheetTitle: string;
  initialGid: number;
  sourceMode: ConnectionMode;
  fetchedAt: string;
  tabs: SpreadsheetTabAudit[];
  warnings: string[];
}

export type StandardFieldKey =
  | 'npp'
  | 'nama'
  | 'bank'
  | 'rekening'
  | 'jenisPenugasan'
  | 'mataKuliah'
  | 'tanggal'
  | 'jam'
  | 'periode'
  | 'tahunAkademik'
  | 'fakultas'
  | 'jumlahKelas'
  | 'jumlahMahasiswa'
  | 'jumlahJaga'
  | 'tarif'
  | 'nominalHonor'
  | 'pajak'
  | 'honorBersih'
  | 'comp_panitia'
  | 'comp_osce'
  | 'comp_soca'
  | 'comp_soal'
  | 'comp_koreksi'
  | 'comp_koordinator_pengawas'
  | 'comp_pengawas'
  | 'comp_penguji'
  | 'comp_probandus'
  | 'comp_pendamping'
  | 'comp_lainnya';

export interface SheetColumnMapping {
  sheetTitle: string;
  role: SheetRole;
  headerRowIndex: number;
  dataStartRowIndex?: number;
  fields: Partial<Record<StandardFieldKey, string>>; // fieldKey -> exact column header name
}

export type SpreadsheetMappingConfig = Record<string, SheetColumnMapping>;

export interface LecturerLocalOverride {
  npp: string;
  namaBank?: string;
  nomorRekening?: string;
  catatan?: string;
  updatedAt: string;
  updatedBy: string;
}

export interface AssignmentItem {
  id: string;
  npp: string;
  namaDosen: string;
  jenisPenugasan: string;
  mataKuliah: string;
  tanggal: string;
  jam: string;
  periode: string;
  tahunAkademik: string;
  fakultas: string;
  jumlahPenugasan: number;
  tarif: number | null;
  nominal: number | null;
  sourceSheet: string;
  sourceRow: number;
  matchedLecturer: boolean;
  isDuplicate: boolean;
}

export interface HonorComponentItem {
  key: string;
  label: string;
  jumlah: number;
  tarif: number | null;
  total: number;
  source: 'spreadsheet_column' | 'assignment_aggregate';
}

export interface RekapJagaCategory {
  key: string;
  label: string;
  jumlah: number;
  nominal: number;
}

export type ReconciliationStatus = 'tervalidasi' | 'selisih' | 'belum_lengkap';

export interface LecturerHonorRecord {
  npp: string;
  namaDosen: string;
  namaBank: string;
  nomorRekening: string;
  hasLocalOverride: boolean;
  fakultas: string;
  periode: string;
  tahunAkademik: string;
  totalPenugasan: number;
  components: HonorComponentItem[];
  rekapJaga: RekapJagaCategory[];
  assignments: AssignmentItem[];
  spreadsheetHonorKotor: number | null;
  spreadsheetPajak: number | null;
  spreadsheetHonorBersih: number | null;
  calculatedHonorKotor: number;
  calculatedPajak: number;
  calculatedHonorBersih: number;
  effectiveHonorKotor: number;
  effectivePajak: number;
  effectiveHonorBersih: number;
  selisihKotor: number;
  selisihBersih: number;
  reconciliationStatus: ReconciliationStatus;
  reconciliationAcknowledged: boolean;
  warnings: string[];
  isGenerated: boolean;
  lastGeneratedSlipNo?: string;
}

export type AnomalyType =
  | 'npp_kosong'
  | 'nama_duplikat'
  | 'rekening_kosong'
  | 'dosen_tidak_ditemukan'
  | 'penugasan_tanpa_npp'
  | 'penugasan_duplikat'
  | 'selisih_rekonsiliasi';

export interface DataAnomaly {
  id: string;
  type: AnomalyType;
  severity: 'error' | 'warning';
  sheetName: string;
  rowIndex: number | null;
  npp: string;
  nama: string;
  message: string;
}

export interface SlipPreviewOverrides {
  namaBank?: string;
  nomorRekening?: string;
  catatan?: string;
  hideZeroComponents?: boolean;
  showNominalOnPage2?: boolean;
  tanggalCetak?: string;
  ketuaPelaksanaNama?: string;
  ketuaPelaksanaJabatan?: string;
  wakilDekanNama?: string;
  wakilDekanJabatan?: string;
  dekanNama?: string;
  dekanJabatan?: string;
  extraNotes?: string;
}

export interface SlipHistoryRecord {
  id: string;
  generationId: string;
  slipNumber: string;
  npp: string;
  namaDosen: string;
  periode: string;
  tahunAkademik: string;
  fakultas: string;
  generatedAt: string;
  generatedBy: string;
  honorKotor: number;
  pajak: number;
  honorBersih: number;
  status: 'Berhasil' | 'Simulasi';
  filename: string;
  recordSnapshot: LecturerHonorRecord;
  settingsSnapshot: AppSettings;
  overridesSnapshot?: SlipPreviewOverrides;
}

export interface ComponentSetting {
  key: string;
  label: string;
  enabled: boolean;
}

export interface AppSettings {
  universityName: string;
  universityAddress: string;
  facultyName: string;
  activePeriod: string;
  academicYear: string;
  printDate: string;
  taxRatePercent: number;
  slipNumberFormat: string;
  filenameFormat: string;
  chairmanName: string;
  chairmanNpp: string;
  chairmanTitle: string;
  viceDeanName: string;
  viceDeanNpp: string;
  viceDeanTitle: string;
  deanName: string;
  deanNpp: string;
  deanTitle: string;
  hideZeroComponents: boolean;
  showNominalOnPage2: boolean;
  maskBankAccountInTable: boolean;
  useSpreadsheetTaxIfAvailable: boolean;
  spreadsheetId: string;
  initialGid: number;
  appsScriptUrl: string;
  enabledComponents: ComponentSetting[];
}
