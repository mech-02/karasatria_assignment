/**
 * Google Identity Services (GIS) browser sign-in module.
 *
 * Security notes:
 * - Uses only the public OAuth Web Client ID (no client secret, no service account).
 * - Requests no Drive or Sheets OAuth scopes.
 * - Decodes ID token claims strictly for UI display (name/photo), not server-verified auth.
 * - Never persists raw ID tokens in localStorage and never logs tokens.
 */

export function isPlaceholderClientId(clientId) {
  return !clientId || clientId.includes('YOUR_GOOGLE_CLIENT_ID');
}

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
  constructor({ clientId, onSignIn, onSignOut, onError }) {
    this.clientId = clientId;
    this.onSignIn = onSignIn;
    this.onSignOut = onSignOut;
    this.onError = onError;
    this.currentUser = null;
    this.initialized = false;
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

    this.currentUser = displayProfile;
    this.onSignIn?.(displayProfile);
  }

  signOut() {
    this.currentUser = null;
    if (window.google?.accounts?.id) {
      window.google.accounts.id.disableAutoSelect();
    }
    this.onSignOut?.();
  }
}
