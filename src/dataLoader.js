import { parseCsv } from './csvParser.js';
import { validateDataset } from './dataValidator.js';

/**
 * Checks whether the configured CSV URL is still a placeholder.
 */
export function isPlaceholderCsvUrl(url) {
  return !url || url.includes('YOUR_PUBLISHED_GOOGLE_SHEET_CSV_URL');
}

/**
 * Fetches and parses the live published Google Sheet CSV.
 * Never silently falls back to sample data on failure.
 */
export async function fetchDirectoryData(csvUrl) {
  if (isPlaceholderCsvUrl(csvUrl)) {
    throw new Error(
      'Published Google Sheet CSV URL is not configured yet. Update PUBLISHED_CSV_URL in src/config.js.'
    );
  }

  // Append a cache-busting query parameter so "Refresh data" bypasses browser HTTP cache
  // without adding custom request headers that could trigger a CORS preflight.
  const separator = csvUrl.includes('?') ? '&' : '?';
  const requestUrl = `${csvUrl}${separator}_ts=${Date.now()}`;

  const response = await fetch(requestUrl, {
    method: 'GET',
    mode: 'cors',
    cache: 'no-store',
  });

  if (!response.ok) {
    throw new Error(`Failed to fetch directory CSV (HTTP ${response.status}).`);
  }

  const csvText = await response.text();
  const { headers, rows } = parseCsv(csvText);

  if (headers.length === 0 || rows.length === 0) {
    return {
      records: [],
      warnings: ['The published Google Sheet returned no data rows.'],
    };
  }

  return validateDataset(headers, rows);
}
