import { afterEach, describe, it, expect, vi } from 'vitest';
import { fetchDirectoryData } from '../src/dataLoader.js';
import { GoogleAuthManager, SHEETS_SCOPE } from '../src/auth.js';

afterEach(() => { vi.unstubAllGlobals(); vi.useRealTimers(); });

describe('private Sheets loader', () => {
  it('never sends an unauthenticated request', async () => {
    const fetch = vi.fn(); vi.stubGlobal('fetch', fetch);
    await expect(fetchDirectoryData('id', 'A:F', null)).rejects.toThrow('Authorise');
    expect(fetch).not.toHaveBeenCalled();
  });
  it('uses only the Google API and a header token, and trims headers', async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => ({ values: [
      ['\uFEFFName', 'Photo', 'Age', 'Country', 'Interest', ' Net Worth '],
      ['Example', 'https://example.com/photo.jpg', 25, 'MY', 'Reading', '$251,260.80'],
    ] }) });
    vi.stubGlobal('fetch', fetch);
    const result = await fetchDirectoryData('id', "'Data Template'!A:F", 'test-token');
    expect(result.records[0].name).toBe('Example');
    expect(result.records[0].tier).toBe('green');
    const [url, options] = fetch.mock.calls[0];
    expect(url.startsWith('https://sheets.googleapis.com/')).toBe(true);
    expect(url).not.toContain('test-token');
    expect(options.headers.Authorization).toBe('Bearer test-token');
    expect(options.cache).toBe('no-store');
  });
  for (const status of [401, 403, 404]) it(`fails closed for ${status}`, async () => {
    const fetch = vi.fn().mockResolvedValue({ ok: false, status });
    vi.stubGlobal('fetch', fetch);
    await expect(fetchDirectoryData('id', 'A:F', 'test-token')).rejects.toMatchObject({ status });
    expect(fetch).toHaveBeenCalledTimes(1);
  });
});

describe('in-memory OAuth lifecycle', () => {
  function setup() {
    let callbacks;
    const onAuthorized = vi.fn(), onExpired = vi.fn(), onSignOut = vi.fn(), onError = vi.fn();
    vi.stubGlobal('window', { google: { accounts: {
      id: { disableAutoSelect: vi.fn() },
      oauth2: {
        initTokenClient: vi.fn(config => { callbacks = config; return { requestAccessToken: vi.fn() }; }),
        hasGrantedAllScopes: response => response.scope === SHEETS_SCOPE,
      },
    } } });
    const manager = new GoogleAuthManager({ clientId: 'public-client-id', onAuthorized, onExpired, onSignOut, onError });
    manager.currentUser = { email: 'test@example.com' };
    manager.authorize();
    return { manager, callbacks, onAuthorized, onExpired, onSignOut, onError };
  }
  const response = { access_token: 'temporary-test-token', scope: SHEETS_SCOPE, expires_in: 3600 };
  it('expires credentials and requests clearing of private data', () => {
    vi.useFakeTimers();
    const { manager, callbacks, onExpired } = setup();
    callbacks.callback(response);
    expect(manager.getAccessToken()).toBe(response.access_token);
    vi.advanceTimersByTime(3600000);
    expect(manager.getAccessToken()).toBeNull();
    expect(onExpired).toHaveBeenCalledOnce();
  });
  it('ignores authorisation that finishes after sign-out', () => {
    const { manager, callbacks, onAuthorized, onSignOut } = setup();
    manager.signOut();
    callbacks.callback(response);
    expect(manager.getAccessToken()).toBeNull();
    expect(onAuthorized).not.toHaveBeenCalled();
    expect(onSignOut).toHaveBeenCalledOnce();
  });
  it('handles denial and popup cancellation without granting access', () => {
    const { manager, callbacks, onError } = setup();
    callbacks.callback({ error: 'access_denied' });
    callbacks.error_callback({ type: 'popup_closed' });
    expect(manager.getAccessToken()).toBeNull();
    expect(onError).toHaveBeenCalledTimes(2);
  });
});
