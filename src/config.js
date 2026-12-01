/**
 * Public frontend configuration.
 *
 * These values are public identifiers (not secrets).
 * Do not add client secrets, service-account keys, or private credentials here.
 */
export const CONFIG = {
  // Google Cloud OAuth 2.0 Web Client ID
  GOOGLE_CLIENT_ID: '901535248681-mstm1vj6cvb5dl4otldut1rl9l0si1ln.apps.googleusercontent.com',

  // Google Sheet "Publish to web" CSV URL (tab: Data Template)
  PUBLISHED_CSV_URL:
    'https://docs.google.com/spreadsheets/d/e/2PACX-1vSP9SBOxyLYOhcUzz1Kzcjqp26rl7Oq92fBqbcMjtuGtU2V8ILBz6Kw89j5rEClVtndtBG_np3GEewp/pub?gid=937782655&single=true&output=csv',

  // Expected number of people in the assignment dataset
  EXPECTED_RECORD_COUNT: 200,
};
