/* ===== Estado global de interface (tema + sidebar + cookies + filtros) =====
   Porta o useUiStore e o useFiltersStore do React.
   Chaves de persistência: "fl-ui" e "fl-filters". */
(function (global) {
  const STORAGE_KEY = 'fl-ui';
  const FILTERS_KEY = 'fl-filters';

  const DEFAULTS = {
    darkMode: false,
    sidebarCollapsed: false,
    sidebarMobileOpen: false,
    cookiesAccepted: false,
    showCookieBanner: false,
  };

  let state = Object.assign({}, DEFAULTS);
  const listeners = new Set();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        state = Object.assign({}, DEFAULTS, {
          darkMode: !!p.darkMode,
          sidebarCollapsed: !!p.sidebarCollapsed,
          cookiesAccepted: !!p.cookiesAccepted,
        });
      }
    } catch (_) {}
  }

  function persist() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          darkMode: state.darkMode,
          sidebarCollapsed: state.sidebarCollapsed,
          cookiesAccepted: state.cookiesAccepted,
        })
      );
    } catch (_) {}
  }

  function set(patch) {
    state = Object.assign({}, state, patch);
    persist();
    Array.from(listeners).forEach((cb) => cb(state));
  }

  function get() {
    return state;
  }

  function subscribe(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  function applyTheme() {
    const root = document.documentElement;
    if (state.darkMode) root.classList.add('dark');
    else root.classList.remove('dark');
  }

  function toggleDarkMode() {
    set({ darkMode: !state.darkMode });
    applyTheme();
  }
  function setDarkMode(val) {
    set({ darkMode: val });
    applyTheme();
  }
  function toggleSidebar() {
    set({ sidebarCollapsed: !state.sidebarCollapsed });
  }
  function toggleSidebarMobile(val) {
    set({ sidebarMobileOpen: val !== undefined ? val : !state.sidebarMobileOpen });
  }
  function acceptCookies() {
    set({ cookiesAccepted: true, showCookieBanner: false });
  }
  function declineCookies() {
    set({ cookiesAccepted: false, showCookieBanner: false });
  }
  function openCookieBanner() {
    set({ showCookieBanner: true });
  }
  function closeCookieBanner() {
    set({ showCookieBanner: false });
  }

  function notify(message, type, duration) {
    if (global.UIToast) global.UIToast(message, type, duration);
    else console.log('[notify]', message);
  }

  load();
  applyTheme();

  global.UIState = {
    get,
    set,
    subscribe,
    applyTheme,
    toggleDarkMode,
    setDarkMode,
    toggleSidebar,
    toggleSidebarMobile,
    acceptCookies,
    declineCookies,
    openCookieBanner,
    closeCookieBanner,
    notify,
    notifySuccess: (m) => notify(m, 'success'),
    notifyError: (m) => notify(m, 'error'),
    notifyWarning: (m) => notify(m, 'warning'),
  };

  // ==========================================================================
  // Filtros — porta o useFiltersStore. Chave "fl-filters".
  // A busca não é persistida (só tipo, situação e período), igual ao React.
  // ==========================================================================

  const FILTER_DEFAULTS = { search: '', kind: 'todos', state: 'todos', period: 'mes' };
  let filters = Object.assign({}, FILTER_DEFAULTS);
  const filterListeners = new Set();

  try {
    const raw = localStorage.getItem(FILTERS_KEY);
    if (raw) {
      const p = JSON.parse(raw) || {};
      filters = Object.assign({}, FILTER_DEFAULTS, {
        kind: p.kind || FILTER_DEFAULTS.kind,
        state: p.state || FILTER_DEFAULTS.state,
        period: p.period || FILTER_DEFAULTS.period,
      });
    }
  } catch (_) {}

  function filtersPersist() {
    try {
      localStorage.setItem(
        FILTERS_KEY,
        JSON.stringify({ kind: filters.kind, state: filters.state, period: filters.period })
      );
    } catch (_) {}
  }

  function filtersSet(patch) {
    filters = Object.assign({}, filters, patch);
    filtersPersist();
    Array.from(filterListeners).forEach((cb) => cb(filters));
  }

  global.Filters = {
    get: () => filters,
    subscribe(cb) {
      filterListeners.add(cb);
      return () => filterListeners.delete(cb);
    },
    setSearch: (value) => filtersSet({ search: value }),
    setKind: (value) => filtersSet({ kind: value }),
    setState: (value) => filtersSet({ state: value }),
    setPeriod: (value) => filtersSet({ period: value }),
    clear: () => filtersSet({ search: '', kind: 'todos', state: 'todos' }),
    /** Quantos filtros da listagem estão ativos. */
    activeCount: () =>
      [filters.search !== '', filters.kind !== 'todos', filters.state !== 'todos'].filter(Boolean).length,
  };
})(window);
