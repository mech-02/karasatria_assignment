export const REQUIRED_COLUMNS = [
  'Name',
  'Photo',
  'Age',
  'Country',
  'Interest',
  'Net Worth',
];

export const NET_WORTH_THRESHOLDS = {
  LOW_MAX: 100000,
  HIGH_MIN: 200000,
};

/**
 * Parses a currency string such as "$251,260.80" into a finite number.
 * Returns { valid: false, value: null, raw } if missing or invalid.
 * Never silently turns invalid net worth into 0.
 */
export function parseNetWorth(rawValue) {
  const raw = rawValue === undefined || rawValue === null ? '' : String(rawValue).trim();
  if (!raw) {
    return { valid: false, value: null, raw };
  }

  // Strip currency symbols ($, RM, USD, etc.), spaces, and thousands commas
  const normalized = raw.replace(/[$€£¥,\s]/g, '');

  // Must match an optional sign, digits, and optional decimal part
  if (!/^[+-]?\d+(\.\d+)?$/.test(normalized)) {
    return { valid: false, value: null, raw };
  }

  const num = Number(normalized);
  if (!Number.isFinite(num)) {
    return { valid: false, value: null, raw };
  }

  return { valid: true, value: num, raw };
}

/**
 * Colour boundary interpretation (documented assumption):
 * - red: below $100,000 (< 100000)
 * - orange: $100,000 through $200,000 inclusive (100000 <= value <= 200000)
 * - green: above $200,000 (> 200000)
 * - invalid: null or non-numeric net worth
 */
export function getNetWorthTier(netWorthResult) {
  if (!netWorthResult || !netWorthResult.valid || netWorthResult.value === null) {
    return 'invalid';
  }
  const value = netWorthResult.value;
  if (value < NET_WORTH_THRESHOLDS.LOW_MAX) {
    return 'red';
  }
  if (value <= NET_WORTH_THRESHOLDS.HIGH_MIN) {
    return 'orange';
  }
  return 'green';
}

/**
 * Validates that a photo URL uses http: or https:.
 */
export function isValidPhotoUrl(url) {
  if (typeof url !== 'string' || !url.trim()) {
    return false;
  }
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Formats a numeric net worth as USD currency for display.
 */
export function formatNetWorth(netWorthResult) {
  if (!netWorthResult || !netWorthResult.valid || netWorthResult.value === null) {
    return netWorthResult?.raw ? `Invalid (${netWorthResult.raw})` : 'Missing';
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(netWorthResult.value);
}

/**
 * Validates parsed CSV headers and rows into normalized person records.
 */
export function validateDataset(headers, rows) {
  const missingColumns = REQUIRED_COLUMNS.filter((col) => !headers.includes(col));
  if (missingColumns.length > 0) {
    throw new Error(`Missing required column(s): ${missingColumns.join(', ')}`);
  }

  const warnings = [];
  const records = rows.map((row, index) => {
    const rowNumber = index + 2; // 1-based header + 1
    const name = row.Name || `Unnamed Person #${rowNumber}`;
    const country = row.Country || 'N/A';
    const interest = row.Interest || 'Not specified';
    const ageNum = Number(row.Age);
    const age = row.Age && Number.isFinite(ageNum) && ageNum > 0 ? String(ageNum) : 'N/A';
    const photoUrl = isValidPhotoUrl(row.Photo) ? row.Photo.trim() : null;

    const netWorth = parseNetWorth(row['Net Worth']);
    const tier = getNetWorthTier(netWorth);

    if (!row.Name) {
      warnings.push(`Row ${rowNumber}: missing Name.`);
    }
    if (!netWorth.valid) {
      warnings.push(`Row ${rowNumber} (${name}): invalid or missing Net Worth "${netWorth.raw}".`);
    }
    if (!photoUrl) {
      warnings.push(`Row ${rowNumber} (${name}): invalid or missing Photo URL.`);
    }

    return {
      id: index,
      name,
      country,
      age,
      interest,
      photoUrl,
      netWorth,
      tier,
      formattedNetWorth: formatNetWorth(netWorth),
    };
  });

  return { records, warnings };
}

const TIER_ORDER = {
  red: 0,
  orange: 1,
  green: 2,
  invalid: 3,
};

/**
 * Returns a new array of records sorted by net worth colour tier
 * (red -> orange -> green -> invalid), and ascending numeric net worth within each tier.
 */
export function sortRecordsByColor(records) {
  return sortRecords(records, 'color');
}

/**
 * Sorts records by the selected sort mode without mutating the input array.
 * Supported modes: 'default', 'color', 'networth-asc', 'networth-desc', 'country', 'name', 'age'.
 */
export function sortRecords(records, sortBy = 'default') {
  if (sortBy === 'default') {
    return [...records].sort((a, b) => a.id - b.id);
  }

  return [...records].sort((a, b) => {
    if (sortBy === 'color') {
      const tierDiff = (TIER_ORDER[a.tier] ?? 99) - (TIER_ORDER[b.tier] ?? 99);
      if (tierDiff !== 0) return tierDiff;
      const valA = a.netWorth?.valid ? a.netWorth.value : Number.POSITIVE_INFINITY;
      const valB = b.netWorth?.valid ? b.netWorth.value : Number.POSITIVE_INFINITY;
      if (valA !== valB) return valA - valB;
      return a.id - b.id;
    }

    if (sortBy === 'networth-asc' || sortBy === 'networth-desc') {
      const validA = Boolean(a.netWorth?.valid);
      const validB = Boolean(b.netWorth?.valid);
      if (validA !== validB) return validA ? -1 : 1; // Invalid/missing always at the end
      if (validA && validB && a.netWorth.value !== b.netWorth.value) {
        return sortBy === 'networth-asc'
          ? a.netWorth.value - b.netWorth.value
          : b.netWorth.value - a.netWorth.value;
      }
      return a.id - b.id;
    }

    if (sortBy === 'country') {
      const cmp = a.country.localeCompare(b.country);
      return cmp !== 0 ? cmp : a.name.localeCompare(b.name);
    }

    if (sortBy === 'name') {
      const cmp = a.name.localeCompare(b.name);
      return cmp !== 0 ? cmp : a.id - b.id;
    }

    if (sortBy === 'age') {
      const ageA = Number(a.age);
      const ageB = Number(b.age);
      const validA = Number.isFinite(ageA);
      const validB = Number.isFinite(ageB);
      if (validA !== validB) return validA ? -1 : 1;
      if (validA && validB && ageA !== ageB) return ageA - ageB;
      return a.id - b.id;
    }

    return a.id - b.id;
  });
}
