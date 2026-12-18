import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import JSZip from 'jszip';
import * as XLSX from 'xlsx';
import {
  AppSettings,
  AssignmentItem,
  LecturerHonorRecord,
  SlipPreviewOverrides,
} from '../types';
import {
  buildSlipFilename,
  formatRupiah,
  formatTanggalIndonesia,
  terbilangRupiah,
} from '../utils/terbilang';

const UDINUS_BLUE: [number, number, number] = [17, 77, 145];
const UDINUS_GOLD: [number, number, number] = [243, 188, 69];
const SLATE_DARK: [number, number, number] = [15, 23, 42];
const SLATE_MUTED: [number, number, number] = [100, 116, 139];

function drawUdinusKop(
  doc: jsPDF,
  settings: AppSettings,
  isSimulation: boolean
): number {
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;

  // Vector Emblem (UDINUS geometric shield)
  doc.setFillColor(...UDINUS_BLUE);
  doc.roundedRect(margin, 12, 16, 16, 2, 2, 'F');
  doc.setDrawColor(...UDINUS_GOLD);
  doc.setLineWidth(0.8);
  doc.roundedRect(margin + 1.2, 13.2, 13.6, 13.6, 1.5, 1.5, 'S');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text('UDN', margin + 8, 21.3, { align: 'center' });

  // University & Faculty Text
  doc.setTextColor(...UDINUS_BLUE);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13.5);
  doc.text(settings.universityName.toUpperCase(), margin + 21, 17.5);

  doc.setTextColor(...SLATE_DARK);
  doc.setFontSize(10.5);
  doc.text(settings.facultyName.toUpperCase(), margin + 21, 22.8);

  doc.setTextColor(...SLATE_MUTED);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.text(settings.universityAddress, margin + 21, 27.3);

  if (isSimulation) {
    doc.setTextColor(180, 83, 9);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8);
    doc.text('DOKUMEN SIMULASI', pageWidth - margin, 17.5, { align: 'right' });
  }

  // Double institutional border line
  doc.setDrawColor(...UDINUS_BLUE);
  doc.setLineWidth(0.9);
  doc.line(margin, 31, pageWidth - margin, 31);
  doc.setDrawColor(...UDINUS_GOLD);
  doc.setLineWidth(0.45);
  doc.line(margin, 32.3, pageWidth - margin, 32.3);

  return 38;
}

export interface SlipGenerationMeta {
  slipNumber: string;
  generationId: string;
  generatedAtIso: string;
  filename: string;
}

export function buildSlipMeta(
  record: LecturerHonorRecord,
  settings: AppSettings,
  sequenceNumber = 1
): SlipGenerationMeta {
  const seqStr = String(sequenceNumber).padStart(3, '0');
  const yearClean = (record.tahunAkademik || settings.academicYear).replace(/[^\d]/g, '').slice(0, 4) || String(new Date().getFullYear());
  const slipNumber = settings.slipNumberFormat
    .replace('{PERIODE}', (record.periode || 'UJIAN').toUpperCase())
    .replace('{TAHUN}', yearClean)
    .replace('{SEQ}', seqStr)
    .replace('{NPP}', record.npp);
  const nowIso = new Date().toISOString();
  const generationId = `GEN-${Date.now().toString(36).toUpperCase()}-${seqStr}`;
  const filename = buildSlipFilename(
    record.npp,
    record.namaDosen,
    record.periode || settings.activePeriod,
    record.tahunAkademik || settings.academicYear,
    settings.filenameFormat
  );
  return { slipNumber, generationId, generatedAtIso: nowIso, filename };
}

export function createLecturerSlipPdf(
  record: LecturerHonorRecord,
  settings: AppSettings,
  meta: SlipGenerationMeta,
  overrides?: SlipPreviewOverrides,
  isSimulation = false
): jsPDF {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const margin = 16;

  const hideZero = overrides?.hideZeroComponents ?? settings.hideZeroComponents;
  const showNominalPage2 = overrides?.showNominalOnPage2 ?? settings.showNominalOnPage2;
  const bankName = overrides?.namaBank ?? record.namaBank;
  const accountNo = overrides?.nomorRekening ?? record.nomorRekening;
  const printDateStr = formatTanggalIndonesia(overrides?.tanggalCetak ?? settings.printDate);

  const chairmanName = overrides?.ketuaPelaksanaNama ?? settings.chairmanName;
  const chairmanTitle = overrides?.ketuaPelaksanaJabatan ?? settings.chairmanTitle;
  const viceDeanName = overrides?.wakilDekanNama ?? settings.viceDeanName;
  const viceDeanTitle = overrides?.wakilDekanJabatan ?? settings.viceDeanTitle;
  const deanName = overrides?.dekanNama ?? settings.deanName;
  const deanTitle = overrides?.dekanJabatan ?? settings.deanTitle;

  // =========================================================================
  // HALAMAN 1 — SLIP HONORARIUM
  // =========================================================================
  let y = drawUdinusKop(doc, settings, isSimulation);

  doc.setTextColor(...SLATE_DARK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text('SLIP HONORARIUM', pageWidth / 2, y + 3, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_MUTED);
  doc.text(`No. Slip: ${meta.slipNumber}`, pageWidth / 2, y + 8, { align: 'center' });

  y += 14;

  // Identity Grid
  doc.setDrawColor(226, 232, 240);
  doc.setFillColor(248, 250, 252);
  doc.roundedRect(margin, y, pageWidth - margin * 2, 28, 1.5, 1.5, 'FD');

  doc.setFontSize(8.5);
  const leftX = margin + 4;
  const rightX = pageWidth / 2 + 4;

  const drawInfoRow = (x: number, rowY: number, label: string, val: string) => {
    doc.setFont('helvetica', 'normal');
    doc.setTextColor(...SLATE_MUTED);
    doc.text(label, x, rowY);
    doc.setFont('helvetica', 'bold');
    doc.setTextColor(...SLATE_DARK);
    doc.text(`: ${val || '-'}`, x + 31, rowY);
  };

  drawInfoRow(leftX, y + 6, 'Nama Penerima', record.namaDosen);
  drawInfoRow(leftX, y + 12, 'NPP', record.npp);
  drawInfoRow(leftX, y + 18, 'Nama Bank', bankName || '-');
  drawInfoRow(leftX, y + 24, 'Nomor Rekening', accountNo || 'Belum dilengkapi');

  drawInfoRow(rightX, y + 6, 'Periode Ujian', record.periode);
  drawInfoRow(rightX, y + 12, 'Tahun Akademik', record.tahunAkademik);
  drawInfoRow(rightX, y + 18, 'Tanggal Cetak', printDateStr);
  drawInfoRow(rightX, y + 24, 'Total Penugasan', `${record.totalPenugasan} penugasan`);

  y += 34;

  // Table A: Rincian Honor
  const visibleComponents = hideZero
    ? record.components.filter((c) => c.total !== 0)
    : record.components;

  const tableABody =
    visibleComponents.length > 0
      ? visibleComponents.map((c, idx) => [
          String(idx + 1),
          c.label,
          String(c.jumlah || 1),
          c.tarif !== null ? formatRupiah(c.tarif) : '-',
          formatRupiah(c.total),
        ])
      : [['1', 'Honorarium Penugasan Ujian', '1', formatRupiah(record.effectiveHonorKotor), formatRupiah(record.effectiveHonorKotor)]];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: [['No', 'Komponen Honor', 'Jumlah', 'Tarif', 'Total']],
    body: tableABody,
    theme: 'grid',
    headStyles: {
      fillColor: UDINUS_BLUE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
      halign: 'left',
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 2.8,
      textColor: SLATE_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 12 },
      1: { halign: 'left' },
      2: { halign: 'right', cellWidth: 20 },
      3: { halign: 'right', cellWidth: 34 },
      4: { halign: 'right', cellWidth: 36, fontStyle: 'bold' },
    },
  });

  const afterTableAY = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 5;
  y = afterTableAY;

  // Totals & Terbilang Box
  const summaryWidth = pageWidth - margin * 2;
  doc.setDrawColor(203, 213, 225);
  doc.setFillColor(255, 255, 255);
  doc.roundedRect(margin, y, summaryWidth, 34, 1.5, 1.5, 'S');

  doc.setFontSize(9);
  doc.setFont('helvetica', 'normal');
  doc.setTextColor(...SLATE_MUTED);
  doc.text('Total Honor Kotor', margin + 5, y + 7);
  doc.text(`Potongan Pajak (PPh ${settings.taxRatePercent}%)`, margin + 5, y + 13.5);

  doc.setFont('helvetica', 'bold');
  doc.setTextColor(...SLATE_DARK);
  doc.text(formatRupiah(record.effectiveHonorKotor), pageWidth - margin - 5, y + 7, { align: 'right' });
  doc.text(`- ${formatRupiah(record.effectivePajak)}`, pageWidth - margin - 5, y + 13.5, { align: 'right' });

  doc.setDrawColor(226, 232, 240);
  doc.line(margin + 4, y + 16.5, pageWidth - margin - 4, y + 16.5);

  doc.setFontSize(10.5);
  doc.setTextColor(...UDINUS_BLUE);
  doc.text('Total Honor Bersih Diterima', margin + 5, y + 23);
  doc.text(formatRupiah(record.effectiveHonorBersih), pageWidth - margin - 5, y + 23, { align: 'right' });

  doc.setFont('helvetica', 'italic');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_DARK);
  const terbilangText = `Terbilang: ${terbilangRupiah(record.effectiveHonorBersih)}`;
  const splitTerbilang = doc.splitTextToSize(terbilangText, summaryWidth - 10);
  doc.text(splitTerbilang, margin + 5, y + 29.5);

  y += 46;

  // Signature block Page 1
  const colLeftCenter = margin + 38;
  const colRightCenter = pageWidth - margin - 38;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_DARK);
  doc.text('Penerima Honorarium,', colLeftCenter, y, { align: 'center' });
  doc.text(`Semarang, ${printDateStr}`, colRightCenter, y - 4.5, { align: 'center' });
  doc.text(chairmanTitle + ',', colRightCenter, y, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.text(record.namaDosen, colLeftCenter, y + 22, { align: 'center' });
  doc.text(chairmanName, colRightCenter, y + 22, { align: 'center' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_MUTED);
  doc.text(`NPP: ${record.npp}`, colLeftCenter, y + 26.5, { align: 'center' });
  doc.text(`NPP: ${settings.chairmanNpp || '-'}`, colRightCenter, y + 26.5, { align: 'center' });

  // =========================================================================
  // HALAMAN 2 — REKAP JUMLAH JAGA DAN RINCIAN JADWAL (Auto-paginates to Page 3+)
  // =========================================================================
  doc.addPage();
  y = drawUdinusKop(doc, settings, isSimulation);

  doc.setTextColor(...SLATE_DARK);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.text('REKAP JUMLAH JAGA DAN RINCIAN JADWAL PENUGASAN', pageWidth / 2, y + 2, {
    align: 'center',
  });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_MUTED);
  doc.text(
    `${record.namaDosen} (NPP: ${record.npp}) · Periode ${record.periode} ${record.tahunAkademik}`,
    pageWidth / 2,
    y + 7,
    { align: 'center' }
  );
  y += 12;

  // Tabel B — Rekap Jumlah Penugasan
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...UDINUS_BLUE);
  doc.text('Tabel B — Rekap Jumlah Penugasan', margin, y);
  y += 2.5;

  const rekapRows =
    record.rekapJaga.length > 0
      ? record.rekapJaga.map((r, i) =>
          showNominalPage2
            ? [String(i + 1), r.label, String(r.jumlah), formatRupiah(r.nominal)]
            : [String(i + 1), r.label, String(r.jumlah)]
        )
      : [
          showNominalPage2
            ? ['1', 'Penugasan Ujian Terdaftar', String(record.totalPenugasan), formatRupiah(record.effectiveHonorKotor)]
            : ['1', 'Penugasan Ujian Terdaftar', String(record.totalPenugasan)],
        ];

  const rekapTotalRow = showNominalPage2
    ? ['', 'Total Jumlah Jaga', String(record.totalPenugasan), formatRupiah(record.effectiveHonorKotor)]
    : ['', 'Total Jumlah Jaga', String(record.totalPenugasan)];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin },
    head: showNominalPage2
      ? [['No', 'Kategori Penugasan', 'Jumlah', 'Nominal Referensi']]
      : [['No', 'Kategori Penugasan', 'Jumlah']],
    body: [...rekapRows, rekapTotalRow],
    theme: 'grid',
    headStyles: {
      fillColor: UDINUS_BLUE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    styles: {
      fontSize: 8.5,
      cellPadding: 2.3,
      textColor: SLATE_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    columnStyles: showNominalPage2
      ? {
          0: { halign: 'center', cellWidth: 12 },
          2: { halign: 'right', cellWidth: 22 },
          3: { halign: 'right', cellWidth: 38 },
        }
      : {
          0: { halign: 'center', cellWidth: 12 },
          2: { halign: 'right', cellWidth: 26 },
        },
    didParseCell: (data) => {
      if (data.row.index === rekapRows.length) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;

  // Tabel C — Rincian Jadwal Jaga (Full schedule, automatic multi-page flow!)
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9.5);
  doc.setTextColor(...UDINUS_BLUE);
  doc.text(`Tabel C — Rincian Jadwal Jaga (${record.assignments.length} Jadwal)`, margin, y);
  y += 2.5;

  const scheduleRows =
    record.assignments.length > 0
      ? record.assignments.map((a, idx) => [
          String(idx + 1),
          a.jenisPenugasan,
          a.mataKuliah,
          a.tanggal,
          a.jam,
        ])
      : [['-', 'Tidak ada rincian jadwal penugasan tercatat pada tab jadwal', '-', '-', '-']];

  autoTable(doc, {
    startY: y,
    margin: { left: margin, right: margin, bottom: 22 },
    head: [['No', 'Jenis Penugasan', 'Mata Kuliah', 'Tanggal', 'Jam']],
    body: scheduleRows,
    theme: 'grid',
    showHead: 'everyPage',
    headStyles: {
      fillColor: UDINUS_BLUE,
      textColor: [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8,
    },
    styles: {
      fontSize: 8,
      cellPadding: 2.2,
      textColor: SLATE_DARK,
      lineColor: [226, 232, 240],
      lineWidth: 0.2,
    },
    columnStyles: {
      0: { halign: 'center', cellWidth: 10 },
      1: { cellWidth: 42 },
      2: { cellWidth: 'auto' },
      3: { cellWidth: 24 },
      4: { cellWidth: 24 },
    },
  });

  y = (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7;
  const pageHeight = doc.internal.pageSize.getHeight();

  // Keep approval block together on current page or add fresh page if near bottom
  if (y + 48 > pageHeight - 16) {
    doc.addPage();
    y = 22;
  }

  const catatanText =
    overrides?.catatan ||
    overrides?.extraNotes ||
    'Catatan: Rincian jadwal dan komponen honor disusun berdasarkan data penugasan resmi fakultas pada periode ujian aktif.';
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8);
  doc.setTextColor(...SLATE_MUTED);
  const catatanLines = doc.splitTextToSize(catatanText, pageWidth - margin * 2);
  doc.text(catatanLines, margin, y);
  y += catatanLines.length * 4 + 6;

  // 3-column approval signature block: Wakil Dekan, Dekan, Ketua Pelaksana
  const thirdW = (pageWidth - margin * 2) / 3;
  const c1 = margin + thirdW * 0.5;
  const c2 = margin + thirdW * 1.5;
  const c3 = margin + thirdW * 2.5;

  doc.setFontSize(8);
  doc.setTextColor(...SLATE_DARK);
  doc.text('Menyetujui,', c1, y, { align: 'center' });
  doc.text(viceDeanTitle, c1, y + 4, { align: 'center' });

  doc.text('Mengetahui,', c2, y, { align: 'center' });
  doc.text(deanTitle, c2, y + 4, { align: 'center' });

  doc.text(`Semarang, ${printDateStr}`, c3, y, { align: 'center' });
  doc.text(chairmanTitle, c3, y + 4, { align: 'center' });

  doc.setFont('helvetica', 'bold');
  doc.text(viceDeanName, c1, y + 23, { align: 'center' });
  doc.text(deanName, c2, y + 23, { align: 'center' });
  doc.text(chairmanName, c3, y + 23, { align: 'center' });

  // Page numbering & generation audit footer on every page
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(...SLATE_MUTED);
    doc.text(
      `ID Generasi: ${meta.generationId} · Dicetak ${new Date(meta.generatedAtIso).toLocaleString('id-ID')}`,
      margin,
      pageHeight - 8
    );
    doc.text(`Halaman ${p} dari ${totalPages}`, pageWidth - margin, pageHeight - 8, {
      align: 'right',
    });
  }

  return doc;
}

export function downloadSingleLecturerPdf(
  record: LecturerHonorRecord,
  settings: AppSettings,
  meta: SlipGenerationMeta,
  overrides?: SlipPreviewOverrides,
  isSimulation = false
): void {
  const doc = createLecturerSlipPdf(record, settings, meta, overrides, isSimulation);
  doc.save(meta.filename);
}

export async function generateBulkZip(
  items: { record: LecturerHonorRecord; meta: SlipGenerationMeta }[],
  settings: AppSettings,
  isSimulation = false
): Promise<{ blob: Blob; zipFilename: string }> {
  const zip = new JSZip();
  for (const item of items) {
    const doc = createLecturerSlipPdf(item.record, settings, item.meta, undefined, isSimulation);
    const arrayBuffer = doc.output('arraybuffer');
    zip.file(item.meta.filename, arrayBuffer);
  }
  const blob = await zip.generateAsync({ type: 'blob' });
  const periodeClean = (settings.activePeriod || 'SEMUA').replace(/[^\w]/g, '_');
  const yearClean = (settings.academicYear || '2026').replace(/[^\w]/g, '_');
  return {
    blob,
    zipFilename: `SLIP_HONOR_BATCH_${periodeClean}_${yearClean}.zip`,
  };
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportRekapExcel(
  records: LecturerHonorRecord[],
  settings: AppSettings
): void {
  const rows = records.map((r, idx) => ({
    No: idx + 1,
    NPP: r.npp,
    'Nama Dosen': r.namaDosen,
    Fakultas: r.fakultas,
    Periode: r.periode,
    'Tahun Akademik': r.tahunAkademik,
    'Nama Bank': r.namaBank || '-',
    'Nomor Rekening': r.nomorRekening || '-',
    'Total Penugasan': r.totalPenugasan,
    'Honor Kotor': r.effectiveHonorKotor,
    'Potongan Pajak': r.effectivePajak,
    'Honor Bersih': r.effectiveHonorBersih,
    'Selisih Rekonsiliasi': r.selisihKotor,
    Status: r.reconciliationStatus,
  }));

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rekap_Honor');

  const assignmentRows = records.flatMap((r) =>
    r.assignments.map((a) => ({
      NPP: a.npp,
      'Nama Dosen': a.namaDosen,
      Periode: a.periode,
      'Jenis Penugasan': a.jenisPenugasan,
      'Mata Kuliah': a.mataKuliah,
      Tanggal: a.tanggal,
      Jam: a.jam,
      Jumlah: a.jumlahPenugasan,
    }))
  );
  if (assignmentRows.length > 0) {
    const wsAssign = XLSX.utils.json_to_sheet(assignmentRows);
    XLSX.utils.book_append_sheet(wb, wsAssign, 'Rincian_Penugasan');
  }

  const pClean = (settings.activePeriod || 'SEMUA').replace(/[^\w]/g, '_');
  XLSX.writeFile(wb, `REKAP_HONOR_UDINUS_${pClean}.xlsx`);
}

export function exportScheduleSpreadsheetExcel(assignments: AssignmentItem[]): void {
  const cleanRows = assignments
    .filter((a) => !a.isDuplicate)
    .map((a, idx) => ({
      No: idx + 1,
      NPP: a.npp,
      'Nama Dosen': a.namaDosen,
      'Sumber Tab': a.sourceSheet,
      'Periode Ujian': a.periode,
      'Tahun Akademik': a.tahunAkademik,
      'Jenis Penugasan': a.jenisPenugasan,
      'Mata Kuliah': a.mataKuliah,
      Tanggal: a.tanggal,
      Jam: a.jam,
      Jumlah: a.jumlahPenugasan,
    }));

  const ws = XLSX.utils.json_to_sheet(
    cleanRows.length > 0
      ? cleanRows
      : [
          {
            No: 1,
            NPP: '0686.21.2024.154',
            'Nama Dosen': 'SAFRIZAL CAHYA NUGRAHA, S.Kom',
            'Sumber Tab': '20261_UTS-PENGAWAS',
            'Periode Ujian': 'UTS',
            'Tahun Akademik': '2026/2027',
            'Jenis Penugasan': 'Pengawas Ujian',
            'Mata Kuliah': 'Contoh Mata Kuliah',
            Tanggal: '2026-10-19',
            Jam: '08:00 - 10:00',
            Jumlah: 1,
          },
        ]
  );
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Rincian_Jadwal');
  XLSX.writeFile(wb, 'RINCIAN_JADWAL_PENUGASAN_UDINUS.xlsx');
}

export function downloadRekapSummaryPdf(
  records: LecturerHonorRecord[],
  settings: AppSettings,
  isSimulation = false
): void {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  let y = drawUdinusKop(doc, settings, isSimulation);
  const pageWidth = doc.internal.pageSize.getWidth();

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11.5);
  doc.setTextColor(...SLATE_DARK);
  doc.text('REKAPITULASI HONORARIUM DOSEN', pageWidth / 2, y + 2, { align: 'center' });
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(...SLATE_MUTED);
  doc.text(
    `Periode: ${settings.activePeriod} · Tahun Akademik: ${settings.academicYear} · Dicetak: ${formatTanggalIndonesia(settings.printDate)}`,
    pageWidth / 2,
    y + 7,
    { align: 'center' }
  );

  const totalKotor = records.reduce((s, r) => s + r.effectiveHonorKotor, 0);
  const totalPajak = records.reduce((s, r) => s + r.effectivePajak, 0);
  const totalBersih = records.reduce((s, r) => s + r.effectiveHonorBersih, 0);

  autoTable(doc, {
    startY: y + 11,
    margin: { left: 16, right: 16 },
    head: [
      [
        'No',
        'NPP',
        'Nama Dosen',
        'Bank & Rekening',
        'Periode',
        'Jaga',
        'Honor Kotor',
        'Pajak',
        'Honor Bersih',
        'Status',
      ],
    ],
    body: [
      ...records.map((r, i) => [
        String(i + 1),
        r.npp,
        r.namaDosen,
        `${r.namaBank || '-'} / ${r.nomorRekening || '-'}`,
        r.periode,
        String(r.totalPenugasan),
        formatRupiah(r.effectiveHonorKotor),
        formatRupiah(r.effectivePajak),
        formatRupiah(r.effectiveHonorBersih),
        r.reconciliationStatus.toUpperCase(),
      ]),
      [
        '',
        '',
        'TOTAL KESELURUHAN',
        '',
        '',
        String(records.reduce((s, r) => s + r.totalPenugasan, 0)),
        formatRupiah(totalKotor),
        formatRupiah(totalPajak),
        formatRupiah(totalBersih),
        '',
      ],
    ],
    theme: 'grid',
    headStyles: { fillColor: UDINUS_BLUE, textColor: [255, 255, 255], fontSize: 8 },
    styles: { fontSize: 7.5, cellPadding: 2, textColor: SLATE_DARK },
    columnStyles: {
      0: { halign: 'center', cellWidth: 9 },
      5: { halign: 'right', cellWidth: 12 },
      6: { halign: 'right', cellWidth: 28 },
      7: { halign: 'right', cellWidth: 24 },
      8: { halign: 'right', cellWidth: 28, fontStyle: 'bold' },
    },
    didParseCell: (data) => {
      if (data.row.index === records.length) {
        data.cell.styles.fontStyle = 'bold';
        data.cell.styles.fillColor = [241, 245, 249];
      }
    },
  });

  doc.save(`REKAP_HONOR_UDINUS_${settings.activePeriod}.pdf`);
}

export function downloadUserGuidePdf(settings: AppSettings): void {
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const margin = 16;
  const pageWidth = doc.internal.pageSize.getWidth();
  let y = drawUdinusKop(doc, settings, false);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.setTextColor(...SLATE_DARK);
  doc.text('BUKU PANDUAN PENGGUNAAN APLIKASI', pageWidth / 2, y + 3, { align: 'center' });
  doc.setFontSize(10);
  doc.setTextColor(...UDINUS_BLUE);
  doc.text('SISTEM SLIP HONOR OTOMATIS UDINUS', pageWidth / 2, y + 9, { align: 'center' });
  y += 18;

  const sections = [
    {
      title: '1. Prinsip Kerja & Keamanan Sumber Data',
      body: 'Aplikasi bekerja secara READ-ONLY terhadap Google Spreadsheet sumber (ID: 17B7ggHjdSErNOkt7cdJrGnW_kXbXJlRXM0L_KjzIIU8). Sistem tidak pernah mengubah, menimpa, atau menghapus sel di spreadsheet asli. Tambahan data seperti nomor rekening yang belum terisi atau koreksi pratinjau disimpan secara lokal di browser menggunakan IndexedDB.',
    },
    {
      title: '2. Alur Menghubungkan & Mengaudit Spreadsheet',
      body: 'Buka menu Integrasi Spreadsheet, masuk menggunakan akun Google atau masukkan URL Web App Google Apps Script (Code.gs), lalu klik Sinkronisasi Data. Sistem akan membaca seluruh tab (termasuk tab tersembunyi), mendeteksi baris header, mengidentifikasi tipe data kolom, serta menampilkan hasil audit struktur.',
    },
    {
      title: '3. Pemetaan Kolom Spreadsheet',
      body: 'Apabila nama kolom pada spreadsheet berbeda dengan penamaan standar, gunakan panel Pemetaan Kolom untuk mencocokkan kolom NPP, Nama Dosen, Bank, Rekening, Jenis Penugasan, Mata Kuliah, Tanggal, Jam, dan komponen honor. Sistem memberi peringatan jika ada kolom penting yang belum terpetakan.',
    },
    {
      title: '4. Rekonsiliasi & Validasi Anomali',
      body: 'Sebelum membuat slip PDF, periksa status rekonsiliasi pada menu Rekap Honor. Sistem membandingkan angka Honor Kotor, Pajak, dan Honor Bersih dari spreadsheet terhadap kalkulasi komponen serta mendeteksi NPP kosong, nama duplikat, penugasan tanpa NPP, maupun rekening kosong.',
    },
    {
      title: '5. Pratinjau, Pembuatan Slip PDF, dan Unduh Massal ZIP',
      body: 'Pilih satu atau lebih dosen pada menu Rekap Honor, lakukan pratinjau untuk memastikan tata letak Halaman 1 (Slip Honorarium) dan Halaman 2+ (Rekap Jaga & Rincian Jadwal), kemudian klik Download PDF untuk satuan atau Download ZIP untuk unduhan massal. Seluruh riwayat pembuatan slip tersimpan di menu Riwayat Slip.',
    },
    {
      title: '6. Manajemen Pengguna & Hak Akses',
      body: 'Super Admin dapat mengatur daftar pengguna, peran akses (Super Admin, Admin Fakultas, Operator, Viewer), serta melakukan backup/restore pengaturan dan riwayat dalam format JSON melalui menu Pengaturan dan Riwayat Slip.',
    },
  ];

  for (const sec of sections) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(...UDINUS_BLUE);
    doc.text(sec.title, margin, y);
    y += 5;

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(...SLATE_DARK);
    const lines = doc.splitTextToSize(sec.body, pageWidth - margin * 2);
    doc.text(lines, margin, y);
    y += lines.length * 4.5 + 6;
  }

  doc.save('PANDUAN_SISTEM_SLIP_HONOR_UDINUS.pdf');
}
