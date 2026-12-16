import vi from './locales/vi.js';

const SUPPORTED_LANGS = new Set(['vi', 'en', 'ja', 'ko']);
const LOADERS = {
  en: () => import('./locales/en.js'),
  ja: () => import('./locales/ja.js'),
  ko: () => import('./locales/ko.js')
};

class I18nManager {
  constructor() {
    this.dictionaries = { vi };
    this._loading = new Map();
    let savedLang = 'vi';
    try {
      savedLang = localStorage.getItem('3d2048_lang') || 'vi';
    } catch {}
    this.currentLang = SUPPORTED_LANGS.has(savedLang) ? savedLang : 'vi';
    if (this.currentLang !== 'vi') {
      this._ensureLoaded(this.currentLang).then(() => {
        if (typeof document !== 'undefined') this.applyToDOM();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang: this.currentLang } }));
        }
      }).catch(() => {});
    }
  }

  getLanguage() {
    return this.currentLang;
  }

  async _ensureLoaded(lang) {
    if (this.dictionaries[lang]) return this.dictionaries[lang];
    const loader = LOADERS[lang];
    if (!loader) return this.dictionaries.vi;
    if (!this._loading.has(lang)) {
      const promise = loader()
        .then((mod) => {
          const dict = mod.default || mod;
          this.dictionaries[lang] = dict;
          this._loading.delete(lang);
          return dict;
        })
        .catch((err) => {
          this._loading.delete(lang);
          console.warn(`Failed to load locale ${lang}:`, err);
          return this.dictionaries.vi;
        });
      this._loading.set(lang, promise);
    }
    return this._loading.get(lang);
  }

  t(key, fallback = '') {
    const dict = this.dictionaries[this.currentLang] || this.dictionaries.vi;
    if (dict && dict[key] !== undefined) return dict[key];
    if (this.dictionaries.vi && this.dictionaries.vi[key] !== undefined) return this.dictionaries.vi[key];
    return fallback || key;
  }

  async setLanguage(lang) {
    if (!SUPPORTED_LANGS.has(lang)) return;
    this.currentLang = lang;
    try {
      localStorage.setItem('3d2048_lang', lang);
    } catch {}

    await this._ensureLoaded(lang);
    if (this.currentLang !== lang) return;

    if (typeof document !== 'undefined') this.applyToDOM();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('languageChanged', { detail: { lang } }));
    }
  }

  applyToDOM() {
    document.querySelectorAll('[data-i18n-html]').forEach((el) => {
      const val = this.t(el.getAttribute('data-i18n-html'));
      if (val) el.innerHTML = val;
    });

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const val = this.t(el.getAttribute('data-i18n'));
      if (!val) return;
      const isInteractive = el.tagName === 'BUTTON' || el.classList.contains('glass-btn') || el.classList.contains('dpad-layer-btn');
      const textSpan = el.querySelector('.btn-text');
      if (textSpan) {
        textSpan.textContent = val;
      } else if (isInteractive && el.querySelector('span')) {
        el.querySelector('span').textContent = val;
      } else if (el.querySelector('svg')) {
        let updated = false;
        el.childNodes.forEach((n) => {
          if (n.nodeType === Node.TEXT_NODE && n.textContent.trim().length > 0) {
            n.textContent = ' ' + val;
            updated = true;
          }
        });
        if (!updated) {
          const span = document.createElement('span');
          span.textContent = ' ' + val;
          el.appendChild(span);
        }
      } else {
        el.textContent = val;
      }
    });

    document.querySelectorAll('[data-i18n-title]').forEach((el) => {
      const val = this.t(el.getAttribute('data-i18n-title'));
      if (val) el.title = val;
    });

    document.querySelectorAll('optgroup[data-i18n-label]').forEach((el) => {
      const val = this.t(el.getAttribute('data-i18n-label'));
      if (val) el.label = val;
    });

    document.documentElement.lang = this.currentLang;
  }
}

export const i18n = new I18nManager();
export const t = (key, fallback) => i18n.t(key, fallback);
export const setLanguage = (lang) => i18n.setLanguage(lang);
export const getCurrentLanguage = () => i18n.getLanguage();
