# Kasatria 3D People Directory

Frontend-only interactive 3D people directory built with **HTML, CSS, JavaScript, Vite, Three.js (`CSS3DRenderer` & `CSS3DObject`), Google Identity Services, and Google Sheets**.

Adapted from the Three.js [`css3d_periodictable`](https://threejs.org/examples/#css3d_periodictable) example (MIT License — Copyright © 2010-2024 three.js authors).

---

## 1. Local Setup

1. Install dependencies:
   ```bash
   npm install
   ```
2. Update public identifiers in [`src/config.js`](src/config.js):
   - `GOOGLE_CLIENT_ID`: Your Google Cloud OAuth 2.0 Web Client ID.
   - `PUBLISHED_CSV_URL`: Your Google Sheet's published CSV URL.
3. Start the local dev server:
   ```bash
   npm run dev
   ```
   Vite defaults to `http://localhost:5173`.
4. Run unit tests:
   ```bash
   npm test
   ```
5. Build for production:
   ```bash
   npm run build
   ```
   Static output is generated in `dist/`.

---

## 2. Google Sheets Setup & Publishing

1. **Ownership & Editor Access**:
   - You remain the Sheet owner.
   - Share the Sheet with `lisa@kasatria.com` as **Editor**.
   - Other visitors should only have read-only access.
2. **"Anyone with the link: Viewer" vs "Publish to web"**:
   - **Share → Anyone with the link: Viewer** lets people open the Google Sheets UI in read-only mode (and they can still copy/download the spreadsheet data).
   - **File → Share → Publish to web** creates a public static/CSV endpoint (`.../pub?gid=...&single=true&output=csv`) that the browser can `fetch()` directly without OAuth credentials or a backend.
   - Both settings allow public viewers to view/copy/download the data, even though they cannot edit your original sheet.
3. **Publishing Steps** (after confirming the dataset may be publicly readable):
   - Open your Google Sheet → **File → Share → Publish to web**.
   - Choose the specific worksheet/tab (not "Entire Document") and select **Comma-separated values (.csv)**.
   - Click **Publish** and copy the generated `.csv` URL into `CONFIG.PUBLISHED_CSV_URL` in [`src/config.js`](src/config.js).
4. **Refresh Behaviour**:
   - The app includes a **Refresh data** button that re-fetches the published CSV URL without requiring a website redeployment.
   - Note: Google's "Publish to web" cache can take a few minutes to reflect recent edits made in Google Sheets.

---

## 3. Google Sign-In Setup (Google Identity Services)

1. Go to [Google Cloud Console](https://console.cloud.google.com/) and create (or select) a project.
2. Configure the **OAuth consent screen** (External, app name, support email).
   - No Drive or Sheets scopes are needed — only basic sign-in (`openid`, `profile`, `email` handled automatically by GIS).
3. Go to **APIs & Services → Credentials → Create Credentials → OAuth client ID**.
   - Application type: **Web application**.
   - Under **Authorised JavaScript origins**, add:
     - `http://localhost:5173` (local Vite dev server)
     - Your final static hosting URL (e.g. `https://your-site.pages.dev` or `https://your-user.github.io`)
   - Leave **Authorised redirect URIs** empty (popup flow uses a JavaScript callback).
4. Copy the **Client ID** (not any client secret) into `CONFIG.GOOGLE_CLIENT_ID` in [`src/config.js`](src/config.js).

---

## 4. Documented Assumptions

### Net Worth Colour Boundaries
The assignment specifies:
- **Red**: below `$100,000` (`value < 100000`)
- **Orange**: `$100,000` through `$200,000`
- **Green**: above `$200,000` (`value > 200000`)

**Assumption**: Equality at both thresholds (`$100,000.00` and `$200,000.00`) is included in the **Orange** tier (`100000 <= value <= 200000`). Invalid or missing net worth values are never silently converted to `0`; they are flagged and rendered with a neutral grey fallback.

---

## 5. Security Limitation (Public Data Tradeoff)

- This application displays **publicly readable** Google Sheets data.
- The browser Google Sign-In screen is a **sign-in experience, not a security boundary**:
  - Decoded JWT claims are used solely for displaying the visitor's name and photo.
  - Raw ID tokens are never stored in `localStorage` and never logged.
  - A visitor could bypass the UI or fetch the published CSV URL directly.
- **If private data or enforced access control becomes necessary**, this frontend-only architecture must be replaced with a backend or authenticated API that verifies Google ID tokens server-side and enforces authorisation before returning data.

---

## 6. Static Hosting & Deployment

The production build (`npm run build`) outputs pure static files (`dist/`), compatible with free static hosting plans (no backend functions required):
- **Cloudflare Pages** / **Netlify** / **Vercel** (Hobby/Free static plan):
  - Build command: `npm run build`
  - Output directory: `dist`
- **GitHub Pages**:
  - If deploying to a project subpath (`https://<user>.github.io/<repo>/`), set `base: '/<repo>/'` in `vite.config.js` before building.

After deploying, add the final hosting origin (e.g. `https://your-app.netlify.app`) to **Authorised JavaScript origins** in Google Cloud Console so Google Sign-In works on the live URL.
