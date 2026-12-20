import type { FuzzyMatchResult, SparePart } from '../types';

const SHORTHAND_MAP: Record<string, string[]> = {
  brng: ['bearing', 'ball bearing', '6205', '6308'],
  brg: ['bearing', 'ball bearing'],
  bearng: ['bearing'],
  omrn: ['omron', 'proximity', 'e2e', 'sensor'],
  omron: ['omron', 'proximity', 'e2e', 'sensor'],
  prox: ['proximity', 'sensor', 'inductive', 'm12'],
  snsr: ['sensor', 'proximity'],
  vblt: ['v-belt', 'belt', 'vbelt'],
  vbelt: ['v-belt', 'belt'],
  belt: ['v-belt', 'belt', 'drive'],
  sol: ['solenoid', 'valve', 'pneumatic'],
  vlv: ['valve', 'solenoid', '5/2'],
  slnd: ['solenoid', 'valve'],
  sl: ['seal', 'oil seal', 'viton'],
  mpcb: ['breaker', 'switchgear', 'schneider', 'gv2me14'],
  schndr: ['schneider', 'switchgear', 'mpcb'],
  parkr: ['parker', 'solenoid', 'valve'],
  rbr: ['rubber', 'belt'],
  hd: ['heavy-duty', 'wrapped'],
};

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const dp: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    let prev = dp[0];
    dp[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const temp = dp[j];
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[j] = Math.min(dp[j] + 1, dp[j - 1] + 1, prev + cost);
      prev = temp;
    }
  }
  return dp[b.length];
}

function similarity(a: string, b: string): number {
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return 1;
  return 1 - levenshtein(a, b) / maxLen;
}

function tokenize(text: string): string[] {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9/×x.-]+/g, ' ')
    .split(/\s+/)
    .map((t) => t.replace(/^[-.]+|[-.]+$/g, ''))
    .filter(Boolean);
}

export function fuzzySearchParts(parts: SparePart[], query: string): FuzzyMatchResult[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return parts.map((part) => ({
      part,
      confidence: part.photoVerified ? 96 : 88,
      reasons: [part.photoVerified ? 'Verified stock ready' : 'Live cluster stock'],
    }));
  }

  const rawTokens = tokenize(trimmed);
  const compactQuery = trimmed.toLowerCase().replace(/[^a-z0-9]/g, '');
  const results: FuzzyMatchResult[] = [];

  for (const part of parts) {
    const haystack = [
      part.sku,
      part.name,
      part.brand,
      part.category,
      part.specs,
      part.zone,
      part.supplierName,
      part.rawVendorText ?? '',
      ...part.keywords,
    ]
      .join(' ')
      .toLowerCase();
    const compactHaystack = haystack.replace(/[^a-z0-9]/g, '');
    const haystackTokens = tokenize(haystack);

    let totalWeight = 0;
    let earnedScore = 0;
    const reasons: string[] = [];

    // Direct compact SKU/name hit bonus
    if (compactQuery.length >= 3 && compactHaystack.includes(compactQuery)) {
      earnedScore += 42;
      totalWeight += 42;
      reasons.push(`Direct code match "${trimmed}"`);
    }

    for (const token of rawTokens) {
      const isCodeToken = /\d/.test(token) && token.length >= 2;
      const weight = isCodeToken ? 36 : 24;
      totalWeight += weight;

      const expansions = SHORTHAND_MAP[token] ?? [];
      let bestTokenScore = 0;
      let matchedLabel: string | null = null;

      // Exact or substring match
      if (haystack.includes(token)) {
        bestTokenScore = 1;
        matchedLabel = isCodeToken ? `Exact code "${token.toUpperCase()}"` : `Matched "${token}"`;
      } else {
        // Check shorthand expansions
        for (const exp of expansions) {
          if (haystack.includes(exp)) {
            bestTokenScore = Math.max(bestTokenScore, 0.94);
            matchedLabel = `Shorthand "${token}" → ${exp}`;
            break;
          }
        }
      }

      // Fuzzy Levenshtein check if not exact
      if (bestTokenScore < 0.9) {
        for (const hToken of haystackTokens) {
          if (hToken.length < 2) continue;
          const sim = similarity(token, hToken);
          const compactH = hToken.replace(/[^a-z0-9]/g, '');
          const simCompact = similarity(token, compactH);
          const peak = Math.max(sim, simCompact);
          if (peak >= 0.62 && peak > bestTokenScore) {
            bestTokenScore = peak * 0.95;
            matchedLabel = `Fuzzy "${token}" ≈ "${hToken}"`;
          }
        }
      }

      // Prefix match for partial typing (e.g. "omr", "sol")
      if (bestTokenScore < 0.7 && token.length >= 2) {
        const prefixHit = haystackTokens.find((ht) => ht.startsWith(token));
        if (prefixHit) {
          bestTokenScore = 0.85;
          matchedLabel = `Prefix "${token}" → ${prefixHit}`;
        }
      }

      earnedScore += bestTokenScore * weight;
      if (matchedLabel && bestTokenScore >= 0.6 && reasons.length < 2) {
        reasons.push(matchedLabel);
      }
    }

    const ratio = totalWeight > 0 ? earnedScore / totalWeight : 0;
    // Slight bonus for verified photo proof and normalized entries
    const verifiedBonus = part.photoVerified ? 0.03 : 0;
    const confidence = Math.min(99, Math.round((ratio + verifiedBonus) * 100));

    if (confidence >= 38) {
      results.push({
        part,
        confidence,
        reasons: reasons.length > 0 ? reasons : ['Semantic category match'],
      });
    }
  }

  return results.sort((a, b) => {
    if (b.confidence !== a.confidence) return b.confidence - a.confidence;
    return a.part.etaMinutes - b.part.etaMinutes;
  });
}
