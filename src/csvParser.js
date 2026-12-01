/**
 * RFC 4180-compatible CSV parser.
 * - Strips UTF-8 BOM if present.
 * - Supports quoted fields containing commas, newlines, and escaped quotes ("").
 * - Trims whitespace from column headers.
 */
export function parseCsv(csvText) {
  if (typeof csvText !== 'string') {
    throw new Error('CSV input must be a string.');
  }

  // Remove UTF-8 BOM if present
  const cleanText = csvText.replace(/^\uFEFF/, '');
  if (!cleanText.trim()) {
    return { headers: [], rows: [] };
  }

  const records = [];
  let currentField = '';
  let currentRow = [];
  let inQuotes = false;

  for (let i = 0; i < cleanText.length; i += 1) {
    const char = cleanText[i];
    const nextChar = cleanText[i + 1];

    if (inQuotes) {
      if (char === '"' && nextChar === '"') {
        currentField += '"';
        i += 1; // Skip escaped quote
      } else if (char === '"') {
        inQuotes = false;
      } else {
        currentField += char;
      }
    } else if (char === '"') {
      inQuotes = true;
    } else if (char === ',') {
      currentRow.push(currentField);
      currentField = '';
    } else if (char === '\r' && nextChar === '\n') {
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (char === '\n' || char === '\r') {
      currentRow.push(currentField);
      records.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += char;
    }
  }

  // Push final field/row if not trailing newline
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    records.push(currentRow);
  }

  // Filter out completely blank trailing lines
  const nonEmptyRecords = records.filter((row) =>
    row.some((cell) => cell.trim() !== '')
  );

  if (nonEmptyRecords.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmptyRecords[0].map((header) => header.trim());
  const rows = nonEmptyRecords.slice(1).map((values) => {
    const rowObj = {};
    headers.forEach((header, idx) => {
      rowObj[header] = values[idx] !== undefined ? values[idx].trim() : '';
    });
    return rowObj;
  });

  return { headers, rows };
}
