const THEME_STORAGE_KEY = 'kasatria_theme';
const APPEARANCE_STORAGE_KEY = 'kasatria_appearance';

export const DEFAULT_APPEARANCE = {
  accent: '#38bdf8',
  bgStyle: 'default', // 'default' | 'slate' | 'midnight'
};

export function getInitialTheme() {
  try {
    const saved = localStorage.getItem(THEME_STORAGE_KEY);
    if (saved === 'light' || saved === 'dark') {
      return saved;
    }
  } catch {
    // Ignore storage access errors
  }

  if (
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(prefers-color-scheme: light)').matches
  ) {
    return 'light';
  }
  return 'dark';
}

export function applyTheme(theme) {
  const normalized = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', normalized);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, normalized);
  } catch {
    // Ignore storage access errors
  }
  return normalized;
}

export function getSavedAppearance() {
  try {
    const raw = localStorage.getItem(APPEARANCE_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        accent: parsed.accent || DEFAULT_APPEARANCE.accent,
        bgStyle: parsed.bgStyle || DEFAULT_APPEARANCE.bgStyle,
      };
    }
  } catch {
    // Ignore storage access errors
  }
  return { ...DEFAULT_APPEARANCE };
}

export function applyAppearance(appearance) {
  const next = {
    accent: appearance?.accent || DEFAULT_APPEARANCE.accent,
    bgStyle: appearance?.bgStyle || DEFAULT_APPEARANCE.bgStyle,
  };
  document.documentElement.style.setProperty('--ui-accent', next.accent);
  document.documentElement.setAttribute('data-bg-style', next.bgStyle);
  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage access errors
  }
  return next;
}

export function resetAppearance() {
  return applyAppearance(DEFAULT_APPEARANCE);
}
