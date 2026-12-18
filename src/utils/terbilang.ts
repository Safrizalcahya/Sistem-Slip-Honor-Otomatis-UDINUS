const SATUAN = [
  '',
  'Satu',
  'Dua',
  'Tiga',
  'Empat',
  'Lima',
  'Enam',
  'Tujuh',
  'Delapan',
  'Sembilan',
  'Sepuluh',
  'Sebelas',
];

const SKALA = [
  '',
  'Ribu',
  'Juta',
  'Miliar',
  'Triliun',
  'Kuadriliun',
  'Kuintiliun',
];

function chunkThreeDigits(n: number): string {
  if (n === 0) return '';
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${SATUAN[n - 10]} Belas`;
  if (n < 100) {
    const puluhan = Math.floor(n / 10);
    const sisa = n % 10;
    return `${SATUAN[puluhan]} Puluh${sisa > 0 ? ` ${SATUAN[sisa]}` : ''}`;
  }
  const ratusan = Math.floor(n / 100);
  const sisa = n % 100;
  const prefix = ratusan === 1 ? 'Seratus' : `${SATUAN[ratusan]} Ratus`;
  return `${prefix}${sisa > 0 ? ` ${chunkThreeDigits(sisa)}` : ''}`;
}

/**
 * Mengonversi angka rupiah menjadi kalimat terbilang Bahasa Indonesia.
 * Mendukung hingga triliunan dan kuadriliun secara akurat menggunakan BigInt.
 */
export function terbilangRupiah(value: number | bigint | string): string {
  let numBig: bigint;
  try {
    if (typeof value === 'bigint') {
      numBig = value;
    } else if (typeof value === 'number') {
      if (!Number.isFinite(value)) return 'Nol Rupiah';
      numBig = BigInt(Math.round(value));
    } else {
      const cleaned = value.replace(/[^\d-]/g, '');
      numBig = cleaned ? BigInt(cleaned) : 0n;
    }
  } catch {
    return 'Nol Rupiah';
  }

  if (numBig === 0n) return 'Nol Rupiah';

  const isNegative = numBig < 0n;
  let remaining = isNegative ? -numBig : numBig;

  const parts: string[] = [];
  let scaleIndex = 0;

  while (remaining > 0n) {
    const chunk = Number(remaining % 1000n);
    remaining = remaining / 1000n;

    if (chunk > 0) {
      const scaleName = SKALA[scaleIndex] ?? `10^${scaleIndex * 3}`;
      if (scaleIndex === 1 && chunk === 1) {
        parts.unshift('Seribu');
      } else {
        const words = chunkThreeDigits(chunk);
        parts.unshift(scaleName ? `${words} ${scaleName}` : words);
      }
    }
    scaleIndex += 1;
  }

  const result = parts.join(' ').replace(/\s+/g, ' ').trim();
  return `${isNegative ? 'Minus ' : ''}${result} Rupiah`;
}

export function formatRupiah(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return 'Rp 0';
  }
  const rounded = Math.round(amount);
  const absFormatted = new Intl.NumberFormat('id-ID').format(Math.abs(rounded));
  return rounded < 0 ? `-Rp ${absFormatted}` : `Rp ${absFormatted}`;
}

export function formatNumberId(val: number | null | undefined): string {
  if (val === null || val === undefined || !Number.isFinite(val)) return '0';
  return new Intl.NumberFormat('id-ID').format(val);
}

export function normalizeNpp(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw)
    .trim()
    .replace(/\s+/g, '')
    .toUpperCase();
}

export function sanitizeFilenameSegment(input: string): string {
  return (input || 'NA')
    .normalize('NFKD')
    .replace(/[^\w\s-]/g, '')
    .trim()
    .replace(/[\s-]+/g, '_')
    .toUpperCase();
}

export function buildSlipFilename(
  npp: string,
  nama: string,
  periode: string,
  tahun: string,
  formatPattern = 'SLIP_HONOR_{NPP}_{NAMA}_{PERIODE}_{TAHUN}.pdf'
): string {
  const yearMatch = (tahun || '').match(/\d{4}/);
  const shortYear = yearMatch ? yearMatch[0] : sanitizeFilenameSegment(tahun || String(new Date().getFullYear()));
  const out = formatPattern
    .replace('{NPP}', sanitizeFilenameSegment(npp || 'NONPP'))
    .replace('{NAMA}', sanitizeFilenameSegment(nama || 'DOSEN'))
    .replace('{PERIODE}', sanitizeFilenameSegment(periode || 'UJIAN'))
    .replace('{TAHUN}', shortYear);
  return out.endsWith('.pdf') ? out : `${out}.pdf`;
}

export function maskAccountNumber(account: string): string {
  const clean = (account || '').trim();
  if (!clean) return '-';
  if (clean.length <= 4) return clean;
  const visible = clean.slice(-4);
  return `${'•'.repeat(Math.max(4, clean.length - 4))}${visible}`;
}

export function formatTanggalIndonesia(dateStr?: string): string {
  if (!dateStr) {
    return new Date().toLocaleDateString('id-ID', {
      day: '2-digit',
      month: 'long',
      year: 'numeric',
    });
  }
  const parsed = new Date(dateStr);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });
}

export function parseIndonesianNumber(raw: unknown): number | null {
  if (raw === null || raw === undefined || raw === '') return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  let str = String(raw).trim();
  if (!str || str === '-') return null;
  // Remove currency prefixes and whitespace
  str = str.replace(/Rp\.?/gi, '').replace(/\s+/g, '');
  // Handle Indonesian formatting like 1.500.000,50 vs US 1,500,000.50
  const hasComma = str.includes(',');
  const hasDot = str.includes('.');
  if (hasDot && hasComma) {
    if (str.lastIndexOf(',') > str.lastIndexOf('.')) {
      str = str.replace(/\./g, '').replace(',', '.');
    } else {
      str = str.replace(/,/g, '');
    }
  } else if (hasDot && /^\-?\d{1,3}(\.\d{3})+$/.test(str)) {
    str = str.replace(/\./g, '');
  } else if (hasComma && /^\-?\d{1,3}(,\d{3})+$/.test(str)) {
    str = str.replace(/,/g, '');
  } else if (hasComma) {
    str = str.replace(',', '.');
  }
  const num = Number(str);
  return Number.isFinite(num) ? num : null;
}
