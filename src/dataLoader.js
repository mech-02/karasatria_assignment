import { validateDataset } from './dataValidator.js';

export async function fetchDirectoryData(sheetId, range, accessToken, signal) {
  if (!accessToken) throw new Error('Authorise Google Sheets access to load the directory.');
  if (!sheetId || !range) throw new Error('The spreadsheet ID and range must be configured.');
  const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(sheetId)}/values/${encodeURIComponent(range)}?valueRenderOption=FORMATTED_VALUE`;
  const response = await fetch(url, {
    headers: { Authorization: `Bearer ${accessToken}` }, cache: 'no-store', signal,
  });
  if (!response.ok) {
    const messages = {
      401: 'Your Google authorisation has expired. Authorise access again.',
      403: 'Google denied access. Ask the owner to share the sheet with your selected Google account. The project must also have the Sheets API enabled.',
      404: 'The sheet is unavailable to this account. Check sharing permissions and the spreadsheet ID.',
      429: 'Google is receiving too many requests. Please try again shortly.',
    };
    const error = new Error(messages[response.status] || `Unable to read the sheet (HTTP ${response.status}).`);
    error.status = response.status;
    throw error;
  }
  const { values = [] } = await response.json();
  if (!values.length) return { records: [], warnings: [] };
  const headers = values[0].map(value => String(value).replace(/^\uFEFF/, '').trim());
  const rows = values.slice(1).filter(row => row.some(value => String(value).trim()))
    .map(row => Object.fromEntries(headers.map((header, i) => [header, String(row[i] ?? '').trim()])));
  return validateDataset(headers, rows);
}
