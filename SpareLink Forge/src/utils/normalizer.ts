import { PART_IMAGES, SEED_SUPPLIERS } from '../data/seedData';
import type { ClusterZone, NormalizedRowPreview, PartCategory, RawSheetRow, SparePart } from '../types';
import { formatTimeNow } from './format';

interface NormalizationRule {
  test: (lower: string) => boolean;
  build: (raw: RawSheetRow) => {
    sku: string;
    name: string;
    brand: string;
    category: PartCategory;
    specs: string;
    keywords: string[];
    priceInr: number;
    etaMinutes: number;
    oemLeadHours: number;
    photoUrl?: string;
    photoVerified: boolean;
    photoCaption?: string;
    confidence: number;
    changesSummary: string;
  };
}

const RULES: NormalizationRule[] = [
  {
    test: (s) => /6205|brg|brng|bearing/.test(s),
    build: (raw) => {
      const code = raw.rawText.match(/6\d{3}/)?.[0] ?? '6205';
      const is2rs = /2rs|seal/.test(raw.rawText.toLowerCase());
      const brand = /fag/i.test(raw.rawText) ? 'FAG' : /nbc/i.test(raw.rawText) ? 'NBC' : 'SKF';
      return {
        sku: `${brand}-${code}-${is2rs ? '2RS' : 'ZZ'}-NORM`,
        name: `Deep Groove Ball Bearing ${code}-${is2rs ? '2RS' : 'ZZ'}`,
        brand,
        category: 'Bearings',
        specs: code === '6205' ? '25×52×15 mm · Dual Sealed · C3' : 'Industrial Duty · Sealed Race',
        keywords: ['brg', 'brng', 'bearing', code, is2rs ? '2rs' : 'zz', brand.toLowerCase(), 'normalized'],
        priceInr: code === '6205' ? 475 : 890,
        etaMinutes: raw.zoneHint === 'MIDC Hingna' ? 19 : 34,
        oemLeadHours: 48,
        photoUrl: PART_IMAGES.bearing6205,
        photoVerified: true,
        photoCaption: 'Cross-matched from scanned sheet against verified bearing bin',
        confidence: 97,
        changesSummary: `Expanded "brg" → Ball Bearing · Standardized ${brand}-${code}-${is2rs ? '2RS' : 'ZZ'}`,
      };
    },
  },
  {
    test: (s) => /omrn|omron|prox|e2e|sensor/.test(s),
    build: (raw) => ({
      sku: 'OMR-E2E-M12-NORM',
      name: 'Omron E2E Inductive Proximity Sensor M12',
      brand: 'Omron',
      category: 'Sensors',
      specs: 'M12 Threaded · 4–5 mm Sensing · NPN NO · 24V DC',
      keywords: ['omrn', 'omron', 'prox', 'proximity', 'e2e', 'sensor', 'm12', 'npn', 'normalized'],
      priceInr: 1790,
      etaMinutes: raw.zoneHint === 'MIHAN' ? 22 : 30,
      oemLeadHours: 72,
      photoUrl: PART_IMAGES.omronSensor,
      photoVerified: true,
      photoCaption: 'Mapped "omrn prox e2e" to M12 NPN sensor specification',
      confidence: 95,
      changesSummary: 'Fixed typo "omrn" → Omron · Expanded "prox" → Inductive Proximity Sensor',
    }),
  },
  {
    test: (s) => /vblt|v-?belt|b52|b-?52|belt/.test(s),
    build: (raw) => {
      const code = raw.rawText.match(/[abc]\d{2,3}/i)?.[0]?.toUpperCase() ?? 'B52';
      const brand = /fenner/i.test(raw.rawText) ? 'Fenner' : 'PIX Transmissions';
      return {
        sku: `PIX-${code}-HD-NORM`,
        name: `Heavy-Duty Wrapped V-Belt ${code}`,
        brand,
        category: 'Belts & Drives',
        specs: `Classical ${code[0]}-Section · Oil & Heat Resistant Rubber`,
        keywords: ['vblt', 'vbelt', 'v belt', 'belt', code.toLowerCase(), 'pix', 'rubber', 'normalized'],
        priceInr: 625,
        etaMinutes: raw.zoneHint === 'Butibori' ? 32 : 24,
        oemLeadHours: 36,
        photoUrl: PART_IMAGES.vbeltB52,
        photoVerified: true,
        photoCaption: 'Normalized belt spine stamp from paper register',
        confidence: 96,
        changesSummary: `Expanded "VBLT-${code}" → Wrapped V-Belt ${code} · Added rubber spec`,
      };
    },
  },
  {
    test: (s) => /sol|vlv|valve|5\/2|pneum/.test(s),
    build: (raw) => ({
      sku: 'PKR-SOL-52G14-N',
      name: '5/2 Pneumatic Solenoid Valve G1/4 24V',
      brand: 'Parker',
      category: 'Pneumatics',
      specs: '5/2 Way · G1/4 Port · 24V DC Copper Coil',
      keywords: ['sol', 'solenoid', 'vlv', 'valve', '5/2', '24v', 'parker', 'parkr', 'pneumatic'],
      priceInr: 2290,
      etaMinutes: raw.zoneHint === 'MIDC Hingna' ? 23 : 33,
      oemLeadHours: 64,
      photoUrl: PART_IMAGES.solenoidValve,
      photoVerified: true,
      photoCaption: 'Matched vendor shorthand "sol vlv 5/2" to G1/4 valve assembly',
      confidence: 94,
      changesSummary: 'Expanded "sol vlv" → Solenoid Valve · Fixed "parkr" → Parker',
    }),
  },
  {
    test: (s) => /oil sl|seal|viton|45x62/.test(s),
    build: (raw) => {
      const dims = raw.rawText.match(/\d+x\d+x\d+/i)?.[0]?.replace(/x/gi, '×') ?? '45×62×8';
      return {
        sku: `NOK-FKM-${dims.replace(/×/g, '')}-N`,
        name: `Viton Rotary Oil Seal ${dims} mm`,
        brand: 'NOK',
        category: 'Seals',
        specs: `${dims} mm · FKM Viton High-Temp Lip`,
        keywords: ['oil sl', 'oil seal', 'seal', 'viton', 'fkm', 'nok', dims.toLowerCase(), '45x62x8'],
        priceInr: 335,
        etaMinutes: 39,
        oemLeadHours: 48,
        photoVerified: false,
        photoCaption: 'Cataloged from Excel sheet · Pending counter photo',
        confidence: 91,
        changesSummary: `Expanded "oil sl" → Rotary Oil Seal · Formatted dimensions ${dims} mm`,
      };
    },
  },
  {
    test: (s) => /mpcb|gv2|schndr|breaker|relay|contactor/.test(s),
    build: () => ({
      sku: 'SCH-GV2ME14-N',
      name: 'Schneider TeSys MPCB GV2ME14 (6–10A)',
      brand: 'Schneider Electric',
      category: 'Switchgear',
      specs: 'Motor Protection Circuit Breaker · 6–10A · 3-Pole Thermal-Mag',
      keywords: ['schndr', 'schneider', 'mpcb', 'gv2me14', 'breaker', 'tesys', 'switchgear', '6-10a'],
      priceInr: 2940,
      etaMinutes: 27,
      oemLeadHours: 72,
      photoVerified: false,
      photoCaption: 'Imported from paper ledger · Ready for quick photo check',
      confidence: 93,
      changesSummary: 'Fixed "schndr" → Schneider Electric · Added TeSys GV2ME14 rating',
    }),
  },
];

function findSupplierForZone(zone: ClusterZone, preferredName: string) {
  return (
    SEED_SUPPLIERS.find((s) => s.name === preferredName) ??
    SEED_SUPPLIERS.find((s) => s.zone === zone) ??
    SEED_SUPPLIERS[0]
  );
}

export function normalizeRawRow(raw: RawSheetRow, index: number): NormalizedRowPreview {
  const lower = raw.rawText.toLowerCase();
  const matched = RULES.find((r) => r.test(lower));
  const supplier = findSupplierForZone(raw.zoneHint, raw.supplierName);
  const nowStamp = formatTimeNow();

  if (matched) {
    const data = matched.build(raw);
    const part: SparePart = {
      id: `norm-${raw.id}-${index}`,
      sku: data.sku,
      name: data.name,
      brand: data.brand,
      category: data.category,
      specs: data.specs,
      keywords: data.keywords,
      zone: raw.zoneHint,
      supplierId: supplier.id,
      supplierName: supplier.name,
      stockQty: raw.qty,
      priceInr: data.priceInr,
      etaMinutes: data.etaMinutes,
      oemLeadHours: data.oemLeadHours,
      photoUrl: data.photoUrl,
      photoVerified: data.photoVerified,
      photoCaption: data.photoCaption,
      photoBatchCode: `NORM-${codeFromRaw(raw.rawText)}`,
      photoChecklist: [
        'AI-normalized SKU matched against catalog spec',
        'Supplier stock count imported from scanned sheet',
      ],
      fromNormalizer: true,
      rawVendorText: raw.rawText,
      normalizedAt: nowStamp,
    };

    return {
      id: raw.id,
      rawText: raw.rawText,
      part,
      confidence: data.confidence,
      changesSummary: data.changesSummary,
    };
  }

  // Fallback general normalizer for custom user-entered rows
  const cleanedTitle = raw.rawText
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/\b\w/g, (c) => c.toUpperCase());

  const skuCode = raw.rawText
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 14);

  const part: SparePart = {
    id: `norm-custom-${raw.id}-${index}`,
    sku: `SLF-${skuCode || 'PART'}`,
    name: cleanedTitle || 'Industrial Spare Component',
    brand: 'Verified Generic',
    category: 'Switchgear',
    specs: 'Imported from vendor sheet · Ready for verification',
    keywords: [...lower.split(/\s+/), 'custom', 'normalized'],
    zone: raw.zoneHint,
    supplierId: supplier.id,
    supplierName: supplier.name,
    stockQty: raw.qty,
    priceInr: 980,
    etaMinutes: raw.zoneHint === 'MIDC Hingna' ? 24 : raw.zoneHint === 'MIHAN' ? 28 : 38,
    oemLeadHours: 48,
    photoVerified: false,
    photoCaption: 'Custom messy row parsed & indexed into live catalog',
    photoBatchCode: `CUST-${skuCode.slice(0, 6)}`,
    photoChecklist: ['Confirm exact spec dimensions before dispatch'],
    fromNormalizer: true,
    rawVendorText: raw.rawText,
    normalizedAt: nowStamp,
  };

  return {
    id: raw.id,
    rawText: raw.rawText,
    part,
    confidence: 84,
    changesSummary: `Standardized free-text entry → SKU ${part.sku}`,
  };
}

function codeFromRaw(raw: string): string {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return (clean.slice(0, 6) || 'SCAN01').padEnd(6, '0');
}
