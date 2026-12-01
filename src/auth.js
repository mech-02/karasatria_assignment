/**
 * Google Identity Services (GIS) browser sign-in module.
 *
 * Security notes:
 * - Uses only the public OAuth Web Client ID (no client secret, no service account).
 * - Requests read-only Sheets access separately, on a user gesture.
 * - Decodes ID token claims strictly for UI display (name/photo), not server-verified auth.
 * - Never persists raw ID tokens in localStorage and never logs tokens.
 */

export function isPlaceholderClientId(clientId) {
  return !clientId || clientId.includes('YOUR_GOOGLE_CLIENT_ID');
}

export const SHEETS_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly';

/**
 * Decodes the JWT payload segment for display purposes only.
 * Returns null if malformed.
 */
function decodeJwtPayloadForDisplay(jwt) {
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return null;
    const base64Url = parts[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonString = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => `%${`00${c.charCodeAt(0).toString(16)}`.slice(-2)}`)
        .join('')
    );
    const payload = JSON.parse(jsonString);
    return {
      name: payload.name || payload.email || 'Google User',
      email: payload.email || '',
      picture: payload.picture || '',
    };
  } catch {
    return null;
  }
}

export class GoogleAuthManager {
  constructor({ clientId, onSignIn, onSignOut, onError, onAuthorized, onExpired }) {
    this.clientId = clientId;
    this.onSignIn = onSignIn;
    this.onSignOut = onSignOut;
    this.onError = onError;
    this.currentUser = null;
    this.initialized = false;
    this.onAuthorized = onAuthorized;
    this.onExpired = onExpired;
    this.accessToken = null;
    this.expiresAt = 0;
    this.expiryTimer = null;
    this.authorizationVersion = 0;
    this.authorizing = false;
  }

  init(buttonContainer) {
    if (isPlaceholderClientId(this.clientId)) {
      this.onError?.(
        'Google OAuth Client ID is not configured yet. Update GOOGLE_CLIENT_ID in src/config.js.'
      );
      return;
    }

    const tryInit = (attemptsLeft = 25) => {
      if (window.google?.accounts?.id) {
        if (!this.initialized) {
          window.google.accounts.id.initialize({
            client_id: this.clientId,
            callback: (response) => this.handleCredentialResponse(response),
            ux_mode: 'popup',
          });
          this.initialized = true;
        }

        buttonContainer.innerHTML = '';
        window.google.accounts.id.renderButton(buttonContainer, {
          type: 'standard',
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'pill',
          logo_alignment: 'left',
        });
        return;
      }

      if (attemptsLeft > 0) {
        setTimeout(() => tryInit(attemptsLeft - 1), 200);
      } else {
        this.onError?.(
          'Google Identity Services script failed to load. Check your network connection or content blockers.'
        );
      }
    };

    tryInit();
  }

  handleCredentialResponse(response) {
    if (!response || !response.credential) {
      this.onError?.('Sign-in did not return a valid credential.');
      return;
    }

    // Decode display claims only; do not store or log the raw credential token
    const displayProfile = decodeJwtPayloadForDisplay(response.credential);
    if (!displayProfile) {
      this.onError?.('Unable to read profile details from Google sign-in.');
      return;
    }

    this.clearAccess();
    this.currentUser = displayProfile;
    this.onSignIn?.(displayProfile);
  }

  signOut() {
    this.clearAccess();
    this.currentUser = null;
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect();
    }
    this.onSignOut?.();
  }

  clearAccess() {
    this.authorizationVersion += 1;
    this.authorizing = false;
    clearTimeout(this.expiryTimer);
    this.accessToken = null;
    this.expiresAt = 0;
  }

  getAccessToken() {
    return this.accessToken && Date.now() < this.expiresAt ? this.accessToken : null;
  }

  authorize() {
    if (!this.currentUser || this.authorizing) return;
    if (!window.google?.accounts?.oauth2) {
      this.onError?.('Google authorisation is unavailable. Reload the page and try again.');
      return;
    }
    this.clearAccess();
    this.authorizing = true;
    const version = this.authorizationVersion;
    const client = window.google.accounts.oauth2.initTokenClient({
      client_id: this.clientId,
      scope: SHEETS_SCOPE,
      include_granted_scopes: false,
      hint: this.currentUser.email,
      callback: response => {
        if (version !== this.authorizationVersion || !this.currentUser) return;
        this.authorizing = false;
        if (response.error || !response.access_token ||
            !window.google.accounts.oauth2.hasGrantedAllScopes(response, SHEETS_SCOPE)) {
          this.onError?.('Read-only Sheets access was not granted. You can try again.');
          return;
        }
        const lifetime = Number(response.expires_in);
        if (!Number.isFinite(lifetime) || lifetime <= 0) {
          this.onError?.('Google returned an invalid expiry. Please authorise again.');
          return;
        }
        this.accessToken = response.access_token;
        this.expiresAt = Date.now() + Math.max(0, lifetime * 1000 - 30000);
        this.expiryTimer = setTimeout(() => {
          this.clearAccess();
          this.onExpired?.();
        }, Math.max(0, this.expiresAt - Date.now()));
        this.onAuthorized?.();
      },
      error_callback: () => {
        if (version !== this.authorizationVersion) return;
        this.authorizing = false;
        this.onError?.('The Google authorisation window was closed or blocked. Please try again.');
      },
    });
    client.requestAccessToken({ prompt: '' });
  }
}
