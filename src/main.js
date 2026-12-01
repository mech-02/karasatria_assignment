import './styles.css';
import { CONFIG } from './config.js';
import { GoogleAuthManager } from './auth.js';
import { fetchDirectoryData } from './dataLoader.js';
import { DirectorySceneManager } from './sceneManager.js';
import { FALLBACK_AVATAR_SVG } from './cardFactory.js';
import {
  getInitialTheme,
  applyTheme,
  getSavedAppearance,
  applyAppearance,
  resetAppearance,
} from './themeAndAppearance.js';

const authScreen = document.getElementById('auth-screen');
const googleBtnSlot = document.getElementById('google-signin-button');
const authErrorEl = document.getElementById('auth-error');
const directoryShell = document.getElementById('directory-shell');

const userAvatarEl = document.getElementById('user-avatar');
const userNameEl = document.getElementById('user-name');
const signOutBtn = document.getElementById('sign-out-btn');

const recordCountBadge = document.getElementById('record-count-badge');
const statusBanner = document.getElementById('status-banner');
const statusMessageEl = document.getElementById('status-message');
const retryFetchBtn = document.getElementById('retry-fetch-btn');
const loadingOverlay = document.getElementById('loading-overlay');

const sceneContainer = document.getElementById('scene-container');
const layoutButtons = Array.from(document.querySelectorAll('.layout-btn'));
const sortSelect = document.getElementById('sort-select');
const refreshDataBtn = document.getElementById('refresh-data-btn');
const resetViewBtn = document.getElementById('reset-view-btn');

const searchInput = document.getElementById('search-input');
const searchCountEl = document.getElementById('search-count');
const clearSearchBtn = document.getElementById('clear-search-btn');
const focusMatchBtn = document.getElementById('focus-match-btn');
const authorizeBtn = document.getElementById('authorize-btn');

const themeToggleBtn = document.getElementById('theme-toggle-btn');
const appearanceToggleBtn = document.getElementById('appearance-toggle-btn');
const appearancePanel = document.getElementById('appearance-panel');
const accentSwatches = Array.from(document.querySelectorAll('.swatch'));
const bgPresetBtns = Array.from(document.querySelectorAll('[data-bg]'));
const resetAppearanceBtn = document.getElementById('reset-appearance-btn');

const profileModal = document.getElementById('profile-modal');
const modalCard = document.getElementById('modal-card');
const modalCloseBtn = document.getElementById('modal-close-btn');
const modalPhoto = document.getElementById('modal-photo');
const modalPersonName = document.getElementById('modal-person-name');
const modalCountry = document.getElementById('modal-country');
const modalAge = document.getElementById('modal-age');
const modalInterest = document.getElementById('modal-interest');
const modalNetWorth = document.getElementById('modal-networth');

let sceneManager = null;
let lastFocusedElement = null;
let loadController = null;
let currentTheme = applyTheme(getInitialTheme());
let currentAppearance = applyAppearance(getSavedAppearance());

function syncThemeButton() {
  const isLight = currentTheme === 'light';
  themeToggleBtn.textContent = isLight ? 'Dark theme' : 'Light theme';
  themeToggleBtn.setAttribute('aria-pressed', String(isLight));
}

function syncAppearanceUI() {
  accentSwatches.forEach((btn) => {
    btn.classList.toggle('is-selected', btn.dataset.accent === currentAppearance.accent);
  });
  bgPresetBtns.forEach((btn) => {
    btn.classList.toggle('is-active', btn.dataset.bg === currentAppearance.bgStyle);
  });
}

syncThemeButton();
syncAppearanceUI();

function showStatus(message, { isError = false, showRetry = false } = {}) {
  statusMessageEl.textContent = message;
  statusBanner.classList.toggle('is-error', isError);
  retryFetchBtn.hidden = !showRetry;
  statusBanner.hidden = false;
}

function hideStatus() {
  statusBanner.hidden = true;
  retryFetchBtn.hidden = true;
}

function openProfileModal(record, triggerElement, cssObject) {
  lastFocusedElement = triggerElement || document.activeElement;
  sceneManager?.focusOnCard(cssObject);
  modalCard.className = `modal-card tier-${record.tier}`;
  modalPersonName.textContent = record.name;
  modalCountry.textContent = record.country;
  modalAge.textContent = record.age === 'N/A' ? 'Age: N/A' : `${record.age} yrs`;
  modalInterest.textContent = record.interest;
  modalNetWorth.textContent = record.formattedNetWorth;

  modalPhoto.alt = `${record.name} photo`;
  modalPhoto.src = record.photoUrl || FALLBACK_AVATAR_SVG;
  modalPhoto.onerror = () => {
    if (modalPhoto.src !== FALLBACK_AVATAR_SVG) {
      modalPhoto.src = FALLBACK_AVATAR_SVG;
    }
  };

  profileModal.hidden = false;
  modalCloseBtn.focus();
}

function closeProfileModal() {
  if (profileModal.hidden) return;
  profileModal.hidden = true;
  if (lastFocusedElement && typeof lastFocusedElement.focus === 'function') {
    lastFocusedElement.focus();
  }
}

modalCloseBtn.addEventListener('click', closeProfileModal);
profileModal.addEventListener('click', (event) => {
  if (event.target === profileModal) {
    closeProfileModal();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') {
    if (!profileModal.hidden) {
      closeProfileModal();
    } else if (!appearancePanel.hidden) {
      appearancePanel.hidden = true;
      appearanceToggleBtn.setAttribute('aria-expanded', 'false');
    }
  }
});

function setActiveLayoutButton(layoutName) {
  layoutButtons.forEach((btn) => {
    const isMatch = btn.dataset.layout === layoutName;
    btn.classList.toggle('is-active', isMatch);
    btn.setAttribute('aria-pressed', String(isMatch));
  });
}

function updateSearchUI() {
  if (!sceneManager) return;
  const query = searchInput.value;
  const result = sceneManager.applySearchHighlight(query);
  clearSearchBtn.hidden = !result.active;
  focusMatchBtn.hidden = !result.active || !result.matches;
  searchCountEl.textContent = result.active
    ? `${result.matches} of ${result.total} matches`
    : '';
}

async function loadLiveDirectory() {
  const token = authManager.getAccessToken();
  if (!token) {
    clearPrivateData();
    authorizeBtn.hidden = false;
    showStatus('Authorise read-only Google Sheets access to load the directory.');
    return;
  }
  loadController?.abort();
  const controller = new AbortController();
  loadController = controller;
  closeProfileModal();
  sceneManager.clearCards();
  recordCountBadge.textContent = '';
  hideStatus();
  loadingOverlay.hidden = false;
  refreshDataBtn.disabled = true;

  try {
    const { records, warnings } = await fetchDirectoryData(CONFIG.SPREADSHEET_ID, CONFIG.SHEET_RANGE, token, controller.signal);
    if (controller.signal.aborted || loadController !== controller || !authManager.getAccessToken()) return;
    authorizeBtn.hidden = true;
    recordCountBadge.textContent = `${records.length} people`;

    if (records.length === 0) {
      sceneManager.clearCards();
      showStatus('The Google Sheet is currently empty.', {
        isError: false,
        showRetry: true,
      });
      return;
    }

    sceneManager.setRecords(records);
    updateSearchUI();

    if (records.length !== CONFIG.EXPECTED_RECORD_COUNT) {
      showStatus(
        `Loaded ${records.length} records (expected ${CONFIG.EXPECTED_RECORD_COUNT}). All loaded records are displayed.`,
        { isError: false, showRetry: false }
      );
    } else if (warnings.length > 0) {
      showStatus(
        `Loaded ${records.length} records with ${warnings.length} data warning(s).`,
        { isError: false, showRetry: false }
      );
    }
  } catch (error) {
    if (controller.signal.aborted || loadController !== controller) return;
    clearPrivateData();
    if (error.status === 401) authManager.clearAccess();
    authorizeBtn.hidden = false;
    showStatus(error.message || 'Unable to load directory data.', {
      isError: true,
      showRetry: true,
    });
  } finally {
    if (loadController === controller) {
      loadingOverlay.hidden = true;
      refreshDataBtn.disabled = false;
    }
  }
}

function clearPrivateData() {
  loadController?.abort();
  loadController = null;
  closeProfileModal();
  lastFocusedElement = null;
  modalPhoto.removeAttribute('src');
  modalPhoto.alt = '';
  [modalPersonName, modalCountry, modalAge, modalInterest, modalNetWorth].forEach(el => { el.textContent = ''; });
  sceneManager?.clearCards();
  recordCountBadge.textContent = '';
  searchInput.value = '';
  searchCountEl.textContent = '';
  clearSearchBtn.hidden = true;
  focusMatchBtn.hidden = true;
  loadingOverlay.hidden = true;
  refreshDataBtn.disabled = false;
}

function showDirectoryForUser(user) {
  clearPrivateData();
  authErrorEl.hidden = true;
  authScreen.hidden = true;
  directoryShell.hidden = false;

  userNameEl.textContent = user.name;
  if (user.picture) {
    userAvatarEl.src = user.picture;
    userAvatarEl.hidden = false;
  } else {
    userAvatarEl.hidden = true;
  }

  if (!sceneManager) {
    sceneManager = new DirectorySceneManager(sceneContainer, openProfileModal);
  } else {
    sceneManager.handleResize();
  }

  loadLiveDirectory();
}

function showSignInGate() {
  clearPrivateData();
  hideStatus();
  appearancePanel.hidden = true;
  appearanceToggleBtn.setAttribute('aria-expanded', 'false');
  directoryShell.hidden = true;
  authScreen.hidden = false;
  userNameEl.textContent = '';
  userAvatarEl.hidden = true;
  userAvatarEl.removeAttribute('src');
  searchInput.value = '';
  if (sceneManager) {
    sceneManager.clearCards();
  }
}

const authManager = new GoogleAuthManager({
  clientId: CONFIG.GOOGLE_CLIENT_ID,
  onSignIn: showDirectoryForUser,
  onSignOut: showSignInGate,
  onAuthorized: loadLiveDirectory,
  onExpired: () => {
    clearPrivateData();
    authorizeBtn.hidden = false;
    showStatus('Your Google authorisation expired. Authorise sheet access again.');
  },
  onError: (message) => {
    if (!directoryShell.hidden) {
      showStatus(message, { isError: true });
      return;
    }
    authErrorEl.textContent = message;
    authErrorEl.hidden = false;
  },
});

authManager.init(googleBtnSlot);

authorizeBtn.addEventListener('click', () => {
  clearPrivateData();
  showStatus('Complete the Google permission window to read the sheet.');
  authManager.authorize();
});
focusMatchBtn.addEventListener('click', () => {
  const query = searchInput.value.trim().toLowerCase();
  const match = sceneManager?.cards.find(card => card.record.name.toLowerCase().includes(query));
  if (match) sceneManager.focusOnCard(match.cssObject);
});

sortSelect.addEventListener('change', () => {
  sceneManager?.setSortMode(sortSelect.value);
});

signOutBtn.addEventListener('click', () => authManager.signOut());
refreshDataBtn.addEventListener('click', loadLiveDirectory);
retryFetchBtn.addEventListener('click', loadLiveDirectory);
resetViewBtn.addEventListener('click', () => sceneManager?.resetView());

layoutButtons.forEach((btn) => {
  btn.addEventListener('click', () => {
    const layoutName = btn.dataset.layout;
    setActiveLayoutButton(layoutName);
    sceneManager?.transformTo(layoutName);
  });
});

searchInput.addEventListener('input', updateSearchUI);
clearSearchBtn.addEventListener('click', () => {
  searchInput.value = '';
  updateSearchUI();
  searchInput.focus();
});

themeToggleBtn.addEventListener('click', () => {
  currentTheme = applyTheme(currentTheme === 'light' ? 'dark' : 'light');
  syncThemeButton();
});

appearanceToggleBtn.addEventListener('click', () => {
  const nextHidden = !appearancePanel.hidden;
  appearancePanel.hidden = nextHidden;
  appearanceToggleBtn.setAttribute('aria-expanded', String(!nextHidden));
});

accentSwatches.forEach((swatch) => {
  swatch.addEventListener('click', () => {
    currentAppearance = applyAppearance({
      ...currentAppearance,
      accent: swatch.dataset.accent,
    });
    syncAppearanceUI();
  });
});

bgPresetBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    currentAppearance = applyAppearance({
      ...currentAppearance,
      bgStyle: btn.dataset.bg,
    });
    syncAppearanceUI();
  });
});

resetAppearanceBtn.addEventListener('click', () => {
  currentAppearance = resetAppearance();
  syncAppearanceUI();
});
