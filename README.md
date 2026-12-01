# Kasatria 3D People Directory

A frontend-only assignment built with HTML, CSS, JavaScript, Vite, Three.js CSS3DRenderer and Google Identity Services. Google Sheets remains the editing interface. There is no custom backend or .env file.

Adapted from the Three.js [periodic table example](https://threejs.org/examples/#css3d_periodictable) (MIT License, Three.js authors).

## Run locally

```sh
npm ci
npm run dev -- --host localhost --port 5173 --strictPort
npm test
npm run build
```

Public configuration in `src/config.js` contains the OAuth client ID, spreadsheet ID and worksheet range. These identifiers are not secrets. Never add a client secret or service-account key. Vercel builds with `npm run build` and serves `dist`.

## Private sheet setup

1. Set the spreadsheet's General access to **Restricted**.
2. Keep the owner and `lisa@kasatria.com` (Editor). Give other approved reviewers Viewer access.
3. If the sheet was published, separately choose **File > Share > Publish to web > Stop publishing**. Restricting sharing alone does not disable publication.
4. Remove any other public copies or previously bundled dataset. Copies already downloaded by others cannot be recalled.

The code uses only the authenticated Sheets API, with no CSV or sample-data fallback. The website shell remains public. Google checks the OAuth user's spreadsheet permissions when responding to each API request; hiding the interface or checking email in JavaScript is not the security boundary. Approved viewers can still copy information they can see. Photo URLs point to the supplied external image host and are not made private by sheet restrictions.

## Google Cloud setup

Use the existing OAuth project and web client:

- Enable the **Google Sheets API**.
- Register the authorised JavaScript origins `http://localhost:5173` and `https://karasatria-assignment.vercel.app`.
- Configure branding, support email and the OAuth audience.
- In Testing mode, add each reviewer as an OAuth test user as well as sharing the sheet with their Google account. These are separate requirements.
- Configure `https://www.googleapis.com/auth/spreadsheets.readonly` as a requested scope.

The page first offers Google sign-in for identity display. The separate **Authorise sheet access** button requests a short-lived access token from a user gesture. Google returns a consent/account-selection window. If a different account is selected there, Google enforces that account's permissions; the sign-in profile alone does not grant sheet access.

The read-only scope is sensitive and its Google consent description covers spreadsheets the user can access, not just this assignment. The implementation requests only the configured sheet and never writes to it. A narrower `drive.file` approach requires a per-file authorisation/selection flow and also grants write capability for selected files; this version chooses explicit read-only access. Public rollout may require OAuth verification. Testing-mode restrictions and Workspace administrator policy can prevent reviewers from authorising. Never promise a warning-free public rollout without checking the actual Google configuration.

Access tokens remain in memory and expire early with a reauthorisation prompt. They are never logged, placed in URLs or stored in localStorage. Only non-sensitive theme preferences persist. Sign-out aborts pending data requests and clears tokens, card data, search and profile details. Late OAuth callbacks are ignored. Google grants are not revoked by ordinary sign-out; users can revoke them through their Google Account permissions. The app uses `cache: 'no-store'` for data and has no service worker/offline data cache.

References: [Google browser token flow](https://developers.google.com/identity/oauth2/web/guides/use-token-model), [Sheets scopes](https://developers.google.com/workspace/sheets/api/scopes).

## Layouts and interaction

- Table: 20 columns by 10 rows for 200 records.
- Sphere: spherical arrangement.
- Helix: two strands offset by half a turn.
- Grid: 5 columns by 4 rows by 10 depth layers.
- Refresh loads current sheet values without a deployment. Keep the assignment at 200 records for the expected dimensions.
- Initial load, layout changes, resizing and Reset view fit the rotated card bounds to the actual scene viewport with padding. Grid uses an angled view to show depth.
- Search preserves every card and highlights matches. **Focus match** brings the first match into view.
- Existing themes, sorting, appearance options and details remain available.

## Colour assumption

Red below $100,000; orange from $100,000 through $200,000 inclusive; green above $200,000. The brief leaves equality unclear. Invalid net worth remains explicitly invalid and uses a grey card.

## Verification

`npm test` covers parsing and validation, layout dimensions and both helix strands, projection of all card corners at desktop/tablet/mobile/short-landscape aspect ratios, authenticated-only loading, API failures, OAuth expiry and late callbacks after sign-out. `npm run build` verifies the production bundle.

Manual checks are also necessary: actual Google authorisation, an account without sheet access, stopped public publishing, reviewer access, browser resizing, search focus and sign-out. Passing unit tests does not prove Google Cloud or sheet permissions are configured. Do not include the supplied CSV or private profile records in the repository/build.
