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
  { key: 'uts_koor', label: 'UTS Koordinator Pengawas', match: /uts.*koor|koordinator.*uts/i },
  { key: 'uts_pendamping', label: 'UTS Pendamping', match: /uts.*pendamping|pendamping.*uts/i },
  { key: 'osce_koor', label: 'OSCE Koordinator/Pengawas', match: /osce.*(koor|pengawas)/i },
  { key: 'osce_penguji', label: 'OSCE Penguji', match: /osce.*penguji|^penguji$/i },
  { key: 'osce_probandus', label: 'OSCE Probandus', match: /probandus/i },
  { key: 'uas_koor', label: 'UAS Koordinator/Pendamping', match: /uas.*(koor|pendamping)/i },
  { key: 'soca', label: 'SOCA', match: /soca/i },
  { key: 'soal', label: 'Pembuatan Soal', match: /soal|naskah/i },
  { key: 'koreksi', label: 'Koreksi', match: /koreksi/i },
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

  // 1. Collect Master Lecturer Identity from master_dosen and rekap_honor tabs
  for (const tab of audit.tabs) {
    const map = mappings[tab.title];
    if (!map) continue;
    if (map.role !== 'master_dosen' && map.role !== 'rekap_honor') continue;

    const startRow = map.headerRowIndex + 1;
    for (let r = startRow; r < tab.rawValues.length; r++) {
      const rawNpp = getStr(tab, r, map.fields.npp);
      const npp = normalizeNpp(rawNpp);
      const nama = getStr(tab, r, map.fields.nama);
      const bank = getStr(tab, r, map.fields.bank);
      const rekening = getStr(tab, r, map.fields.rekening);
      const fakultas = getStr(tab, r, map.fields.fakultas);

      if (!npp && !nama) continue;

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

  // Detect duplicate lecturer names across different NPPs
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

  // 2. Collect & Deduplicate Assignments from 'penugasan' tabs
  const assignments: AssignmentItem[] = [];
  const seenAssignmentKeys = new Set<string>();

  for (const tab of audit.tabs) {
    const map = mappings[tab.title];
    if (!map || map.role !== 'penugasan') continue;

    const startRow = map.headerRowIndex + 1;
    for (let r = startRow; r < tab.rawValues.length; r++) {
      const npp = normalizeNpp(getStr(tab, r, map.fields.npp));
      const nama = getStr(tab, r, map.fields.nama);
      const jenisPenugasan = getStr(tab, r, map.fields.jenisPenugasan);
      const mataKuliah = getStr(tab, r, map.fields.mataKuliah);
      const tanggal = getStr(tab, r, map.fields.tanggal);
      const jam = getStr(tab, r, map.fields.jam);
      const periode = getStr(tab, r, map.fields.periode) || settings.activePeriod || 'UMUM';
      const tahunAkademik = getStr(tab, r, map.fields.tahunAkademik) || settings.academicYear;
      const fakultas = getStr(tab, r, map.fields.fakultas) || settings.facultyName;
      const qty =
        getNum(tab, r, map.fields.jumlahJaga) ??
        getNum(tab, r, map.fields.jumlahKelas) ??
        1;
      const tarif = getNum(tab, r, map.fields.tarif);
      const nominal = getNum(tab, r, map.fields.nominalHonor);

      if (!npp && !nama && !jenisPenugasan && !mataKuliah) continue;

      if (!npp) {
        anomalies.push({
          id: `assign-nonpp-${tab.title}-${r}`,
          type: 'penugasan_tanpa_npp',
          severity: 'error',
          sheetName: tab.title,
          rowIndex: r + 1,
          npp: '-',
          nama: nama || '-',
          message: `Penugasan "${jenisPenugasan || mataKuliah}" di tab "${tab.title}" baris ${r + 1} tidak memiliki NPP.`,
        });
        continue;
      }

      const dedupKey = [
        npp,
        jenisPenugasan.toLowerCase(),
        mataKuliah.toLowerCase(),
        tanggal.toLowerCase(),
        jam.toLowerCase(),
        periode.toLowerCase(),
      ].join('|');

      const isDuplicate = seenAssignmentKeys.has(dedupKey);
      if (isDuplicate) {
        anomalies.push({
          id: `assign-dup-${tab.title}-${r}`,
          type: 'penugasan_duplikat',
          severity: 'warning',
          sheetName: tab.title,
          rowIndex: r + 1,
          npp,
          nama: nama || masterMap.get(npp)?.nama || npp,
          message: `Terdeteksi penugasan duplikat untuk NPP ${npp} (${jenisPenugasan} · ${mataKuliah} · ${tanggal} ${jam}). Baris ganda tidak dihitung ulang.`,
        });
      } else {
        seenAssignmentKeys.add(dedupKey);
      }

      const matchedLecturer = masterMap.has(npp);
      if (!matchedLecturer) {
        anomalies.push({
          id: `assign-unmatched-${tab.title}-${r}`,
          type: 'dosen_tidak_ditemukan',
          severity: 'warning',
          sheetName: tab.title,
          rowIndex: r + 1,
          npp,
          nama: nama || '-',
          message: `Penugasan NPP ${npp} (${nama || 'Tanpa Nama'}) pada "${tab.title}" belum terdaftar di tab Rekap/Master Dosen.`,
        });
      }

      assignments.push({
        id: `${tab.title}-${r}`,
        npp,
        namaDosen: nama || masterMap.get(npp)?.nama || npp,
        jenisPenugasan: jenisPenugasan || 'Penugasan Ujian',
        mataKuliah: mataKuliah || '-',
        tanggal: tanggal || '-',
        jam: jam || '-',
        periode: periode === 'SEMUA' ? 'UMUM' : periode,
        tahunAkademik,
        fakultas,
        jumlahPenugasan: qty > 0 ? qty : 1,
        tarif,
        nominal,
        sourceSheet: tab.title,
        sourceRow: r + 1,
        matchedLecturer,
        isDuplicate,
      });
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

    const startRow = map.headerRowIndex + 1;
    for (let r = startRow; r < tab.rawValues.length; r++) {
      const npp = normalizeNpp(getStr(tab, r, map.fields.npp));
      const namaRaw = getStr(tab, r, map.fields.nama);
      if (!npp) continue;

      const master = masterMap.get(npp);
      const override = overrides[npp];
      const periode = getStr(tab, r, map.fields.periode) || 'UMUM';
      const tahunAkademik = getStr(tab, r, map.fields.tahunAkademik) || settings.academicYear;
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
          compItems.push({
            key: comp.key,
            label,
            jumlah: val > 0 ? 1 : 0,
            tarif: val > 0 ? val : null,
            total: val,
            source: 'spreadsheet_column',
          });
          sumComponents += val;
        }
      }

      const ssHonorKotor = getNum(tab, r, map.fields.nominalHonor);
      const ssPajak = getNum(tab, r, map.fields.pajak);
      const ssHonorBersih = getNum(tab, r, map.fields.honorBersih);

      // If no per-component columns exist, fall back to nominalHonor column as a single item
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
      const existing = recordMap.get(key);
      if (!existing) {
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

  // Also ensure lecturers with assignments only (no rekap_honor row) or master-only with assignments are surfaced safely
  for (const a of assignments) {
    if (a.isDuplicate) continue;
    const key = `${a.npp}__${a.periode}`;
    if (!recordMap.has(key)) {
      // Check if lecturer exists under any period in recordMap
      const matchingKey = Array.from(recordMap.keys()).find((k) => k.startsWith(`${a.npp}__`));
      if (matchingKey) {
        const rec = recordMap.get(matchingKey)!;
        rec.assignments.push(a);
        continue;
      }
    } else {
      recordMap.get(key)!.assignments.push(a);
    }
  }

  // Attach assignments & build Rekap Jaga + Reconciliation checks + History status
  const lecturers: LecturerHonorRecord[] = [];
  for (const rec of recordMap.values()) {
    // Sort assignments chronologically by tanggal then jam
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

    rec.totalPenugasan = totalJaga;
    rec.rekapJaga = Object.values(buckets).filter((b) => b.jumlah > 0);

    // Check warnings & anomalies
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
      Math.abs(rec.selisihKotor) > 1 || Math.abs(rec.selisihBersih) > 1;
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

  // Sort lecturers alphabetically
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
