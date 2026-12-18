import {
  AppSettings,
  AppUser,
  LecturerLocalOverride,
  SlipHistoryRecord,
  SpreadsheetMappingConfig,
} from '../types';

const DB_NAME = 'udinus_slip_honor_db';
const DB_VERSION = 1;

const STORES = {
  HISTORY: 'slip_history',
  OVERRIDES: 'lecturer_overrides',
  SETTINGS: 'app_settings',
  USERS: 'app_users',
} as const;

export const DEFAULT_SETTINGS: AppSettings = {
  universityName: 'UNIVERSITAS DIAN NUSWANTORO',
  universityAddress: 'Jl. Imam Bonjol No. 207 Semarang 50131 · Telp. (024) 3517261',
  facultyName: 'Fakultas Kedokteran / Fakultas Ilmu Komputer',
  activePeriod: 'SEMUA',
  academicYear: '2025/2026',
  printDate: new Date().toISOString().slice(0, 10),
  taxRatePercent: 5,
  slipNumberFormat: 'SLIP/{PERIODE}/{TAHUN}/{SEQ}',
  filenameFormat: 'SLIP_HONOR_{NPP}_{NAMA}_{PERIODE}_{TAHUN}.pdf',
  chairmanName: 'Ketua Pelaksana Ujian',
  chairmanNpp: '-',
  chairmanTitle: 'Ketua Pelaksana Ujian',
  viceDeanName: 'Wakil Dekan Bidang Akademik & Keuangan',
  viceDeanNpp: '-',
  viceDeanTitle: 'Wakil Dekan I',
  deanName: 'Dekan Fakultas',
  deanNpp: '-',
  deanTitle: 'Dekan',
  hideZeroComponents: true,
  showNominalOnPage2: true,
  maskBankAccountInTable: false,
  useSpreadsheetTaxIfAvailable: true,
  spreadsheetId: '17B7ggHjdSErNOkt7cdJrGnW_kXbXJlRXM0L_KjzIIU8',
  initialGid: 1132300885,
  appsScriptUrl: '',
  enabledComponents: [
    { key: 'comp_panitia', label: 'Honor Panitia', enabled: true },
    { key: 'comp_osce', label: 'Honor Ujian Praktik / OSCE', enabled: true },
    { key: 'comp_soca', label: 'Honor SOCA', enabled: true },
    { key: 'comp_soal', label: 'Honor Pembuatan Soal', enabled: true },
    { key: 'comp_koreksi', label: 'Honor Koreksi', enabled: true },
    { key: 'comp_koordinator_pengawas', label: 'Honor Koordinator Pengawas', enabled: true },
    { key: 'comp_pengawas', label: 'Honor Pengawas Ujian', enabled: true },
    { key: 'comp_penguji', label: 'Honor Penguji', enabled: true },
    { key: 'comp_probandus', label: 'Honor Probandus', enabled: true },
    { key: 'comp_pendamping', label: 'Honor Pendamping', enabled: true },
    { key: 'comp_lainnya', label: 'Komponen Honor Lainnya', enabled: true },
  ],
};

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORES.HISTORY)) {
        const s = db.createObjectStore(STORES.HISTORY, { keyPath: 'id' });
        s.createIndex('generatedAt', 'generatedAt', { unique: false });
        s.createIndex('npp', 'npp', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.OVERRIDES)) {
        db.createObjectStore(STORES.OVERRIDES, { keyPath: 'npp' });
      }
      if (!db.objectStoreNames.contains(STORES.SETTINGS)) {
        db.createObjectStore(STORES.SETTINGS, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.USERS)) {
        const u = db.createObjectStore(STORES.USERS, { keyPath: 'id' });
        u.createIndex('email', 'email', { unique: true });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve((req.result as T[]) || []);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function clearStore(storeName: string): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

// Slip History
export async function listSlipHistory(): Promise<SlipHistoryRecord[]> {
  const rows = await getAllFromStore<SlipHistoryRecord>(STORES.HISTORY);
  return rows.sort((a, b) => b.generatedAt.localeCompare(a.generatedAt));
}

export async function saveSlipHistory(record: SlipHistoryRecord): Promise<void> {
  await putInStore(STORES.HISTORY, record);
}

export async function deleteSlipHistoryItem(id: string): Promise<void> {
  await deleteFromStore(STORES.HISTORY, id);
}

export async function clearAllSlipHistory(): Promise<void> {
  await clearStore(STORES.HISTORY);
}

export async function importSlipHistoryBulk(records: SlipHistoryRecord[]): Promise<number> {
  let count = 0;
  for (const r of records) {
    if (r && r.id && r.npp && r.slipNumber) {
      await putInStore(STORES.HISTORY, r);
      count += 1;
    }
  }
  return count;
}

// Lecturer Local Overrides (rekening/bank additions without changing source spreadsheet)
export async function listLecturerOverrides(): Promise<Record<string, LecturerLocalOverride>> {
  const rows = await getAllFromStore<LecturerLocalOverride>(STORES.OVERRIDES);
  const map: Record<string, LecturerLocalOverride> = {};
  for (const r of rows) {
    map[r.npp] = r;
  }
  return map;
}

export async function saveLecturerOverride(override: LecturerLocalOverride): Promise<void> {
  await putInStore(STORES.OVERRIDES, override);
}

// App Settings & Column Mapping
export async function loadAppSettings(): Promise<AppSettings> {
  const db = await openDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORES.SETTINGS, 'readonly');
    const req = tx.objectStore(STORES.SETTINGS).get('main_settings');
    req.onsuccess = () => {
      const data = req.result?.value as Partial<AppSettings> | undefined;
      resolve({ ...DEFAULT_SETTINGS, ...(data || {}) });
    };
    req.onerror = () => resolve(DEFAULT_SETTINGS);
  });
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await putInStore(STORES.SETTINGS, { key: 'main_settings', value: settings });
}

export async function loadColumnMappings(): Promise<SpreadsheetMappingConfig> {
  const db = await openDb();
  return new Promise((resolve) => {
    const tx = db.transaction(STORES.SETTINGS, 'readonly');
    const req = tx.objectStore(STORES.SETTINGS).get('column_mappings');
    req.onsuccess = () => resolve((req.result?.value as SpreadsheetMappingConfig) || {});
    req.onerror = () => resolve({});
  });
}

export async function saveColumnMappings(mappings: SpreadsheetMappingConfig): Promise<void> {
  await putInStore(STORES.SETTINGS, { key: 'column_mappings', value: mappings });
}

// Users & Access Control
export async function listAppUsers(): Promise<AppUser[]> {
  return getAllFromStore<AppUser>(STORES.USERS);
}

export async function saveAppUser(user: AppUser): Promise<void> {
  await putInStore(STORES.USERS, user);
}

export async function deleteAppUser(id: string): Promise<void> {
  await deleteFromStore(STORES.USERS, id);
}
