import * as XLSX from 'xlsx';
import {
  ColumnDataType,
  ColumnProfile,
  ConnectionMode,
  SheetColumnMapping,
  SheetMetadataInfo,
  SheetRole,
  SpreadsheetAuditReport,
  SpreadsheetMappingConfig,
  SpreadsheetTabAudit,
  StandardFieldKey,
} from '../types';
import { parseIndonesianNumber } from '../utils/terbilang';

function colIndexToLetter(index: number): string {
  let letter = '';
  let temp = index;
  while (temp >= 0) {
    letter = String.fromCharCode((temp % 26) + 65) + letter;
    temp = Math.floor(temp / 26) - 1;
  }
  return letter;
}

export function extractSpreadsheetId(input: string): string {
  const trimmed = (input || '').trim();
  const match = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (match && match[1]) return match[1];
  return trimmed;
}

export function extractGidFromUrl(input: string): number | null {
  const match = (input || '').match(/[?#&]gid=(\d+)/);
  return match && match[1] ? Number(match[1]) : null;
}

const HEADER_KEYWORDS = [
  'npp',
  'nip',
  'nidn',
  'nama',
  'dosen',
  'bank',
  'rekening',
  'norek',
  'no rek',
  'tugas',
  'penugasan',
  'jabatan',
  'mata kuliah',
  'matkul',
  'blok',
  'modul',
  'tanggal',
  'tgl',
  'jam',
  'waktu',
  'sesi',
  'periode',
  'ujian',
  'tahun',
  'fakultas',
  'prodi',
  'unit',
  'jumlah',
  'jml',
  'qty',
  'kelas',
  'mahasiswa',
  'mhs',
  'jaga',
  'tarif',
  'satuan',
  'nominal',
  'honor',
  'total',
  'kotor',
  'bruto',
  'pajak',
  'pph',
  'bersih',
  'netto',
  'diterima',
  'osce',
  'soca',
  'uts',
  'uas',
  'soal',
  'koreksi',
  'panitia',
  'pengawas',
  'penguji',
  'probandus',
  'pendamping',
];

function detectHeaderRowIndex(rows: (string | number | boolean | null)[][]): number {
  const maxScan = Math.min(rows.length, 20);
  let bestIndex = 0;
  let bestScore = -1;

  for (let r = 0; r < maxScan; r++) {
    const row = rows[r] || [];
    const nonEmpty = row.filter((c) => c !== null && c !== undefined && String(c).trim() !== '');
    if (nonEmpty.length < 2) continue;

    let keywordHits = 0;
    let textCells = 0;
    for (const cell of nonEmpty) {
      const s = String(cell).trim().toLowerCase();
      if (typeof cell === 'string' && !/^\d+(\.\d+)?$/.test(s)) {
        textCells += 1;
      }
      for (const kw of HEADER_KEYWORDS) {
        if (s.includes(kw)) {
          keywordHits += 1;
          break;
        }
      }
    }

    const score = keywordHits * 4 + textCells + nonEmpty.length * 0.5;
    if (score > bestScore) {
      bestScore = score;
      bestIndex = r;
    }
  }
  return bestIndex;
}

function inferColumnType(samples: (string | number | boolean | null)[]): ColumnDataType {
  const valid = samples.filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
  if (valid.length === 0) return 'empty';

  let numCount = 0;
  let currencyCount = 0;
  let dateCount = 0;
  let idCount = 0;

  for (const val of valid) {
    const str = String(val).trim();
    if (/^rp\.?\s*[\d.,]+/i.test(str)) {
      currencyCount += 1;
    } else if (/^\d{4}[-/]\d{1,2}[-/]\d{1,2}$/.test(str) || /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}$/.test(str)) {
      dateCount += 1;
    } else if (/^\d{1,4}\.\d{2}\.\d{3,5}$/.test(str) || /^[A-Z0-9.-]{6,}$/i.test(str) && /\d/.test(str) && /[.-]/.test(str)) {
      idCount += 1;
    } else if (typeof val === 'number' || /^[\d.,-]+$/.test(str)) {
      const parsed = parseIndonesianNumber(val);
      if (parsed !== null) {
        if (parsed >= 10000 && (str.includes('.') || str.includes(',') || parsed % 500 === 0)) {
          currencyCount += 1;
        } else {
          numCount += 1;
        }
      }
    }
  }

  const total = valid.length;
  if (idCount / total >= 0.5) return 'identifier';
  if (dateCount / total >= 0.5) return 'date';
  if (currencyCount / total >= 0.5) return 'currency';
  if ((numCount + currencyCount) / total >= 0.6) return 'number';
  return 'text';
}

function detectSheetRole(
  title: string,
  headers: string[],
  isInitialGid = false
): SheetRole {
  const t = title.toLowerCase();
  const hJoined = headers.join(' ').toLowerCase();

  if (isInitialGid || t === 'rincian' || t.includes('rekap')) {
    return 'rekap_honor';
  }
  if (t.includes('tarif') || t.includes('referensi') || t.includes('standar')) {
    return 'tarif_referensi';
  }
  if (
    t.includes('bank') ||
    t.includes('master') ||
    (t.includes('dosen') && !t.includes('pengawas') && !t.includes('osce') && !t.includes('soal'))
  ) {
    return 'master_dosen';
  }
  if (
    t.includes('pengawas') ||
    t.includes('osce') ||
    t.includes('soca') ||
    t.includes('soal') ||
    t.includes('koreksi') ||
    t.includes('panitia') ||
    t.includes('jadwal') ||
    t.includes('penugasan') ||
    t.includes('jaga') ||
    t.includes('list ujian') ||
    t.includes('sk ') ||
    (hJoined.includes('mata kuliah') && (hJoined.includes('tanggal') || hJoined.includes('jam')))
  ) {
    return 'penugasan';
  }
  if (t.includes('biku')) {
    return 'lainnya';
  }
  if (
    hJoined.includes('honor kotor') ||
    (hJoined.includes('pajak') && hJoined.includes('honor bersih'))
  ) {
    return 'rekap_honor';
  }
  if (hJoined.includes('rekening') && hJoined.includes('bank')) {
    return 'master_dosen';
  }
  return 'lainnya';
}

function detectPeriodAndYearFromTab(
  title: string,
  rawValues: (string | number | boolean | null)[][],
  headerRowIndex: number
): { period?: string; academicYear?: string } {
  const bannerText = [
    title,
    ...rawValues.slice(0, headerRowIndex).flat().map((c) => String(c ?? '')),
  ]
    .join(' ')
    .toUpperCase();

  let period: string | undefined;
  if (/\bOSCE\b/.test(bannerText) && !/\bUTS\b/.test(bannerText)) period = 'OSCE';
  else if (/\bSOCA\b/.test(bannerText) && !/\bUTS\b/.test(bannerText)) period = 'SOCA';
  else if (/\bUTS\b/.test(bannerText)) period = 'UTS';
  else if (/\bUAS\b/.test(bannerText)) period = 'UAS';

  const yearMatch = bannerText.match(/\b(20\d{2}\s*\/\s*20\d{2})\b/);
  const academicYear = yearMatch ? yearMatch[1].replace(/\s+/g, '') : undefined;
  return { period, academicYear };
}

function isMergedSubHeaderRow(
  primaryRow: (string | number | boolean | null)[],
  candidateRow: (string | number | boolean | null)[] | undefined
): boolean {
  if (!candidateRow || candidateRow.length === 0) return false;
  const nonEmptyCells = candidateRow.filter(
    (c) => c !== null && c !== undefined && String(c).trim() !== ''
  );
  if (nonEmptyCells.length < 2) return false;

  // Primary header row must have at least one empty gap (merged parent cell) AND candidate row must also leave at least one primary cell empty (e.g. No/NPP/Nama)
  const primaryStrings = primaryRow.map((c) => String(c ?? '').trim());
  const lastPrimaryIdx = primaryStrings.reduce((acc, s, idx) => (s ? idx : acc), -1);
  const hasPrimaryGap = primaryStrings.slice(0, lastPrimaryIdx + 1).some((s) => s === '');
  const hasCandidateEmptyUnderPrimary = primaryStrings.some(
    (p, idx) => p !== '' && String(candidateRow[idx] ?? '').trim() === ''
  );
  if (!hasPrimaryGap || !hasCandidateEmptyUnderPrimary) {
    return false;
  }

  // Reject data rows containing NPPs, row index 1, dates, times, or numbers
  for (const c of nonEmptyCells) {
    const s = String(c).trim();
    if (
      s === '1' ||
      /^\d{1,4}\.\d{2}\./.test(s) ||
      /^\d{4}[-/]\d{1,2}[-/]\d{1,2}/.test(s) ||
      /^\d{1,2}[-/]\d{1,2}[-/]\d{2,4}/.test(s) ||
      /\d{1,2}[:.]\d{2}\s*[-–]/.test(s) ||
      /^rp\.?\s*[\d.,]+$/i.test(s) ||
      /^\d[\d.,]*$/.test(s)
    ) {
      return false;
    }
  }

  return nonEmptyCells.every((c) => String(c).trim().length <= 40);
}

const FIELD_PATTERNS: { field: StandardFieldKey; patterns: RegExp[] }[] = [
  { field: 'npp', patterns: [/^npp$/i, /\bnpp\b/i, /\bnip\b/i, /id.?dosen/i] },
  { field: 'nama', patterns: [/^nama$/i, /nama.?dosen/i, /nama.?penerima/i, /penerima/i] },
  { field: 'bank', patterns: [/nama.?bank/i, /^bank$/i, /bank.?transfer/i, /\bbank\b/i] },
  { field: 'rekening', patterns: [/no\.?\s*rek/i, /nomor.?rekening/i, /^rekening$/i, /norek/i] },
  { field: 'jenisPenugasan', patterns: [/jenis.?penugasan/i, /jenis.?tugas/i, /\bperan\b/i, /\btugas\b/i, /\bjabatan\b/i, /\bposisi\b/i, /\bstatus\b/i] },
  { field: 'mataKuliah', patterns: [/mata.?kuliah/i, /\bmatkul\b/i, /\bmk\b/i, /\bblok\b/i, /\bmodul\b/i, /\bstasi\b/i, /materi/i, /kegiatan/i, /ujian/i] },
  { field: 'tanggal', patterns: [/^tanggal$/i, /\btgl\b/i, /hari.?tgl/i, /\bhari\b/i, /\bdate\b/i] },
  { field: 'jam', patterns: [/^jam$/i, /\bwaktu\b/i, /\bpukul\b/i, /\bsesi\b/i] },
  { field: 'periode', patterns: [/^periode/i, /jenis.?ujian/i, /tahap/i] },
  { field: 'tahunAkademik', patterns: [/tahun.?akademik/i, /\bta\b/i, /semester/i] },
  { field: 'fakultas', patterns: [/fakultas/i, /\bunit\b/i, /\bprodi\b/i, /program.?studi/i] },
  { field: 'comp_panitia', patterns: [/\bpanitia\b/i] },
  { field: 'comp_osce', patterns: [/\bosce\b/i, /praktik/i] },
  { field: 'comp_soca', patterns: [/\bsoca\b/i] },
  { field: 'comp_soal', patterns: [/honor\s*soal/i, /pembuatan.?soal/i, /^soal/i] },
  { field: 'comp_koreksi', patterns: [/honor\s*koreksi/i, /^koreksi/i] },
  { field: 'comp_koordinator_pengawas', patterns: [/honor\s*koor/i, /koordinator.?pengawas/i, /koor\.?\s*pengawas/i] },
  { field: 'comp_pengawas', patterns: [/honor\s*pengawas/i, /^pengawas/i] },
  { field: 'comp_penguji', patterns: [/honor\s*penguji/i, /^penguji/i] },
  { field: 'comp_probandus', patterns: [/probandus/i] },
  { field: 'comp_pendamping', patterns: [/pendamping/i] },
  { field: 'comp_lainnya', patterns: [/lainnya/i, /tambahan/i, /insentif/i] },
  { field: 'jumlahKelas', patterns: [/jml.?kelas/i, /jumlah.?kelas/i, /\bkelas\b/i] },
  { field: 'jumlahMahasiswa', patterns: [/jml.?mhs/i, /jumlah.?mahasiswa/i, /\bmhs\b/i, /mahasiswa/i] },
  { field: 'jumlahJaga', patterns: [/jml.?jaga/i, /jumlah.?jaga/i, /jumlah.?penugasan/i, /^jumlah$/i, /^qty$/i, /^vol/i] },
  { field: 'tarif', patterns: [/^tarif/i, /satuan/i, /besaran/i, /rate/i] },
  { field: 'honorBersih', patterns: [/honor.?bersih/i, /total.?diterima/i, /netto/i, /dibayar/i, /^bersih$/i] },
  { field: 'pajak', patterns: [/pajak/i, /pph/i, /potongan/i] },
  { field: 'nominalHonor', patterns: [/honor.?kotor/i, /total.?honor/i, /nominal.?honor/i, /^nominal$/i, /bruto/i, /^jumlah.?honor$/i, /^honor$/i] },
];

export function buildAutoMappingForTab(tab: SpreadsheetTabAudit): SheetColumnMapping {
  const fields: Partial<Record<StandardFieldKey, string>> = {};
  const usedHeaders = new Set<string>();

  for (const rule of FIELD_PATTERNS) {
    for (const h of tab.headers) {
      if (!h || usedHeaders.has(h)) continue;
      if (rule.patterns.some((rx) => rx.test(h))) {
        fields[rule.field] = h;
        usedHeaders.add(h);
        break;
      }
    }
  }

  return {
    sheetTitle: tab.title,
    role: tab.detectedRole,
    headerRowIndex: tab.headerRowIndex,
    dataStartRowIndex: tab.dataStartRowIndex,
    fields,
  };
}

export function buildTabAudit(
  sheetId: number,
  title: string,
  hidden: boolean,
  initialGid: number,
  rawValues: (string | number | boolean | null)[][],
  formattedValues: string[][]
): SpreadsheetTabAudit {
  const headerRowIndex = detectHeaderRowIndex(rawValues);
  const rawHeaderRow = rawValues[headerRowIndex] || [];
  const fmtHeaderRow = formattedValues[headerRowIndex] || [];
  const rawSubRow = rawValues[headerRowIndex + 1];
  const fmtSubRow = formattedValues[headerRowIndex + 1];
  const hasSubHeader = isMergedSubHeaderRow(rawHeaderRow, rawSubRow);
  const dataStartRowIndex = hasSubHeader ? headerRowIndex + 2 : headerRowIndex + 1;

  const maxCols = Math.max(
    rawHeaderRow.length,
    rawSubRow?.length ?? 0,
    ...rawValues.slice(0, 30).map((r) => (r ? r.length : 0)),
    0
  );

  const headers: string[] = [];
  const columns: ColumnProfile[] = [];
  const dataRows = rawValues.slice(dataStartRowIndex);

  let lastParentHeader = '';
  for (let c = 0; c < maxCols; c++) {
    const rawTop = String(fmtHeaderRow[c] ?? rawHeaderRow[c] ?? '').trim();
    if (rawTop) {
      lastParentHeader = rawTop;
    }
    const rawSub = hasSubHeader
      ? String(fmtSubRow?.[c] ?? rawSubRow?.[c] ?? '').trim()
      : '';

    let headerName = '';
    if (rawTop && rawSub && rawTop.toLowerCase() !== rawSub.toLowerCase()) {
      headerName = `${rawTop} · ${rawSub}`;
    } else if (!rawTop && rawSub) {
      headerName = lastParentHeader ? `${lastParentHeader} · ${rawSub}` : rawSub;
    } else {
      headerName = rawTop || rawSub;
    }

    if (!headerName) {
      headerName = `Kolom_${colIndexToLetter(c)}`;
    }
    if (headers.includes(headerName)) {
      headerName = `${headerName} (${colIndexToLetter(c)})`;
    }
    headers.push(headerName);

    const colSamples = dataRows.map((r) => (r && r[c] !== undefined ? r[c] : null));
    const nonEmpty = colSamples.filter((v) => v !== null && v !== undefined && String(v).trim() !== '');
    columns.push({
      index: c,
      letter: colIndexToLetter(c),
      header: headerName,
      inferredType: inferColumnType(colSamples.slice(0, 30)),
      nonEmptyCount: nonEmpty.length,
      sampleValues: nonEmpty.slice(0, 3).map((v) => String(v).trim()),
    });
  }

  const { period, academicYear } = detectPeriodAndYearFromTab(
    title,
    rawValues,
    headerRowIndex
  );

  return {
    sheetId,
    title,
    hidden,
    isInitialGid: sheetId === initialGid,
    totalRows: Math.max(0, rawValues.length - dataStartRowIndex),
    totalCols: maxCols,
    headerRowIndex,
    dataStartRowIndex,
    detectedPeriod: period,
    detectedAcademicYear: academicYear,
    headers,
    columns,
    detectedRole: detectSheetRole(title, headers, sheetId === initialGid),
    rawValues,
    formattedValues,
  };
}

export function generateAuditWarnings(
  tabs: SpreadsheetTabAudit[],
  mappings: SpreadsheetMappingConfig
): string[] {
  const warnings: string[] = [];
  if (tabs.length === 0) {
    warnings.push('Tidak ada sheet/tab yang ditemukan pada sumber data.');
    return warnings;
  }

  let hasAnyNpp = false;
  let hasAnyNama = false;
  let hasAnyHonor = false;

  for (const tab of tabs) {
    const map = mappings[tab.title];
    if (!map) continue;
    if (map.fields.npp) hasAnyNpp = true;
    if (map.fields.nama) hasAnyNama = true;
    if (
      map.fields.nominalHonor ||
      map.fields.honorBersih ||
      Object.keys(map.fields).some((k) => k.startsWith('comp_'))
    ) {
      hasAnyHonor = true;
    }

    if (tab.totalRows === 0) {
      warnings.push(`Tab "${tab.title}" tidak memiliki baris data di bawah baris header.`);
    }
    if ((map.role === 'rekap_honor' || map.role === 'penugasan') && !map.fields.npp) {
      warnings.push(
        `Tab "${tab.title}" (${map.role}) belum memiliki pemetaan kolom NPP. Pencocokan antar-sheet memerlukan kolom NPP.`
      );
    }
  }

  if (!hasAnyNpp) {
    warnings.push('Peringatan: Belum ada kolom NPP yang terpetakan di sheet manapun. Silakan atur pada Pemetaan Kolom.');
  }
  if (!hasAnyNama) {
    warnings.push('Peringatan: Belum ada kolom Nama Dosen yang terpetakan.');
  }
  if (!hasAnyHonor) {
    warnings.push('Peringatan: Belum ada kolom nominal/komponen honor yang terpetakan. Sistem tidak membuat tarif asumsi sendiri.');
  }

  return warnings;
}

/**
 * 1. Fetch Live Google Spreadsheet via Google Sheets API v4 (READ-ONLY)
 */
export async function fetchGoogleSpreadsheetAudit(
  spreadsheetIdRaw: string,
  initialGid: number,
  accessToken: string
): Promise<SpreadsheetAuditReport> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdRaw);
  const metaUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
    spreadsheetId
  )}?fields=properties.title,sheets.properties`;

  const metaRes = await fetch(metaUrl, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (metaRes.status === 401) {
    throw new Error('AUTH_401: Sesi Google Sheets berakhir. Silakan login ulang dengan akun Google.');
  }
  if (metaRes.status === 403) {
    throw new Error(
      `AKSES_DITOLAK: Akun Google Anda belum memiliki izin akses baca ke Spreadsheet ID ${spreadsheetId}. Pastikan spreadsheet dibagikan minimal sebagai Viewer.`
    );
  }
  if (!metaRes.ok) {
    const errText = await metaRes.text();
    throw new Error(`Gagal membaca metadata spreadsheet (${metaRes.status}): ${errText}`);
  }

  const metaJson = (await metaRes.json()) as {
    properties?: { title?: string };
    sheets?: {
      properties: {
        sheetId: number;
        title: string;
        index: number;
        hidden?: boolean;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }[];
  };

  const sheetsMeta: SheetMetadataInfo[] = (metaJson.sheets || []).map((s) => ({
    sheetId: s.properties.sheetId,
    title: s.properties.title,
    index: s.properties.index,
    hidden: Boolean(s.properties.hidden),
    rowCount: s.properties.gridProperties?.rowCount ?? 1000,
    columnCount: s.properties.gridProperties?.columnCount ?? 30,
  }));

  if (sheetsMeta.length === 0) {
    throw new Error('Spreadsheet tidak memiliki tab sheet.');
  }

  const rangesQuery = sheetsMeta
    .map((s) => {
      const escaped = s.title.replace(/'/g, "''");
      return `ranges=${encodeURIComponent(`'${escaped}'`)}`;
    })
    .join('&');

  const [unformattedRes, formattedRes] = await Promise.all([
    fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchGet?${rangesQuery}&valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    ),
    fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(
        spreadsheetId
      )}/values:batchGet?${rangesQuery}&valueRenderOption=FORMATTED_VALUE&dateTimeRenderOption=FORMATTED_STRING`,
      { headers: { Authorization: `Bearer ${accessToken}` } }
    ),
  ]);

  if (!unformattedRes.ok || !formattedRes.ok) {
    throw new Error('Gagal membaca nilai sel spreadsheet melalui batchGet.');
  }

  const unformattedData = (await unformattedRes.json()) as {
    valueRanges?: { values?: (string | number | boolean | null)[][] }[];
  };
  const formattedData = (await formattedRes.json()) as {
    valueRanges?: { values?: string[][] }[];
  };

  const tabs: SpreadsheetTabAudit[] = sheetsMeta.map((meta, idx) => {
    const rawVals = unformattedData.valueRanges?.[idx]?.values || [];
    const fmtVals = formattedData.valueRanges?.[idx]?.values || [];
    return buildTabAudit(meta.sheetId, meta.title, meta.hidden, initialGid, rawVals, fmtVals);
  });

  const autoMappings: SpreadsheetMappingConfig = {};
  for (const t of tabs) {
    autoMappings[t.title] = buildAutoMappingForTab(t);
  }

  return {
    spreadsheetId,
    spreadsheetTitle: metaJson.properties?.title || 'Google Spreadsheet',
    initialGid,
    sourceMode: 'google_oauth',
    fetchedAt: new Date().toISOString(),
    tabs,
    warnings: generateAuditWarnings(tabs, autoMappings),
  };
}

/**
 * 2. Fetch via Google Apps Script Web App (Read-Only Proxy)
 */
export async function fetchAppsScriptAudit(
  appsScriptUrl: string,
  spreadsheetIdRaw: string,
  initialGid: number
): Promise<SpreadsheetAuditReport> {
  const spreadsheetId = extractSpreadsheetId(spreadsheetIdRaw);
  const url = new URL(appsScriptUrl.trim());
  url.searchParams.set('spreadsheetId', spreadsheetId);
  url.searchParams.set('action', 'readAll');

  const res = await fetch(url.toString(), { method: 'GET' });
  if (!res.ok) {
    throw new Error(`Apps Script merespons status ${res.status}. Pastikan Web App di-deploy dengan akses yang sesuai.`);
  }
  const json = (await res.json()) as {
    ok?: boolean;
    error?: string;
    spreadsheetTitle?: string;
    sheets?: {
      sheetId: number;
      title: string;
      hidden?: boolean;
      rawValues?: (string | number | boolean | null)[][];
      formattedValues?: string[][];
    }[];
  };

  if (json.error || !json.sheets) {
    throw new Error(json.error || 'Format respons Apps Script tidak sesuai.');
  }

  const tabs = json.sheets.map((s) =>
    buildTabAudit(
      s.sheetId,
      s.title,
      Boolean(s.hidden),
      initialGid,
      s.rawValues || [],
      s.formattedValues || (s.rawValues || []).map((r) => r.map((c) => (c == null ? '' : String(c))))
    )
  );

  const autoMappings: SpreadsheetMappingConfig = {};
  for (const t of tabs) autoMappings[t.title] = buildAutoMappingForTab(t);

  return {
    spreadsheetId,
    spreadsheetTitle: json.spreadsheetTitle || 'Spreadsheet via Apps Script',
    initialGid,
    sourceMode: 'apps_script',
    fetchedAt: new Date().toISOString(),
    tabs,
    warnings: generateAuditWarnings(tabs, autoMappings),
  };
}

/**
 * 3. Parse Excel (.xlsx/.xls) or CSV file via SheetJS (Read-Only Local Import)
 */
export async function parseExcelOrCsvAudit(
  file: File,
  initialGid: number
): Promise<SpreadsheetAuditReport> {
  const buffer = await file.arrayBuffer();
  const wb = XLSX.read(buffer, { type: 'array', cellDates: true });

  const tabs: SpreadsheetTabAudit[] = wb.SheetNames.map((name, idx) => {
    const ws = wb.Sheets[name];
    const rawVals = XLSX.utils.sheet_to_json<(string | number | boolean | null)[]>(ws, {
      header: 1,
      raw: true,
      defval: null,
    });
    const fmtVals = XLSX.utils.sheet_to_json<string[]>(ws, {
      header: 1,
      raw: false,
      defval: '',
    });
    return buildTabAudit(idx + 1, name, false, initialGid, rawVals, fmtVals);
  });

  const autoMappings: SpreadsheetMappingConfig = {};
  for (const t of tabs) autoMappings[t.title] = buildAutoMappingForTab(t);

  return {
    spreadsheetId: `FILE_${file.name}`,
    spreadsheetTitle: file.name,
    initialGid,
    sourceMode: 'excel_import',
    fetchedAt: new Date().toISOString(),
    tabs,
    warnings: generateAuditWarnings(tabs, autoMappings),
  };
}

/**
 * 4. Demo Simulation Dataset (Clearly labeled as simulation data — NOT real spreadsheet data)
 */
export function buildDemoSimulationAudit(initialGid: number): SpreadsheetAuditReport {
  const rekapRows: (string | number | boolean | null)[][] = [
    ['UNIVERSITAS DIAN NUSWANTORO — DATA SIMULASI REKAP HONOR UJIAN'],
    ['Periode: UTS / OSCE / UAS · Tahun Akademik 2025/2026 (DATA CONTOH SIMULASI)'],
    [],
    [
      'NPP',
      'Nama Dosen',
      'Fakultas',
      'Periode Ujian',
      'Tahun Akademik',
      'Nama Bank',
      'Nomor Rekening',
      'Honor Panitia',
      'Honor OSCE',
      'Honor SOCA',
      'Honor Pembuatan Soal',
      'Honor Koreksi',
      'Honor Koordinator Pengawas',
      'Honor Pengawas Ujian',
      'Honor Penguji',
      'Honor Probandus',
      'Honor Pendamping',
      'Total Honor Kotor',
      'Potongan Pajak',
      'Honor Bersih',
    ],
    [
      '0686.11.2010.382',
      'Dr. Budi Santoso, M.Kom.',
      'Fakultas Ilmu Komputer',
      'UTS',
      '2025/2026',
      'Bank Jateng',
      '2011098412',
      350000,
      0,
      0,
      450000,
      360000,
      400000,
      600000,
      0,
      0,
      0,
      2160000,
      108000,
      2052000,
    ],
    [
      '0686.11.2014.519',
      'dr. Ratna Dewi Puspitasari, M.Med.Ed.',
      'Fakultas Kedokteran',
      'OSCE',
      '2025/2026',
      'Mandiri',
      '1360012948571',
      500000,
      1200000,
      650000,
      300000,
      0,
      250000,
      0,
      900000,
      150000,
      200000,
      4150000,
      207500,
      3942500,
    ],
    [
      '0686.11.2018.704',
      'Ir. Hendra Wijaya, M.T.',
      'Fakultas Ilmu Komputer',
      'UTS',
      '2025/2026',
      'BNI',
      '', // Deliberately empty to demonstrate Rekening Kosong detection + local override
      0,
      0,
      0,
      300000,
      240000,
      0,
      450000,
      0,
      0,
      150000,
      1140000,
      57000,
      1083000,
    ],
    [
      '0686.11.2016.612',
      'dr. Ahmad Fauzan, Sp.PD.',
      'Fakultas Kedokteran',
      'SOCA',
      '2025/2026',
      'BRI',
      '008301045912531',
      250000,
      750000,
      800000,
      0,
      0,
      0,
      0,
      600000,
      0,
      0,
      2450000, // Deliberately off by 50,000 vs sum (2,400,000) to demonstrate reconciliation warning!
      122500,
      2327500,
    ],
    [
      '0686.11.2020.845',
      'Siti Aminah, S.Kom., M.Cs.',
      'Fakultas Ilmu Komputer',
      'UAS',
      '2025/2026',
      'BCA',
      '0095412890',
      0,
      0,
      0,
      450000,
      540000,
      250000,
      750000,
      0,
      0,
      0,
      1990000,
      99500,
      1890500,
    ],
  ];

  const penugasanRows: (string | number | boolean | null)[][] = [
    [
      'NPP',
      'Nama Dosen',
      'Periode Ujian',
      'Tahun Akademik',
      'Jenis Penugasan',
      'Mata Kuliah',
      'Tanggal',
      'Jam',
      'Jumlah Jaga',
    ],
    ['0686.11.2010.382', 'Dr. Budi Santoso, M.Kom.', 'UTS', '2025/2026', 'UTS Koordinator Pengawas', 'Algoritma & Pemrograman', '2026-04-13', '08:00 - 10:00', 1],
    ['0686.11.2010.382', 'Dr. Budi Santoso, M.Kom.', 'UTS', '2025/2026', 'Pengawas Ujian', 'Struktur Data', '2026-04-14', '10:30 - 12:30', 1],
    ['0686.11.2010.382', 'Dr. Budi Santoso, M.Kom.', 'UTS', '2025/2026', 'Pengawas Ujian', 'Basis Data Lanjut', '2026-04-15', '13:00 - 15:00', 1],
    ['0686.11.2010.382', 'Dr. Budi Santoso, M.Kom.', 'UTS', '2025/2026', 'Pembuatan Soal', 'Algoritma & Pemrograman (3 Kelas)', '2026-04-08', '09:00', 3],
    ['0686.11.2010.382', 'Dr. Budi Santoso, M.Kom.', 'UTS', '2025/2026', 'Koreksi', 'Algoritma & Pemrograman', '2026-04-20', '14:00', 3],
    // Multi-page test schedule for dr. Ratna Dewi (18 assignments!)
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Koordinator/Pengawas', 'Blok Sistem Kardiovaskuler Sesi 1', '2026-05-04', '07:30 - 09:30', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 1 — Anamnesis Kardiologi', '2026-05-04', '10:00 - 12:00', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 2 — Pemeriksaan Fisik Toraks', '2026-05-04', '13:00 - 15:00', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 3 — Interpretasi EKG', '2026-05-05', '07:30 - 09:30', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'SOCA', 'Blok Respirasi — Kelompok A', '2026-05-06', '08:00 - 10:00', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'SOCA', 'Blok Respirasi — Kelompok B', '2026-05-06', '10:30 - 12:30', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Probandus', 'Koordinasi Pasien Simulasi OSCE', '2026-05-07', '08:00 - 11:00', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Pendamping', 'Pendampingan Ujian Klinik Batch 1', '2026-05-08', '08:00 - 12:00', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'Pembuatan Soal', 'Skenario Kasus OSCE Kardiovaskuler', '2026-04-28', '10:00', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 4 — Resusitasi Jantung Paru', '2026-05-09', '08:00 - 10:00', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 5 — Edukasi Terapi Hipertensi', '2026-05-09', '10:30 - 12:30', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 6 — Pemeriksaan Saraf Kranial', '2026-05-11', '08:00 - 10:00', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 7 — Penatalaksanaan Syok', '2026-05-11', '10:30 - 12:30', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 8 — Keterampilan Bedah Minor', '2026-05-12', '08:00 - 10:00', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 9 — Komunikasi Berita Buruk', '2026-05-12', '10:30 - 12:30', 1],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'OSCE', '2025/2026', 'OSCE Penguji', 'Station 10 — Evaluasi Radiologi Dasar', '2026-05-13', '08:00 - 10:00', 1],
    // Other lecturers + unmatched NPP sample to demonstrate anomaly detector
    ['0686.11.2018.704', 'Ir. Hendra Wijaya, M.T.', 'UTS', '2025/2026', 'UTS Pendamping', 'Jaringan Komputer', '2026-04-14', '08:00 - 10:00', 1],
    ['0686.11.2018.704', 'Ir. Hendra Wijaya, M.T.', 'UTS', '2025/2026', 'Pengawas Ujian', 'Sistem Operasi', '2026-04-15', '10:30 - 12:30', 1],
    ['0686.11.2016.612', 'dr. Ahmad Fauzan, Sp.PD.', 'SOCA', '2025/2026', 'SOCA', 'Blok Endokrin & Metabolisme', '2026-05-06', '08:00 - 11:00', 2],
    ['0686.11.2020.845', 'Siti Aminah, S.Kom., M.Cs.', 'UAS', '2025/2026', 'UAS Koordinator/Pendamping', 'Pemrograman Web Lanjut', '2026-06-15', '08:00 - 10:00', 1],
    ['0686.11.2020.845', 'Siti Aminah, S.Kom., M.Cs.', 'UAS', '2025/2026', 'Koreksi', 'Pemrograman Web Lanjut', '2026-06-19', '13:00', 3],
    // Sample unmatched NPP row so admin can see anomaly detector working
    ['0686.99.0000.000', 'Dosen Tamu Luar (Belum Terdaftar di Rekap)', 'UTS', '2025/2026', 'Pengawas Ujian', 'Etika Profesi', '2026-04-16', '08:00 - 10:00', 1],
  ];

  const masterDosenRows: (string | number | boolean | null)[][] = [
    ['NPP', 'Nama Dosen', 'Fakultas', 'Nama Bank', 'Nomor Rekening'],
    ['0686.11.2010.382', 'Dr. Budi Santoso, M.Kom.', 'Fakultas Ilmu Komputer', 'Bank Jateng', '2011098412'],
    ['0686.11.2014.519', 'dr. Ratna Dewi Puspitasari, M.Med.Ed.', 'Fakultas Kedokteran', 'Mandiri', '1360012948571'],
    ['0686.11.2018.704', 'Ir. Hendra Wijaya, M.T.', 'Fakultas Ilmu Komputer', 'BNI', ''],
    ['0686.11.2016.612', 'dr. Ahmad Fauzan, Sp.PD.', 'Fakultas Kedokteran', 'BRI', '008301045912531'],
    ['0686.11.2020.845', 'Siti Aminah, S.Kom., M.Cs.', 'Fakultas Ilmu Komputer', 'BCA', '0095412890'],
  ];

  const toFmt = (rows: (string | number | boolean | null)[][]) =>
    rows.map((r) => r.map((c) => (c == null ? '' : String(c))));

  const tab1 = buildTabAudit(initialGid, 'Rekap_Honor_Simulasi', false, initialGid, rekapRows, toFmt(rekapRows));
  const tab2 = buildTabAudit(20202020, 'Jadwal_Penugasan_Simulasi', false, initialGid, penugasanRows, toFmt(penugasanRows));
  const tab3 = buildTabAudit(30303030, 'Master_Dosen_Simulasi', true, initialGid, masterDosenRows, toFmt(masterDosenRows));

  const tabs = [tab1, tab2, tab3];
  const mappings: SpreadsheetMappingConfig = {};
  for (const t of tabs) mappings[t.title] = buildAutoMappingForTab(t);

  return {
    spreadsheetId: 'DEMO_SIMULASI_UDINUS',
    spreadsheetTitle: '[SIMULASI] Data Contoh Honorarium Dosen UDINUS',
    initialGid,
    sourceMode: 'demo_simulation',
    fetchedAt: new Date().toISOString(),
    tabs,
    warnings: generateAuditWarnings(tabs, mappings),
  };
}
