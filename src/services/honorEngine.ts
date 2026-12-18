import {
  AppSettings,
  AssignmentItem,
  DataAnomaly,
  HonorComponentItem,
  LecturerHonorRecord,
  LecturerLocalOverride,
  RekapJagaCategory,
  SlipHistoryRecord,
  SpreadsheetAuditReport,
  SpreadsheetMappingConfig,
  SpreadsheetTabAudit,
} from '../types';
import { normalizeNpp, parseIndonesianNumber } from '../utils/terbilang';

const COMPONENT_DEFS: { key: string; label: string }[] = [
  { key: 'comp_panitia', label: 'Panitia' },
  { key: 'comp_osce', label: 'Ujian Praktik / OSCE' },
  { key: 'comp_soca', label: 'SOCA' },
  { key: 'comp_soal', label: 'Pembuatan Soal' },
  { key: 'comp_koreksi', label: 'Koreksi' },
  { key: 'comp_koordinator_pengawas', label: 'Koordinator Pengawas' },
  { key: 'comp_pengawas', label: 'Pengawas Ujian' },
  { key: 'comp_penguji', label: 'Penguji' },
  { key: 'comp_probandus', label: 'Probandus' },
  { key: 'comp_pendamping', label: 'Pendamping' },
  { key: 'comp_lainnya', label: 'Komponen Lainnya' },
];

const REKAP_JAGA_BUCKETS: { key: string; label: string; match: RegExp }[] = [
  { key: 'uts_koor', label: 'UTS Koordinator Pengawas', match: /(uts.*koor|koordinator|koor\.?\s*pengawas)/i },
  { key: 'uts_pendamping', label: 'UTS Pendamping', match: /uts.*pendamping/i },
  { key: 'osce_koor', label: 'OSCE Koordinator/Pengawas', match: /osce.*(koor|pengawas)/i },
  { key: 'osce_penguji', label: 'OSCE Penguji', match: /(osce.*penguji|^penguji$)/i },
  { key: 'osce_probandus', label: 'OSCE Probandus', match: /probandus/i },
  { key: 'osce_umum', label: 'Ujian Praktik / OSCE', match: /\bosce\b/i },
  { key: 'uas_koor', label: 'UAS Koordinator/Pendamping', match: /uas.*(koor|pendamping)/i },
  { key: 'soca', label: 'SOCA', match: /soca/i },
  { key: 'soal', label: 'Pembuatan Soal', match: /soal|naskah/i },
  { key: 'koreksi', label: 'Koreksi', match: /koreksi/i },
  { key: 'panitia', label: 'Panitia Ujian', match: /panitia/i },
  { key: 'pengawas_umum', label: 'Pengawas Ujian', match: /pengawas/i },
  { key: 'pendamping_umum', label: 'Pendamping', match: /pendamping/i },
];

function getCellValue(
  tab: SpreadsheetTabAudit,
  rowIndex: number,
  headerName: string | undefined,
  preferFormatted = false
): string | number | boolean | null {
  if (!headerName) return null;
  const colIdx = tab.headers.indexOf(headerName);
  if (colIdx < 0) return null;
  if (preferFormatted) {
    return tab.formattedValues[rowIndex]?.[colIdx] ?? tab.rawValues[rowIndex]?.[colIdx] ?? null;
  }
  return tab.rawValues[rowIndex]?.[colIdx] ?? null;
}

function getStr(
  tab: SpreadsheetTabAudit,
  rowIndex: number,
  headerName: string | undefined
): string {
  const val = getCellValue(tab, rowIndex, headerName, true);
  return val === null || val === undefined ? '' : String(val).trim();
}

function getNum(
  tab: SpreadsheetTabAudit,
  rowIndex: number,
  headerName: string | undefined
): number | null {
  const raw = getCellValue(tab, rowIndex, headerName, false);
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  const fmt = getCellValue(tab, rowIndex, headerName, true);
  return parseIndonesianNumber(fmt ?? raw);
}

function stripTitles(name: string): string {
  return name
    .toLowerCase()
    .replace(/\b(prof|dr|drg|ir|ns|apt|hj|h)\.?/gi, ' ')
    .replace(/,\s*[a-z0-9.,\s-]+$/i, '')
    .replace(/[^a-z\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function inferDefaultAssignmentType(tabTitle: string): string {
  const t = tabTitle.toLowerCase();
  if (t.includes('osce')) return 'OSCE';
  if (t.includes('pengawas')) return 'Pengawas Ujian';
  if (t.includes('soal')) return 'Pembuatan Soal';
  if (t.includes('koreksi')) return 'Koreksi';
  if (t.includes('panitia')) return 'Panitia Ujian';
  if (t.includes('soca')) return 'SOCA';
  return 'Penugasan Ujian';
}

function findColumnByPattern(tab: SpreadsheetTabAudit, patterns: RegExp[]): string | undefined {
  for (const p of patterns) {
    const hit = tab.headers.find((h) => p.test(h));
    if (hit) return hit;
  }
  return undefined;
}

export interface EngineResult {
  lecturers: LecturerHonorRecord[];
  assignments: AssignmentItem[];
  anomalies: DataAnomaly[];
  availablePeriods: string[];
  availableAcademicYears: string[];
  availableFaculties: string[];
}

export function processSpreadsheetData(
  audit: SpreadsheetAuditReport,
  mappings: SpreadsheetMappingConfig,
  overrides: Record<string, LecturerLocalOverride>,
  settings: AppSettings,
  history: SlipHistoryRecord[],
  acknowledgedNpps: Set<string>
): EngineResult {
  const anomalies: DataAnomaly[] = [];
  const masterMap = new Map<
    string,
    { npp: string; nama: string; bank: string; rekening: string; fakultas: string; seenCount: number }
  >();
  const nameToNpps = new Map<string, Set<string>>();
  const exactNameLookup = new Map<string, string>();
  const strippedNameLookup = new Map<string, string>();

  // 1. Collect Master Lecturer Identity from rekap_honor and master_dosen tabs
  for (const tab of audit.tabs) {
    const map = mappings[tab.title];
    if (!map) continue;
    if (map.role !== 'master_dosen' && map.role !== 'rekap_honor') continue;

    const startRow = map.dataStartRowIndex ?? tab.dataStartRowIndex ?? map.headerRowIndex + 1;
    const nppHeader = map.fields.npp || findColumnByPattern(tab, [/^npp$/i, /\bnpp\b/i]);
    const namaHeader = map.fields.nama || findColumnByPattern(tab, [/^nama$/i, /nama.?dosen/i]);
    const bankHeader = map.fields.bank || findColumnByPattern(tab, [/nama.?bank/i, /\bbank\b/i]);
    const rekHeader = map.fields.rekening || findColumnByPattern(tab, [/rekening/i, /norek/i, /no\.?\s*rek/i]);

    for (let r = startRow; r < tab.rawValues.length; r++) {
      const rawNpp = getStr(tab, r, nppHeader);
      const npp = normalizeNpp(rawNpp);
      const nama = getStr(tab, r, namaHeader);
      const bank = getStr(tab, r, bankHeader);
      const rekening = getStr(tab, r, rekHeader);
      const fakultas = getStr(tab, r, map.fields.fakultas);

      if (!npp && !nama) continue;
      if (nama.toLowerCase() === 'total' || nama.toLowerCase().startsWith('jumlah ')) continue;

      if (!npp && nama) {
        anomalies.push({
          id: `npp-empty-${tab.title}-${r}`,
          type: 'npp_kosong',
          severity: 'error',
          sheetName: tab.title,
          rowIndex: r + 1,
          npp: '-',
          nama,
          message: `Baris ${r + 1} pada tab "${tab.title}" memiliki nama "${nama}" tetapi NPP kosong.`,
        });
        continue;
      }

      const normName = nama.toLowerCase().replace(/\s+/g, ' ').trim();
      if (normName) {
        if (!nameToNpps.has(normName)) nameToNpps.set(normName, new Set());
        nameToNpps.get(normName)!.add(npp);
        if (!exactNameLookup.has(normName)) exactNameLookup.set(normName, npp);
        const stripped = stripTitles(nama);
        if (stripped && !strippedNameLookup.has(stripped)) {
          strippedNameLookup.set(stripped, npp);
        }
      }

      const existing = masterMap.get(npp);
      if (!existing) {
        masterMap.set(npp, {
          npp,
          nama: nama || npp,
          bank,
          rekening,
          fakultas,
          seenCount: 1,
        });
      } else {
        existing.seenCount += 1;
        if (!existing.nama && nama) existing.nama = nama;
        if (!existing.bank && bank) existing.bank = bank;
        if (!existing.rekening && rekening) existing.rekening = rekening;
        if (!existing.fakultas && fakultas) existing.fakultas = fakultas;
      }
    }
  }

  for (const [normName, nppSet] of nameToNpps.entries()) {
    if (nppSet.size > 1) {
      anomalies.push({
        id: `dup-name-${normName}`,
        type: 'nama_duplikat',
        severity: 'warning',
        sheetName: 'Lintas Sheet',
        rowIndex: null,
        npp: Array.from(nppSet).join(', '),
        nama: normName,
        message: `Nama dosen "${normName}" tercatat pada lebih dari satu NPP (${Array.from(nppSet).join(', ')}).`,
      });
    }
  }

  const resolveLecturerNpp = (rawNpp: string, rawName: string): string => {
    const npp = normalizeNpp(rawNpp);
    if (npp && masterMap.has(npp)) return npp;
    if (npp) return npp;
    const norm = rawName.toLowerCase().replace(/\s+/g, ' ').trim();
    if (norm && exactNameLookup.has(norm)) return exactNameLookup.get(norm)!;
    const stripped = stripTitles(rawName);
    if (stripped && strippedNameLookup.has(stripped)) return strippedNameLookup.get(stripped)!;
    return '';
  };

  // 2. Collect & Deduplicate Assignments from ALL 'penugasan' tabs (including 20261_UTS_OSCE, 20261_UTS-PENGAWAS, etc.)
  const assignments: AssignmentItem[] = [];
  const seenAssignmentKeys = new Set<string>();

  const pushAssignment = (
    tab: SpreadsheetTabAudit,
    rowIdx: number,
    rawNpp: string,
    rawNama: string,
    jenisPenugasan: string,
    mataKuliah: string,
    tanggal: string,
    jam: string,
    periode: string,
    tahunAkademik: string,
    fakultas: string,
    qty: number,
    tarif: number | null,
    nominal: number | null,
    subTag = ''
  ) => {
    const resolvedNpp = resolveLecturerNpp(rawNpp, rawNama);
    if (!resolvedNpp) {
      anomalies.push({
        id: `assign-nonpp-${tab.title}-${rowIdx}-${subTag}`,
        type: 'penugasan_tanpa_npp',
        severity: 'warning',
        sheetName: tab.title,
        rowIndex: rowIdx + 1,
        npp: '-',
        nama: rawNama || '-',
        message: `Penugasan "${jenisPenugasan || mataKuliah}" di tab "${tab.title}" baris ${rowIdx + 1} (${rawNama || 'tanpa nama'}) belum memiliki kecocokan NPP.`,
      });
      return;
    }

    const dedupKey = [
      resolvedNpp,
      jenisPenugasan.toLowerCase(),
      mataKuliah.toLowerCase(),
      tanggal.toLowerCase(),
      jam.toLowerCase(),
      periode.toLowerCase(),
      tab.title.toLowerCase(),
    ].join('|');

    const isDuplicate = seenAssignmentKeys.has(dedupKey);
    if (!isDuplicate) {
      seenAssignmentKeys.add(dedupKey);
    }

    const matchedLecturer = masterMap.has(resolvedNpp);
    if (!matchedLecturer) {
      anomalies.push({
        id: `assign-unmatched-${tab.title}-${rowIdx}-${subTag}`,
        type: 'dosen_tidak_ditemukan',
        severity: 'warning',
        sheetName: tab.title,
        rowIndex: rowIdx + 1,
        npp: resolvedNpp,
        nama: rawNama || '-',
        message: `Penugasan NPP ${resolvedNpp} (${rawNama || 'Tanpa Nama'}) pada "${tab.title}" belum terdaftar di tab Rekap/Master Dosen.`,
      });
    }

    assignments.push({
      id: `${tab.title}-${rowIdx}-${subTag || '0'}`,
      npp: resolvedNpp,
      namaDosen: rawNama || masterMap.get(resolvedNpp)?.nama || resolvedNpp,
      jenisPenugasan: jenisPenugasan || inferDefaultAssignmentType(tab.title),
      mataKuliah: mataKuliah || '-',
      tanggal: tanggal || '-',
      jam: jam || '-',
      periode: periode === 'SEMUA' ? 'UTS' : periode,
      tahunAkademik,
      fakultas,
      jumlahPenugasan: qty > 0 ? qty : 1,
      tarif,
      nominal,
      sourceSheet: tab.title,
      sourceRow: rowIdx + 1,
      matchedLecturer,
      isDuplicate,
    });
  };

  for (const tab of audit.tabs) {
    const map = mappings[tab.title];
    if (!map || map.role !== 'penugasan') continue;

    const startRow = map.dataStartRowIndex ?? tab.dataStartRowIndex ?? map.headerRowIndex + 1;
    const defaultJenis = inferDefaultAssignmentType(tab.title);
    const defaultPeriode = tab.detectedPeriod || (settings.activePeriod !== 'SEMUA' ? settings.activePeriod : 'UTS');
    const defaultTahun = tab.detectedAcademicYear || settings.academicYear;

    // Detect any wide multi-role columns (e.g. Koordinator, Pengawas 1, Pengawas 2, Penguji, Pendamping, Probandus)
    const wideRoleColumns = tab.headers.filter(
      (h) =>
        /(koordinator|koor|pengawas|penguji|pendamping|probandus|dosen|pembuat|korektor)/i.test(h) &&
        !/(honor|tarif|nominal|jumlah|jml|kelas|total|rp)/i.test(h) &&
        h !== map.fields.jenisPenugasan
    );

    const mkHeader =
      map.fields.mataKuliah ||
      findColumnByPattern(tab, [/mata.?kuliah/i, /\bmatkul\b/i, /\bblok\b/i, /\bmodul\b/i, /\bstasi\b/i, /materi/i, /kegiatan/i, /ruang/i]);
    const tglHeader =
      map.fields.tanggal ||
      findColumnByPattern(tab, [/tanggal/i, /\btgl\b/i, /hari/i, /date/i]);
    const jamHeader =
      map.fields.jam ||
      findColumnByPattern(tab, [/^jam$/i, /waktu/i, /pukul/i, /sesi/i]);

    for (let r = startRow; r < tab.rawValues.length; r++) {
      const rawNpp = getStr(tab, r, map.fields.npp);
      const rawNama = getStr(tab, r, map.fields.nama);
      const jenisPenugasan = getStr(tab, r, map.fields.jenisPenugasan) || defaultJenis;
      const mataKuliah = getStr(tab, r, mkHeader);
      const tanggal = getStr(tab, r, tglHeader);
      const jam = getStr(tab, r, jamHeader);
      const periode = getStr(tab, r, map.fields.periode) || defaultPeriode;
      const tahunAkademik = getStr(tab, r, map.fields.tahunAkademik) || defaultTahun;
      const fakultas = getStr(tab, r, map.fields.fakultas) || settings.facultyName;
      const qty =
        getNum(tab, r, map.fields.jumlahJaga) ??
        getNum(tab, r, map.fields.jumlahKelas) ??
        1;
      const tarif = getNum(tab, r, map.fields.tarif);
      const nominal = getNum(tab, r, map.fields.nominalHonor);

      if (!rawNpp && !rawNama && !mataKuliah && !tanggal && wideRoleColumns.length === 0) {
        continue;
      }

      if (rawNpp || rawNama) {
        pushAssignment(
          tab,
          r,
          rawNpp,
          rawNama,
          jenisPenugasan,
          mataKuliah || tab.title,
          tanggal,
          jam,
          periode,
          tahunAkademik,
          fakultas,
          qty,
          tarif,
          nominal
        );
      } else if (wideRoleColumns.length > 0 && (mataKuliah || tanggal || jam)) {
        // Wide matrix exam schedule row (e.g., Tanggal | Jam | Mata Kuliah | Koordinator | Pengawas 1 | Pengawas 2)
        wideRoleColumns.forEach((roleCol, cIdx) => {
          const cellPerson = getStr(tab, r, roleCol);
          if (!cellPerson || cellPerson === '-') return;
          // Could contain multiple names separated by / or newline
          const personParts = cellPerson.split(/[\n/;]+/).map((s) => s.trim()).filter(Boolean);
          personParts.forEach((p, pIdx) => {
            const looksLikeNpp = /^\d{3,4}\.\d{2}/.test(p);
            pushAssignment(
              tab,
              r,
              looksLikeNpp ? p : '',
              looksLikeNpp ? '' : p,
              roleCol.replace(/\s*\d+$/, '').trim(),
              mataKuliah || tab.title,
              tanggal,
              jam,
              periode,
              tahunAkademik,
              fakultas,
              1,
              tarif,
              nominal,
              `${cIdx}-${pIdx}`
            );
          });
        });
      }
    }
  }

  // 3. Aggregate Honor Records per NPP (+ Periode) from 'rekap_honor' tabs
  const recordMap = new Map<string, LecturerHonorRecord>();

  const buildEmptyBuckets = (): Record<string, RekapJagaCategory> => {
    const obj: Record<string, RekapJagaCategory> = {};
    for (const b of REKAP_JAGA_BUCKETS) {
      obj[b.key] = { key: b.key, label: b.label, jumlah: 0, nominal: 0 };
    }
    obj['lainnya'] = { key: 'lainnya', label: 'Komponen Lainnya', jumlah: 0, nominal: 0 };
    return obj;
  };

  for (const tab of audit.tabs) {
    const map = mappings[tab.title];
    if (!map || map.role !== 'rekap_honor') continue;

    const startRow = map.dataStartRowIndex ?? tab.dataStartRowIndex ?? map.headerRowIndex + 1;
    const defaultPeriode = tab.detectedPeriod || 'UTS';
    const defaultTahun = tab.detectedAcademicYear || settings.academicYear;

    // Detect count sub-columns if present (e.g. "Soal · Kelas", "Koreksi · Mhs", "Koor Pengawas · Kelas", "Pengawas · Kelas")
    const soalKelasCol = tab.headers.find((h) => /soal.*kelas/i.test(h));
    const koreksiMhsCol = tab.headers.find((h) => /koreksi.*(mhs|kelas)/i.test(h));
    const koorKelasCol = tab.headers.find((h) => /koor.*kelas/i.test(h));
    const pengawasKelasCol = tab.headers.find(
      (h) => /pengawas.*kelas/i.test(h) && !/koor/i.test(h)
    );

    for (let r = startRow; r < tab.rawValues.length; r++) {
      const npp = normalizeNpp(getStr(tab, r, map.fields.npp));
      const namaRaw = getStr(tab, r, map.fields.nama);
      if (!npp) continue;

      const master = masterMap.get(npp);
      const override = overrides[npp];
      const periode = getStr(tab, r, map.fields.periode) || defaultPeriode;
      const tahunAkademik = getStr(tab, r, map.fields.tahunAkademik) || defaultTahun;
      const fakultas =
        getStr(tab, r, map.fields.fakultas) || master?.fakultas || settings.facultyName;

      const bank = override?.namaBank ?? (getStr(tab, r, map.fields.bank) || master?.bank || '');
      const rekening =
        override?.nomorRekening ?? (getStr(tab, r, map.fields.rekening) || master?.rekening || '');

      const compItems: HonorComponentItem[] = [];
      let sumComponents = 0;

      for (const comp of COMPONENT_DEFS) {
        const colName = map.fields[comp.key as keyof typeof map.fields];
        const settingComp = settings.enabledComponents.find((c) => c.key === comp.key);
        const label = settingComp?.label || comp.label;
        if (settingComp && !settingComp.enabled) continue;

        const val = colName ? getNum(tab, r, colName) : null;
        if (val !== null && val !== undefined) {
          let qty = val > 0 ? 1 : 0;
          if (comp.key === 'comp_soal' && soalKelasCol) {
            qty = getNum(tab, r, soalKelasCol) ?? qty;
          } else if (comp.key === 'comp_koreksi' && koreksiMhsCol) {
            qty = getNum(tab, r, koreksiMhsCol) ?? qty;
          } else if (comp.key === 'comp_koordinator_pengawas' && koorKelasCol) {
            qty = getNum(tab, r, koorKelasCol) ?? qty;
          } else if (comp.key === 'comp_pengawas' && pengawasKelasCol) {
            qty = getNum(tab, r, pengawasKelasCol) ?? qty;
          }

          compItems.push({
            key: comp.key,
            label,
            jumlah: qty,
            tarif: qty > 0 && val > 0 ? Math.round(val / qty) : val > 0 ? val : null,
            total: val,
            source: 'spreadsheet_column',
          });
          sumComponents += val;
        }
      }

      const ssHonorKotor = getNum(tab, r, map.fields.nominalHonor);
      const ssPajak = getNum(tab, r, map.fields.pajak);
      const ssHonorBersih = getNum(tab, r, map.fields.honorBersih);

      if (compItems.length === 0 && ssHonorKotor !== null) {
        compItems.push({
          key: 'nominal_utama',
          label: 'Honorarium Penugasan Ujian',
          jumlah: 1,
          tarif: ssHonorKotor,
          total: ssHonorKotor,
          source: 'spreadsheet_column',
        });
        sumComponents = ssHonorKotor;
      }

      const key = `${npp}__${periode}`;
      if (!recordMap.has(key)) {
        const calcKotor = sumComponents;
        const effectiveKotor = ssHonorKotor ?? calcKotor;
        const calcPajak = Math.round(effectiveKotor * (settings.taxRatePercent / 100));
        const effectivePajak =
          settings.useSpreadsheetTaxIfAvailable && ssPajak !== null ? ssPajak : calcPajak;
        const calcBersih = effectiveKotor - effectivePajak;
        const effectiveBersih = ssHonorBersih ?? calcBersih;

        const selisihKotor = ssHonorKotor !== null ? ssHonorKotor - calcKotor : 0;
        const selisihBersih = ssHonorBersih !== null ? ssHonorBersih - (effectiveKotor - effectivePajak) : 0;

        recordMap.set(key, {
          npp,
          namaDosen: namaRaw || master?.nama || npp,
          namaBank: bank,
          nomorRekening: rekening,
          hasLocalOverride: Boolean(override),
          fakultas,
          periode,
          tahunAkademik,
          totalPenugasan: 0,
          components: compItems,
          rekapJaga: [],
          assignments: [],
          spreadsheetHonorKotor: ssHonorKotor,
          spreadsheetPajak: ssPajak,
          spreadsheetHonorBersih: ssHonorBersih,
          calculatedHonorKotor: calcKotor,
          calculatedPajak: calcPajak,
          calculatedHonorBersih: effectiveKotor - calcPajak,
          effectiveHonorKotor: effectiveKotor,
          effectivePajak: effectivePajak,
          effectiveHonorBersih: effectiveBersih,
          selisihKotor,
          selisihBersih,
          reconciliationStatus: 'tervalidasi',
          reconciliationAcknowledged: acknowledgedNpps.has(npp),
          warnings: [],
          isGenerated: false,
        });
      }
    }
  }

  // Attach assignments to matching lecturers
  for (const a of assignments) {
    if (a.isDuplicate) continue;
    const key = `${a.npp}__${a.periode}`;
    if (recordMap.has(key)) {
      recordMap.get(key)!.assignments.push(a);
    } else {
      const matchingKey = Array.from(recordMap.keys()).find((k) => k.startsWith(`${a.npp}__`));
      if (matchingKey) {
        recordMap.get(matchingKey)!.assignments.push(a);
      }
    }
  }

  // Build Rekap Jaga & Reconciliation checks
  const lecturers: LecturerHonorRecord[] = [];
  for (const rec of recordMap.values()) {
    rec.assignments.sort((x, y) => {
      const cmp = x.tanggal.localeCompare(y.tanggal);
      return cmp !== 0 ? cmp : x.jam.localeCompare(y.jam);
    });

    const buckets = buildEmptyBuckets();
    let totalJaga = 0;

    for (const a of rec.assignments) {
      totalJaga += a.jumlahPenugasan;
      const bucket = REKAP_JAGA_BUCKETS.find((b) => b.match.test(a.jenisPenugasan));
      const bKey = bucket ? bucket.key : 'lainnya';
      buckets[bKey].jumlah += a.jumlahPenugasan;
      buckets[bKey].nominal += a.nominal ?? 0;
    }

    // If no detailed assignment rows populated a bucket, derive counts from non-zero Rincian components so Tabel B matches Rincian
    if (rec.assignments.length === 0) {
      for (const comp of rec.components) {
        if (comp.total <= 0) continue;
        if (comp.key === 'comp_koordinator_pengawas') {
          buckets['uts_koor'].jumlah += comp.jumlah || 1;
          buckets['uts_koor'].nominal += comp.total;
          totalJaga += comp.jumlah || 1;
        } else if (comp.key === 'comp_pengawas') {
          buckets['pengawas_umum'].jumlah += comp.jumlah || 1;
          buckets['pengawas_umum'].nominal += comp.total;
          totalJaga += comp.jumlah || 1;
        } else if (comp.key === 'comp_osce') {
          buckets['osce_umum'].jumlah += comp.jumlah || 1;
          buckets['osce_umum'].nominal += comp.total;
          totalJaga += comp.jumlah || 1;
        } else if (comp.key === 'comp_soal') {
          buckets['soal'].jumlah += comp.jumlah || 1;
          buckets['soal'].nominal += comp.total;
          totalJaga += comp.jumlah || 1;
        } else if (comp.key === 'comp_koreksi') {
          buckets['koreksi'].jumlah += comp.jumlah || 1;
          buckets['koreksi'].nominal += comp.total;
          totalJaga += comp.jumlah || 1;
        } else if (comp.key === 'comp_panitia') {
          buckets['panitia'].jumlah += comp.jumlah || 1;
          buckets['panitia'].nominal += comp.total;
          totalJaga += comp.jumlah || 1;
        }
      }
    }

    rec.totalPenugasan = totalJaga;
    rec.rekapJaga = Object.values(buckets).filter((b) => b.jumlah > 0);

    if (!rec.nomorRekening) {
      rec.warnings.push('Nomor rekening belum tersedia');
      anomalies.push({
        id: `norek-${rec.npp}`,
        type: 'rekening_kosong',
        severity: 'warning',
        sheetName: 'Rekap / Master',
        rowIndex: null,
        npp: rec.npp,
        nama: rec.namaDosen,
        message: `Nomor rekening untuk ${rec.namaDosen} (${rec.npp}) belum terisi. Dapat dilengkapi di penyimpanan lokal aplikasi.`,
      });
    }

    const hasDiscrepancy =
      Math.abs(rec.selisihKotor) > 5 || Math.abs(rec.selisihBersih) > 5;
    if (hasDiscrepancy) {
      rec.reconciliationStatus = rec.reconciliationAcknowledged ? 'tervalidasi' : 'selisih';
      rec.warnings.push(
        `Selisih rekonsiliasi: Kotor ${rec.selisihKotor >= 0 ? '+' : ''}${rec.selisihKotor}, Bersih ${rec.selisihBersih >= 0 ? '+' : ''}${rec.selisihBersih}`
      );
      anomalies.push({
        id: `rekonsiliasi-${rec.npp}-${rec.periode}`,
        type: 'selisih_rekonsiliasi',
        severity: 'error',
        sheetName: 'Rekap Honor',
        rowIndex: null,
        npp: rec.npp,
        nama: rec.namaDosen,
        message: `Selisih kalkulasi pada ${rec.namaDosen} (${rec.npp}): total di spreadsheet berbeda dengan penjumlahan komponen/pajak.`,
      });
    } else if (rec.effectiveHonorKotor === 0 && rec.assignments.length === 0) {
      rec.reconciliationStatus = 'belum_lengkap';
      rec.warnings.push('Nominal honor dan penugasan masih nol');
    } else {
      rec.reconciliationStatus = 'tervalidasi';
    }

    const histMatch = history.find(
      (h) => h.npp === rec.npp && (h.periode === rec.periode || !rec.periode)
    );
    if (histMatch) {
      rec.isGenerated = true;
      rec.lastGeneratedSlipNo = histMatch.slipNumber;
    }

    lecturers.push(rec);
  }

  lecturers.sort((a, b) => a.namaDosen.localeCompare(b.namaDosen, 'id'));

  const periodSet = new Set<string>();
  const yearSet = new Set<string>();
  const facultySet = new Set<string>();
  for (const l of lecturers) {
    if (l.periode) periodSet.add(l.periode);
    if (l.tahunAkademik) yearSet.add(l.tahunAkademik);
    if (l.fakultas) facultySet.add(l.fakultas);
  }
  for (const a of assignments) {
    if (a.periode) periodSet.add(a.periode);
  }

  return {
    lecturers,
    assignments,
    anomalies,
    availablePeriods: Array.from(periodSet).sort(),
    availableAcademicYears: Array.from(yearSet).sort(),
    availableFaculties: Array.from(facultySet).sort(),
  };
}
