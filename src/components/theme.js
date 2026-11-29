import { createIcons } from './icons.js';
import { showToast } from './feedback.js';

const THEME_STORAGE_KEY = 'pockit_theme_mode';
const themeButtons = ['theme-toggle-auth', 'theme-toggle-app'];

function renderThemeControls(theme) {
  const nextTheme = theme === 'dark' ? 'light' : 'dark';
  const label = `Switch to ${nextTheme} mode`;

  themeButtons.forEach(id => {
    const button = document.getElementById(id);
    if (!button) return;
    button.setAttribute('aria-label', label);
    button.setAttribute('title', label);
    button.setAttribute('aria-pressed', String(theme === 'dark'));
    button.innerHTML = `<i data-lucide="${theme === 'dark' ? 'sun' : 'moon'}" class="w-4 h-4"></i>`;
  });
  createIcons();
}

function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', theme === 'dark' ? '#0b1120' : '#f8fafc');
  renderThemeControls(theme);
}

export function initializeTheme() {
  let savedTheme;
  try {
    savedTheme = window.localStorage.getItem(THEME_STORAGE_KEY);
  } catch (error) {
    console.error('Could not read the saved Pockit theme:', error);
    showToast('Theme preference could not be read; using light mode.', 'warning');
  }
  const theme = savedTheme === 'dark' ? 'dark' : 'light';
  applyTheme(theme);

  themeButtons.forEach(id => {
    document.getElementById(id)?.addEventListener('click', () => {
      const nextTheme = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      applyTheme(nextTheme);
      try {
        window.localStorage.setItem(THEME_STORAGE_KEY, nextTheme);
      } catch (error) {
        console.error('Could not save the Pockit theme preference:', error);
        showToast('Theme changed, but the preference could not be saved.', 'error');
      }
      window.dispatchEvent(new CustomEvent('pockit-theme-change', { detail: { theme: nextTheme } }));
    });
  });
}
