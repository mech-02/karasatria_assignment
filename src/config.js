/**
 * Public frontend configuration.
 *
 * These values are public identifiers (not secrets).
 * Do not add client secrets, service-account keys, or private credentials here.
 */
export const CONFIG = {
  // Google Cloud OAuth 2.0 Web Client ID
  GOOGLE_CLIENT_ID: '901535248681-mstm1vj6cvb5dl4otldut1rl9l0si1ln.apps.googleusercontent.com',

  SPREADSHEET_ID: '1nYhLsDc8djAdo9p9g6GBprPbgDJtW6c-Oau9RLHIq6Q',
  SHEET_RANGE: "'Data Template'!A:F",

  // Expected number of people in the assignment dataset
  EXPECTED_RECORD_COUNT: 200,
};
