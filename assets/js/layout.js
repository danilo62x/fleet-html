/* ===== Layout do Rodagem (três shells) + biblioteca de componentes =====
   Shell PUBLIC (navbar + rodapé) para o site, shell APP (sidebar + topbar) para
   as páginas app-*.html e shell BLANK (autenticação / 404). A escolha vem de
   <body data-shell>. Expõe os helpers UI.* e liga os handlers de tema, idioma,
   menus, abas e diálogos.

   Os diálogos que aparecem em mais de uma página (abastecimento, viagem, ordem
   de serviço e vínculo de motorista) moram aqui, porque as regras que eles
   aplicam — hodômetro que não anda para trás, checklist de chegada completo,
   vínculo exclusivo — precisam ser as mesmas em todas as telas. */
(function (global) {
  const SHELL = (document.body.getAttribute('data-shell') || 'public').toLowerCase();
  const BASE_TITLE = 'Rodagem — Gestão de frota';

  function t(key, opts) {
    return global.I18n ? global.I18n.t(key, opts) : key;
  }
  function tArr(key) {
    return global.I18n ? global.I18n.tArr(key) : [];
  }
  function lang() {
    return global.I18n ? global.I18n.getLang() : 'pt-BR';
  }

  const F = global.Format;
  const Q = global.Query;
  const fmt = (v) => F.formatCurrency(v, lang());
  const fmtCompact = (v) => F.formatCompact(v, lang());
  const fmtNumber = (v) => F.formatNumber(v, lang());
  const fmtDate = (v) => F.formatDate(v, lang());
  const fmtDateTime = (v) => F.formatDateTime(v, lang());
  const fmtTime = (v) => F.formatTime(v, lang());
  const km = (v) => Q.formatKm(v, lang());
  const liters = (v) => Q.formatLiters(v, lang());
  const kmL = (v) => Q.formatKmL(v, lang());
  const perKm = (v) => Q.formatPerKm(v, lang());

  const LANGS = global.I18n ? global.I18n.LANGUAGES : [{ code: 'pt-BR', flag: '🇧🇷', label: 'Português' }];

  /** Escapa um valor usado dentro de um atributo ou de um nó de texto. */
  function esc(value) {
    return String(value == null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /** Título do documento: "<página> · Rodagem — Gestão de frota". */
  function setTitle(title) {
    document.title = title ? `${title} · ${BASE_TITLE}` : BASE_TITLE;
  }

  // Carrega os scripts compartilhados uma única vez (pwa).
  (function loadScriptsOnce() {
    ['assets/js/pwa.js'].forEach((src) => {
      if (!document.querySelector(`script[src="${src}"]`)) {
        const sc = document.createElement('script');
        sc.src = src;
        document.head.appendChild(sc);
      }
    });
  })();

  const control =
    'focus-ring w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body placeholder:text-muted';

  // ============================================================
  // Helpers de renderização compartilhados
  // ============================================================
  function langMenu() {
    return LANGS.map(
      (l) =>
        `<button type="button" class="flex w-full items-center gap-2 px-4 py-2 text-sm hover:bg-gray-50 dark:hover:bg-gray-800 ${
          l.code === lang() ? 'font-medium text-brand-600' : 'text-body'
        }" data-action="set-lang" data-lang="${l.code}"><span>${l.flag}</span> ${l.label}${
          l.code === lang() ? icon('check', { size: 14, className: 'ml-auto' }) : ''
        }</button>`
    ).join('');
  }

  function langDropdown(id) {
    return (
      `<div class="relative" id="${id}"><button type="button" data-action="toggle-lang" data-menu="#${id}-menu" aria-label="Language" class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-base hover:bg-gray-50 dark:hover:bg-gray-800">${
        (LANGS.find((l) => l.code === lang()) || LANGS[0]).flag
      }</button><div id="${id}-menu" class="surface-card absolute right-0 mt-3 w-44 rounded-xl border py-1 shadow-theme-lg hidden z-50">${langMenu()}</div></div>`
    );
  }

  // ---- Badge — porta o React Badge ----
  const BADGE_SOFT = {
    brand: 'bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400',
    success: 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500',
    warning: 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500',
    error: 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500',
    gray: 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300',
  };
  const BADGE_SOLID = {
    brand: 'bg-brand-500 text-white',
    success: 'bg-success-500 text-white',
    warning: 'bg-warning-500 text-white',
    error: 'bg-error-500 text-white',
    gray: 'bg-gray-500 text-white',
  };
  const BADGE_DOT = {
    brand: 'bg-brand-500',
    success: 'bg-success-500',
    warning: 'bg-warning-500',
    error: 'bg-error-500',
    gray: 'bg-gray-400',
  };
  // badge(label, color, opts) — opts: { variant:'soft'|'solid', dot:bool, icon:name }
  function badge(label, color, opts) {
    color = color || 'brand';
    opts = opts || {};
    const solid = opts.variant === 'solid';
    const styles = solid ? BADGE_SOLID[color] || BADGE_SOLID.brand : BADGE_SOFT[color] || BADGE_SOFT.brand;
    const dot = opts.dot
      ? `<span class="h-1.5 w-1.5 shrink-0 rounded-full ${solid ? 'bg-white' : BADGE_DOT[color] || BADGE_DOT.gray}"></span>`
      : '';
    const ic = opts.icon ? icon(opts.icon, { size: 12, strokeWidth: 2.2 }) : '';
    return `<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${styles}">${dot}${ic}${label}</span>`;
  }

  // ---- StatusPill — porta o React StatusPill ----
  const STATE_COLOR = { ativo: 'success', manutencao: 'warning', parado: 'gray', vendido: 'error' };
  const KIND_ICON = { leve: 'car', utilitario: 'van', caminhao: 'truck', onibus: 'bus' };
  const ORDER_COLOR = { aberta: 'warning', 'em-execucao': 'brand', concluida: 'success' };
  const ORDER_ICON = { aberta: 'clock', 'em-execucao': 'wrench', concluida: 'check-circle' };
  const FINE_COLOR = { aberta: 'warning', paga: 'success', recorrida: 'brand', vencida: 'error' };
  const SEVERITY_COLOR = { vencido: 'error', critico: 'warning', atencao: 'gray' };

  function vehicleStatePill(state) {
    return badge(t('states.' + state), STATE_COLOR[state] || 'gray', { dot: true });
  }
  function kindBadge(kind) {
    return badge(t(`kinds.${kind}.name`), 'gray', { icon: KIND_ICON[kind] });
  }
  function orderStatusPill(status) {
    return badge(t('orderStatuses.' + status), ORDER_COLOR[status] || 'gray', { icon: ORDER_ICON[status] });
  }
  function fineStatusPill(status) {
    return badge(t('fineStatuses.' + status), FINE_COLOR[status] || 'gray', { dot: true });
  }
  function tripStatusPill(status) {
    return badge(t('tripStatuses.' + status), status === 'em-curso' ? 'brand' : 'success', {
      icon: status === 'em-curso' ? 'route' : 'check-circle',
    });
  }
  function severityPill(severity) {
    return badge(t('severities.' + severity), SEVERITY_COLOR[severity] || 'gray', { dot: true });
  }

  /**
   * Pontuação da CNH. Acima do limite o motorista aparece marcado — o número vem
   * da soma das multas não recorridas, nunca de um campo gravado.
   */
  function pointsBadge(points) {
    const limit = Q.POINTS_LIMIT;
    const critical = points > limit;
    const tone = critical
      ? 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500'
      : points >= limit / 2
        ? 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500'
        : 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
    return (
      `<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${tone}"${
        critical ? ` title="${esc(t('drivers.pointsOver', { limit }))}"` : ''
      }>` +
      (critical ? icon('alert-triangle', { size: 12, strokeWidth: 2.2 }) : '') +
      `${t('drivers.pointsValue', { count: points })}</span>`
    );
  }

  // ---- Avatar — porta o React Avatar ----
  const AVATAR_SIZE = {
    xs: 'h-7 w-7 text-[10px]',
    sm: 'h-9 w-9 text-xs',
    md: 'h-11 w-11 text-sm',
    lg: 'h-14 w-14 text-base',
    xl: 'h-16 w-16 text-lg',
  };
  function initialsOf(name) {
    if (!name) return '?';
    return String(name)
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((p) => (p[0] || '').toUpperCase())
      .join('');
  }
  function avatar(src, name, size) {
    const cls = AVATAR_SIZE[size || 'md'];
    const inner = src
      ? `<img src="${esc(src)}" alt="${esc(name || '')}" loading="lazy" class="rounded-full object-cover ${cls}"/>`
      : `<span class="flex items-center justify-center rounded-full bg-brand-500 font-bold text-white ${cls}">${esc(
          initialsOf(name)
        )}</span>`;
    return `<span class="relative inline-flex shrink-0">${inner}</span>`;
  }

  // ---- KpiCard — porta o React KpiCard ----
  const KPI_BG = {
    brand: 'bg-brand-50 dark:bg-brand-500/15',
    success: 'bg-success-50 dark:bg-success-500/15',
    warning: 'bg-warning-50 dark:bg-warning-500/15',
    error: 'bg-error-50 dark:bg-error-500/15',
    info: 'bg-blue-light-50 dark:bg-blue-light-500/15',
  };
  const KPI_COLOR = {
    brand: 'text-brand-500',
    success: 'text-success-600',
    warning: 'text-warning-600',
    error: 'text-error-500',
    info: 'text-blue-light-500',
  };
  // kpiCard(o) — o: { title, value, icon, accent, hint, trend, trendValue }
  function kpiCard(o) {
    const accent = o.accent || 'brand';
    const up = o.trend === 'up';
    const trend = o.trend
      ? `<span class="inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${
          up
            ? 'bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500'
            : 'bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500'
        }">${icon(up ? 'arrow-up' : 'arrow-down', { size: 12, strokeWidth: 2.5 })}${o.trendValue || ''}</span>`
      : '';
    return (
      `<div class="surface-card rounded-2xl border border-themed p-5 shadow-theme-sm md:p-6">` +
      `<div class="flex items-start justify-between gap-3">` +
      `<div class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl ${KPI_BG[accent]}">${icon(o.icon, {
        size: 22,
        className: KPI_COLOR[accent],
      })}</div>` +
      trend +
      `</div>` +
      `<div class="mt-5 min-w-0"><span class="text-sm text-muted">${o.title}</span>` +
      `<h4 class="mt-2 text-title-sm font-bold break-words text-heading">${o.value}</h4>` +
      (o.hint ? `<p class="mt-1 text-xs text-muted">${o.hint}</p>` : '') +
      `</div></div>`
    );
  }

  function emptyState(o) {
    o = o || {};
    return (
      `<div class="flex flex-col items-center justify-center py-16 text-center">` +
      `<span class="flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">${icon(
        o.icon || 'package',
        { size: 28 }
      )}</span>` +
      `<h3 class="mt-5 text-lg font-semibold text-heading">${o.title || ''}</h3>` +
      (o.description ? `<p class="mt-2 max-w-sm text-sm text-muted">${o.description}</p>` : '') +
      (o.action ? `<div class="mt-6">${o.action}</div>` : '') +
      `</div>`
    );
  }

  function breadcrumb(items) {
    const lis = items
      .map((item, i) => {
        const last = i === items.length - 1;
        const ic = item.icon ? icon(item.icon, { size: 15 }) : '';
        const content =
          item.href && !last
            ? `<a href="${item.href}" class="inline-flex items-center gap-1.5 text-muted transition hover:text-brand-600 dark:hover:text-brand-400">${ic}${esc(
                item.label
              )}</a>`
            : `<span ${last ? 'aria-current="page"' : ''} class="inline-flex items-center gap-1.5 ${
                last ? 'font-medium text-heading' : 'text-muted'
              }">${ic}${esc(item.label)}</span>`;
        const sep = !last ? icon('chevron-right', { size: 14, className: 'text-gray-400' }) : '';
        return `<li class="flex items-center gap-1.5">${content}${sep}</li>`;
      })
      .join('');
    return `<nav aria-label="Breadcrumb"><ol class="flex flex-wrap items-center gap-1.5 text-sm">${lis}</ol></nav>`;
  }

  function pageHeader(o) {
    return (
      `<div class="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">` +
      `<div class="min-w-0">` +
      (o.crumbs && o.crumbs.length ? `<div class="mb-2">${breadcrumb(o.crumbs)}</div>` : '') +
      `<h1 class="text-2xl font-bold text-heading">${esc(o.title)}</h1>` +
      (o.subtitle ? `<p class="mt-1 text-sm text-muted">${esc(o.subtitle)}</p>` : '') +
      `</div>` +
      (o.action ? `<div class="shrink-0">${o.action}</div>` : '') +
      `</div>`
    );
  }

  // switchToggle(checked, attrs, size)
  function switchToggle(checked, attrs, size) {
    const sizeClass = size === 'sm' ? 'h-5 w-9' : 'h-6 w-11';
    const thumbSize = size === 'sm' ? 'h-4 w-4' : 'h-5 w-5';
    const activeTranslate = size === 'sm' ? 'translate-x-4' : 'translate-x-5';
    return (
      `<button type="button" role="switch" aria-checked="${!!checked}" ${attrs || ''} class="relative inline-flex shrink-0 items-center rounded-full transition ${sizeClass} ${
        checked ? 'bg-brand-500' : 'bg-gray-200 dark:bg-gray-700'
      }"><span class="inline-block transform rounded-full bg-white shadow-theme-xs transition ${thumbSize} ${
        checked ? activeTranslate : 'translate-x-1'
      }"></span></button>`
    );
  }

  // ---- FilterBar — porta o React FilterBar / FilterSelect ----
  function filterSelect(o) {
    const opts = o.options
      .map(
        (op) =>
          `<option value="${esc(op.value)}" ${String(op.value) === String(o.value) ? 'selected' : ''}>${esc(
            op.label
          )}</option>`
      )
      .join('');
    // `min-w-0` nos dois níveis: sem isso uma opção comprida (a placa mais o
    // modelo do veículo) estica o select e estoura a largura da tela no celular.
    return (
      `<label class="flex min-w-0 items-center gap-2 text-sm text-muted">` +
      (o.label ? `<span class="whitespace-nowrap">${o.label}</span>` : '') +
      `<select data-filter="${o.name}" class="focus-ring min-w-0 max-w-full rounded-lg border border-themed bg-transparent px-3 py-2 text-sm text-body">${opts}</select></label>`
    );
  }

  function filterBar(o) {
    o = o || {};
    const search = o.search
      ? `<div class="relative w-full lg:max-w-xs"><span class="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-muted">${icon(
          'search',
          { size: 16 }
        )}</span><input data-filter-search value="${esc(o.searchValue || '')}" placeholder="${esc(
          o.searchPlaceholder || ''
        )}" class="focus-ring w-full rounded-lg border border-themed bg-transparent py-2 pr-3 pl-9 text-sm text-body"/></div>`
      : '';
    return (
      `<div class="surface-card mb-5 flex flex-col gap-3 rounded-xl border p-4 lg:flex-row lg:items-center">` +
      search +
      (o.children ? `<div class="flex flex-wrap items-center gap-3">${o.children}</div>` : '') +
      (o.action ? `<div class="lg:ml-auto">${o.action}</div>` : '') +
      `</div>`
    );
  }

  /**
   * Abas — porta o React Tabs. Todos os painéis são renderizados e o clique só
   * troca qual fica visível; assim nenhuma aba precisa ser redesenhada.
   */
  function tabs(items, active) {
    active = active || 0;
    const heads = items
      .map(
        (it, i) =>
          `<button type="button" role="tab" aria-selected="${i === active}" data-tab="${i}" class="-mb-px inline-flex items-center gap-2 whitespace-nowrap border-b-2 px-4 py-2.5 text-sm font-medium transition ${
            i === active
              ? 'border-brand-500 text-brand-600 dark:text-brand-400'
              : 'border-transparent text-muted hover:border-gray-300 hover:text-body dark:hover:border-gray-700'
          }">${it.icon ? icon(it.icon, { size: 16 }) : ''}${it.label}</button>`
      )
      .join('');
    const panels = items
      .map(
        (it, i) =>
          `<div data-tab-panel="${i}" role="tabpanel" class="pt-5 text-sm text-body ${i === active ? '' : 'hidden'}">${
            it.content
          }</div>`
      )
      .join('');
    return (
      `<div data-tabs><div class="flex gap-1 overflow-x-auto border-b border-themed no-scrollbar" role="tablist">${heads}</div>` +
      panels +
      `</div>`
    );
  }

  // ---- ApexCharts — porta o React ApexChart (mesmos padrões de tema) ----
  function chart(el, o) {
    if (typeof global.ApexCharts === 'undefined' || !el) return null;
    const dark = UIState.get().darkMode;
    const fg = dark ? '#98a2b3' : '#667085';
    const grid = dark ? '#1f2937' : '#e4e7ec';
    const options = o.options || {};
    // As opções da página entram primeiro e os blocos calculados por cima: assim
    // um `chart: { stacked: true }` da página não apaga o `toolbar: { show:false }`
    // daqui — era o que fazia a barra de ferramentas cobrir a legenda.
    const merged = Object.assign({}, options, {
      chart: Object.assign(
        {
          type: o.type,
          height: o.height || 300,
          width: o.width || '100%',
          fontFamily: 'Outfit, sans-serif',
          foreColor: fg,
          toolbar: { show: false },
          zoom: { enabled: false },
        },
        options.chart
      ),
      series: o.series,
      colors: options.colors || ['#465fff', '#12b76a', '#f79009', '#f04438', '#0ba5ec'],
      grid: Object.assign({ borderColor: grid, strokeDashArray: 4 }, options.grid),
      tooltip: Object.assign({ theme: dark ? 'dark' : 'light' }, options.tooltip),
      legend: Object.assign({ labels: { colors: fg } }, options.legend),
      dataLabels: Object.assign({ enabled: false }, options.dataLabels),
      stroke: Object.assign({ curve: 'smooth', width: 2 }, options.stroke),
    });
    delete merged.type;
    const instance = new global.ApexCharts(el, merged);
    instance.render();
    return instance;
  }

  /**
   * Custo por categoria mês a mês, com a linha de custo por km sobreposta. Os
   * dois vêm da mesma `costBreakdown()` que alimenta o KPI — as leituras nunca
   * divergem. Mês sem quilometragem entra como `null` (lacuna na linha), não
   * como zero: zero diria "custou nada por km", e não é isso que aconteceu.
   */
  function costChart(el, points, opts) {
    opts = opts || {};
    const showPerKm = opts.showPerKm !== false;
    const categories = points.map((p) => p.label);

    const series = [
      { name: t('metrics.maintenance'), type: 'column', data: points.map((p) => Math.round(p.maintenance)) },
      { name: t('metrics.fuel'), type: 'column', data: points.map((p) => Math.round(p.fuel)) },
      { name: t('metrics.fines'), type: 'column', data: points.map((p) => Math.round(p.fines)) },
    ];

    if (showPerKm) {
      series.push({
        name: t('metrics.costPerKm'),
        type: 'line',
        data: points.map((p) => (p.perKm === null ? null : Math.round(p.perKm * 100) / 100)),
      });
    }

    const moneyAxis = {
      seriesName: t('metrics.maintenance'),
      labels: { formatter: (v) => fmtCompact(Math.round(v)) },
    };

    return chart(el, {
      type: 'line',
      height: opts.height || 320,
      series,
      options: {
        colors: ['#465fff', '#12b76a', '#f04438', '#f79009'],
        chart: { stacked: true, type: 'line' },
        stroke: { width: showPerKm ? [0, 0, 0, 3] : [0, 0, 0], curve: 'smooth' },
        plotOptions: { bar: { borderRadius: 4, columnWidth: '55%' } },
        xaxis: { categories },
        yaxis: showPerKm
          ? [
              moneyAxis,
              Object.assign({}, moneyAxis, { show: false }),
              Object.assign({}, moneyAxis, { show: false }),
              {
                opposite: true,
                seriesName: t('metrics.costPerKm'),
                labels: { formatter: (v) => fmt(v) },
              },
            ]
          : [moneyAxis, Object.assign({}, moneyAxis, { show: false }), Object.assign({}, moneyAxis, { show: false })],
        legend: { show: true, position: 'top', horizontalAlign: 'right' },
        tooltip: { shared: true, intersect: false, y: { formatter: (v) => (v === null ? '—' : fmt(v)) } },
      },
    });
  }

  // ============================================================
  // Componentes de domínio (fl)
  // ============================================================

  const PENDING_ICON = {
    preventiva: 'wrench',
    cnh: 'id-card',
    seguro: 'shield',
    licenciamento: 'file-text',
  };

  const TONE = {
    error: 'bg-error-50 text-error-500 dark:bg-error-500/15',
    warning: 'bg-warning-50 text-warning-600 dark:bg-warning-500/15',
    gray: 'bg-gray-100 text-gray-500 dark:bg-gray-800 dark:text-gray-300',
    brand: 'bg-brand-50 text-brand-500 dark:bg-brand-500/15',
    success: 'bg-success-50 text-success-600 dark:bg-success-500/15',
  };

  /**
   * O texto do alerta diz QUAL das duas condições disparou e quanto falta. Uma
   * preventiva pode vencer por km, por data, ou pelas duas — e cada uma vira uma
   * frase própria.
   */
  function pendingReasons(p) {
    const out = [];
    if (p.reasons.indexOf('km') !== -1 && p.kmLeft !== null) {
      out.push(p.kmLeft < 0 ? t('alerts.kmOverdue', { count: -p.kmLeft }) : t('alerts.kmLeft', { count: p.kmLeft }));
    }
    if (p.reasons.indexOf('date') !== -1 && p.daysLeft !== null) {
      out.push(
        p.daysLeft < 0
          ? t('alerts.daysOverdue', { count: -p.daysLeft })
          : p.daysLeft === 0
            ? t('alerts.today')
            : t('alerts.daysLeft', { count: p.daysLeft })
      );
    }
    return out;
  }

  function pendingTitle(p) {
    if (p.kind === 'preventiva' && p.itemKey) {
      return t('alerts.kinds.preventivaItem', { item: t('maintenanceItems.' + p.itemKey) });
    }
    return t('alerts.kinds.' + p.kind);
  }

  /** Linha compacta — usada no sino de notificações. */
  function pendingLine(p) {
    const tone = TONE[SEVERITY_COLOR[p.severity]];
    return (
      `<div class="flex items-start gap-3">` +
      `<span class="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${tone}">${icon(
        PENDING_ICON[p.kind],
        { size: 16 }
      )}</span>` +
      `<div class="min-w-0 flex-1"><p class="truncate text-sm font-medium text-heading">${esc(pendingTitle(p))}</p>` +
      `<p class="truncate text-xs text-muted">${esc(p.subject)} · ${esc(pendingReasons(p).join(' · '))}</p></div></div>`
    );
  }

  /** Linha do painel de pendências, com a gravidade e o atalho para o veículo. */
  function pendingRow(p, href) {
    const tone = TONE[SEVERITY_COLOR[p.severity]];
    const body =
      `<div class="flex items-start gap-3">` +
      `<span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${tone}">${icon(
        PENDING_ICON[p.kind],
        { size: 18 }
      )}</span>` +
      `<div class="min-w-0 flex-1"><div class="flex flex-wrap items-center gap-2">` +
      `<p class="min-w-0 truncate text-sm font-medium text-heading">${esc(pendingTitle(p))}</p>${severityPill(
        p.severity
      )}</div>` +
      `<p class="mt-0.5 truncate text-xs text-muted">${esc(p.subject)}</p>` +
      `<p class="mt-1 text-xs font-medium text-body">${esc(pendingReasons(p).join(' · '))}</p></div>` +
      (href ? icon('chevron-right', { size: 16, className: 'mt-1 shrink-0 text-gray-400' }) : '') +
      `</div>`;

    if (!href) return `<div class="rounded-xl border border-themed p-3">${body}</div>`;
    return `<a href="${esc(href)}" class="block rounded-xl border border-themed p-3 transition hover:border-brand-300">${body}</a>`;
  }

  /**
   * Situação do plano preventivo do veículo. As duas condições aparecem sempre —
   * a que disparou fica marcada, com quanto falta (ou quanto passou).
   */
  function serviceAlert(service, due) {
    if (!service) {
      return (
        `<div class="flex items-start gap-3 rounded-xl border border-dashed border-themed p-4">` +
        icon('info', { size: 18, className: 'mt-0.5 shrink-0 text-gray-400' }) +
        `<p class="text-sm text-muted">${t('maintenance.noPlan')}</p></div>`
      );
    }

    const tone = due.overdue
      ? 'border-error-200 bg-error-50/70 dark:border-error-500/30 dark:bg-error-500/10'
      : due.due
        ? 'border-warning-200 bg-warning-50/70 dark:border-warning-500/30 dark:bg-warning-500/10'
        : 'border-themed';
    const ic = due.overdue ? 'alert-triangle' : due.due ? 'clock' : 'check-circle';
    const iconTone = due.overdue ? 'text-error-500' : due.due ? 'text-warning-600' : 'text-success-600';
    const kmFired = due.reasons.indexOf('km') !== -1;
    const dateFired = due.reasons.indexOf('date') !== -1;

    const kmLeftLine =
      due.kmLeft !== null
        ? `<dd class="mt-0.5 text-xs ${
            due.kmLeft < 0 ? 'text-error-500' : kmFired ? 'text-warning-600' : 'text-muted'
          }">${
            due.kmLeft < 0 ? t('alerts.kmOverdue', { count: -due.kmLeft }) : t('alerts.kmLeft', { count: due.kmLeft })
          }</dd>`
        : '';

    const daysLeftLine =
      due.daysLeft !== null
        ? `<dd class="mt-0.5 text-xs ${
            due.daysLeft < 0 ? 'text-error-500' : dateFired ? 'text-warning-600' : 'text-muted'
          }">${
            due.daysLeft < 0
              ? t('alerts.daysOverdue', { count: -due.daysLeft })
              : due.daysLeft === 0
                ? t('alerts.today')
                : t('alerts.daysLeft', { count: due.daysLeft })
          }</dd>`
        : '';

    return (
      `<div class="rounded-xl border p-4 ${tone}"><div class="flex items-start gap-3">` +
      icon(ic, { size: 20, className: `mt-0.5 shrink-0 ${iconTone}` }) +
      `<div class="min-w-0 flex-1">` +
      `<p class="text-sm font-semibold text-heading">${
        due.overdue ? t('maintenance.planOverdue') : due.due ? t('maintenance.planDue') : t('maintenance.planOk')
      }</p>` +
      `<p class="mt-0.5 text-xs text-muted">${t('maintenance.planItem', {
        item: t('maintenanceItems.' + service.item),
      })}</p>` +
      `<dl class="mt-3 grid gap-3 sm:grid-cols-2">` +
      `<div class="min-w-0 rounded-lg border px-3 py-2 ${
        kmFired ? 'border-warning-300 dark:border-warning-500/40' : 'border-themed'
      }">` +
      `<dt class="flex items-center gap-1.5 text-xs text-muted">${icon('gauge', { size: 13 })}${t(
        'maintenance.byKm'
      )}</dt>` +
      `<dd class="mt-1 text-sm font-medium text-heading">${service.nextKm !== null ? km(service.nextKm) : '—'}</dd>` +
      kmLeftLine +
      `</div>` +
      `<div class="min-w-0 rounded-lg border px-3 py-2 ${
        dateFired ? 'border-warning-300 dark:border-warning-500/40' : 'border-themed'
      }">` +
      `<dt class="flex items-center gap-1.5 text-xs text-muted">${icon('calendar', { size: 13 })}${t(
        'maintenance.byDate'
      )}</dt>` +
      `<dd class="mt-1 text-sm font-medium text-heading">${service.nextAt ? fmtDate(service.nextAt) : '—'}</dd>` +
      daysLeftLine +
      `</div></dl></div></div></div>`
    );
  }

  function vehicleCard(vehicle, driver, consumption) {
    return (
      `<a href="app-veiculo.html?slug=${encodeURIComponent(vehicle.slug)}" class="surface-card group flex flex-col overflow-hidden rounded-2xl border shadow-theme-sm transition hover:border-brand-300">` +
      `<div class="relative h-40 w-full overflow-hidden">` +
      `<img src="${esc(Data.flImage(vehicle.seeds[0], 640, 400))}" alt="${esc(
        vehicle.brand + ' ' + vehicle.model
      )}" loading="lazy" class="h-full w-full object-cover transition duration-300 group-hover:scale-105"/>` +
      `<span class="absolute top-3 left-3">${vehicleStatePill(vehicle.state)}</span></div>` +
      `<div class="flex flex-1 flex-col p-4">` +
      `<div class="flex items-start justify-between gap-2"><div class="min-w-0">` +
      `<p class="truncate text-base font-semibold text-heading">${esc(vehicle.plate)}</p>` +
      `<p class="truncate text-sm text-muted">${esc(vehicle.brand)} ${esc(vehicle.model)} · ${vehicle.year}</p></div>` +
      kindBadge(vehicle.kind) +
      `</div>` +
      `<dl class="mt-4 grid grid-cols-2 gap-3 text-xs">` +
      `<div class="min-w-0"><dt class="text-muted">${t('vehicles.odometer')}</dt>` +
      `<dd class="mt-0.5 truncate font-medium text-heading">${km(vehicle.odometer)}</dd></div>` +
      `<div class="min-w-0"><dt class="text-muted">${t('metrics.consumption')}</dt>` +
      `<dd class="mt-0.5 truncate font-medium text-heading">${kmL(consumption)}</dd></div></dl>` +
      `<div class="mt-4 flex items-center gap-2 border-t border-themed pt-3 text-xs text-muted">${icon('user', {
        size: 14,
      })}<span class="min-w-0 truncate">${esc(driver ? driver.name : t('vehicles.noDriver'))}</span></div>` +
      `</div></a>`
    );
  }

  /**
   * Checklist de saída ou de chegada. O de chegada é o que trava o fechamento da
   * viagem — por isso o contador fica sempre à vista.
   */
  function checklistBox(title, items, marked, opts) {
    opts = opts || {};
    const done = items.filter((i) => marked.indexOf(i) !== -1).length;
    const complete = done === items.length;
    const readOnly = !!opts.readOnly;

    const list = items
      .map((item) => {
        const checked = marked.indexOf(item) !== -1;
        return (
          `<li><label class="flex items-center gap-2.5 rounded-lg border px-3 py-2 text-sm transition ${
            checked
              ? 'border-success-200 bg-success-50/60 dark:border-success-500/30 dark:bg-success-500/10'
              : 'border-themed'
          } ${readOnly ? '' : 'cursor-pointer hover:border-brand-300'}">` +
          `<input type="checkbox" ${checked ? 'checked' : ''} ${readOnly ? 'disabled' : ''} ${
            opts.name ? `data-checklist="${opts.name}" data-item="${esc(item)}"` : ''
          } class="h-4 w-4 shrink-0 rounded border-themed accent-brand-500"/>` +
          `<span class="min-w-0 truncate ${checked ? 'text-heading' : 'text-body'}">${t(
            'checklistItems.' + item
          )}</span></label></li>`
        );
      })
      .join('');

    return (
      `<div class="rounded-xl border border-themed p-4">` +
      `<div class="flex flex-wrap items-center justify-between gap-2">` +
      `<h4 class="text-sm font-semibold text-heading">${title}</h4>` +
      `<span class="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ${
        complete
          ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
          : 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500'
      }">${complete ? icon('check', { size: 12, strokeWidth: 2.4 }) : ''}${t('trips.checklistProgress', {
        done,
        total: items.length,
      })}</span></div>` +
      `<ul class="mt-3 grid gap-2 sm:grid-cols-2">${list}</ul></div>`
    );
  }

  /**
   * Extrato de abastecimento com o consumo calculado. A conta é sempre
   * `(hodômetro atual − hodômetro do cheio anterior) / litros da janela`:
   * abastecimento parcial não fecha nada, só acumula litros para o próximo cheio.
   */
  function consumptionTable(rows, opts) {
    opts = opts || {};
    const showStation = opts.showStation !== false;
    const showVehicle = !!opts.showVehicle;
    const removable = !!opts.removable;

    if (rows.length === 0) {
      return emptyState({ icon: 'fuel', title: t('fuel.emptyTitle'), description: t('fuel.emptyDesc') });
    }

    const vehicles = FL.get().vehicles;
    // Do mais recente para o mais antigo — a leitura natural do extrato.
    const ordered = rows.slice().reverse();

    const head =
      `<tr class="border-b border-themed">` +
      `<th class="py-2.5 pr-4 font-medium text-muted">${t('fuel.date')}</th>` +
      (showVehicle ? `<th class="px-4 py-2.5 font-medium text-muted">${t('fuel.vehicle')}</th>` : '') +
      `<th class="px-4 py-2.5 font-medium text-muted">${t('vehicles.odometer')}</th>` +
      `<th class="px-4 py-2.5 font-medium text-muted">${t('fuel.liters')}</th>` +
      `<th class="px-4 py-2.5 font-medium text-muted">${t('fuel.total')}</th>` +
      (showStation ? `<th class="px-4 py-2.5 font-medium text-muted">${t('fuel.station')}</th>` : '') +
      `<th class="px-4 py-2.5 font-medium text-muted">${t('metrics.consumption')}</th>` +
      (removable ? `<th class="py-2.5 pl-4"></th>` : '') +
      `</tr>`;

    const body = ordered
      .map((row) => {
        const v = Q.vehicleById(vehicles, row.fuel.vehicleId);
        const consumptionCell =
          row.kmL !== null
            ? `<span class="font-medium text-heading">${kmL(row.kmL)}</span>` +
              (row.km !== null
                ? `<span class="block text-[11px] text-muted">${t('fuel.window', {
                    km: km(row.km),
                    liters: liters(row.liters),
                  })}</span>`
                : '')
            : `<span class="inline-flex items-center gap-1 text-xs text-muted" title="${esc(
                row.partial ? t('fuel.partialHint') : t('fuel.noPreviousFull')
              )}">${icon('info', { size: 13 })}${row.partial ? t('fuel.accumulating') : t('fuel.noBaseline')}</span>`;

        return (
          `<tr class="border-b border-themed last:border-0">` +
          `<td class="py-3 pr-4 whitespace-nowrap text-body">${fmtDate(row.fuel.at)}</td>` +
          (showVehicle
            ? `<td class="px-4 py-3 whitespace-nowrap font-medium text-heading">${esc(v ? v.plate : '—')}</td>`
            : '') +
          `<td class="px-4 py-3 whitespace-nowrap text-body">${km(row.fuel.odometer)}</td>` +
          `<td class="px-4 py-3 whitespace-nowrap"><span class="text-body">${liters(row.fuel.liters)}</span>` +
          (row.partial
            ? `<span class="ml-2 inline-flex items-center gap-1 rounded-full bg-warning-50 px-2 py-0.5 text-[11px] font-medium text-warning-700 dark:bg-warning-500/15 dark:text-warning-500">${t(
                'fuel.partial'
              )}</span>`
            : `<span class="ml-2 inline-flex items-center gap-1 rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-600 dark:bg-gray-800 dark:text-gray-300">${t(
                'fuel.full'
              )}</span>`) +
          `</td>` +
          `<td class="px-4 py-3 whitespace-nowrap text-body">${fmt(Q.fuelCost(row.fuel))}</td>` +
          (showStation
            ? `<td class="max-w-[200px] truncate px-4 py-3 text-muted" title="${esc(row.fuel.station)}">${esc(
                row.fuel.station
              )}</td>`
            : '') +
          `<td class="px-4 py-3 whitespace-nowrap">${consumptionCell}</td>` +
          (removable
            ? `<td class="py-3 pl-4 text-right"><button type="button" data-action="fuel-remove" data-fuel="${
                row.fuel.id
              }" class="text-gray-400 transition hover:text-error-500" aria-label="${esc(
                t('common.delete')
              )}">${icon('trash', { size: 16 })}</button></td>`
            : '') +
          `</tr>`
        );
      })
      .join('');

    return (
      `<div class="overflow-x-auto"><table class="w-full ${
        showVehicle ? 'min-w-[840px]' : 'min-w-[720px]'
      } text-left text-sm"><thead>${head}</thead><tbody>${body}</tbody></table></div>`
    );
  }

  // ============================================================
  // Diálogos — o modal é montado num host único e some ao fechar
  // ============================================================
  const MODAL_SIZE = { sm: 'max-w-sm', md: 'max-w-md', lg: 'max-w-2xl', xl: 'max-w-4xl' };

  function dialogHost() {
    let host = document.getElementById('fl-dialog-host');
    if (!host) {
      host = document.createElement('div');
      host.id = 'fl-dialog-host';
      document.body.appendChild(host);
    }
    return host;
  }

  function dialogOpen() {
    const host = document.getElementById('fl-dialog-host');
    return !!(host && host.firstElementChild);
  }

  function closeDialog() {
    const host = document.getElementById('fl-dialog-host');
    if (host) host.innerHTML = '';
    document.body.style.overflow = '';
  }

  /**
   * mountDialog(opts) — opts: { title, subtitle, size, body, footer, onMount(api) }
   * `api` traz { root, body, close, setBody(html) }.
   */
  function mountDialog(opts) {
    const host = dialogHost();
    const size = MODAL_SIZE[opts.size] || MODAL_SIZE.md;
    host.innerHTML =
      `<div class="fixed inset-0 z-[80] flex items-start justify-center overflow-y-auto bg-gray-900/60 p-4 backdrop-blur-sm sm:items-center" data-dialog>` +
      `<div class="surface-card my-auto w-full ${size} overflow-hidden rounded-2xl border shadow-theme-xl">` +
      `<header class="flex items-start justify-between gap-3 border-b border-themed px-5 py-4"><div class="min-w-0">` +
      `<h3 class="text-base font-semibold text-heading">${esc(opts.title || '')}</h3>` +
      (opts.subtitle ? `<p class="mt-0.5 truncate text-xs text-muted">${esc(opts.subtitle)}</p>` : '') +
      `</div><button type="button" data-dialog-close class="shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200" aria-label="${esc(
        t('common.cancel')
      )}">${icon('x', { size: 20 })}</button></header>` +
      `<div class="max-h-[70vh] overflow-y-auto px-5 py-5" data-dialog-body>${opts.body || ''}</div>` +
      (opts.footer
        ? `<footer class="flex flex-wrap items-center justify-end gap-2 border-t border-themed px-5 py-3">${opts.footer}</footer>`
        : '') +
      `</div></div>`;

    document.body.style.overflow = 'hidden';
    const root = host.firstElementChild;
    root.addEventListener('click', (e) => {
      if (e.target === root) closeDialog();
    });
    root.querySelectorAll('[data-dialog-close]').forEach((b) => b.addEventListener('click', closeDialog));

    const api = {
      root,
      body: root.querySelector('[data-dialog-body]'),
      close: closeDialog,
      $(sel) {
        return root.querySelector(sel);
      },
      setBody(html) {
        api.body.innerHTML = html;
      },
    };
    if (opts.onMount) opts.onMount(api);
    return api;
  }

  function cancelButton() {
    return `<button type="button" data-dialog-close class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">${t(
      'common.cancel'
    )}</button>`;
  }
  function submitButton(form, label, attrs) {
    return `<button type="submit" form="${form}" ${attrs || ''} class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600 disabled:cursor-not-allowed disabled:opacity-50">${label}</button>`;
  }
  function errorBox(message) {
    if (!message) return '';
    return (
      `<p class="flex items-start gap-2 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/15 dark:text-error-500">` +
      icon('alert-triangle', { size: 16, className: 'mt-0.5 shrink-0' }) +
      `<span class="min-w-0">${esc(message)}</span></p>`
    );
  }
  function field(label, id, inner, hint) {
    return (
      `<div class="min-w-0"><label class="mb-1.5 block text-sm font-medium text-heading" for="${id}">${label}</label>` +
      inner +
      (hint ? `<p class="mt-1 text-xs text-muted">${hint}</p>` : '') +
      `</div>`
    );
  }
  function vehicleOptions(list, selected) {
    return list
      .map(
        (v) =>
          `<option value="${v.id}" ${String(v.id) === String(selected) ? 'selected' : ''}>${esc(
            Q.vehicleLabel(v)
          )}</option>`
      )
      .join('');
  }

  // ---- Vincular motorista ----
  /**
   * O aviso mostra o que a troca vai desfazer: o vínculo é exclusivo dos dois
   * lados, então tanto o veículo anterior do motorista quanto o motorista
   * anterior do veículo ficam livres.
   */
  function openDriverAssign(vehicleId) {
    const st = FL.get();
    const vehicle = Q.vehicleById(st.vehicles, vehicleId);
    if (!vehicle) return;

    const options =
      `<option value="">${esc(t('vehicles.noDriver'))}</option>` +
      st.drivers
        .filter((d) => d.active)
        .map(
          (d) =>
            `<option value="${d.id}" ${d.id === vehicle.driverId ? 'selected' : ''}>${esc(d.name)} · ${esc(
              t('licenseKinds.' + d.licenseKind)
            )}</option>`
        )
        .join('');

    function warnings(nextId) {
      const drivers = FL.get().drivers;
      const vehicles = FL.get().vehicles;
      const nextDriver = Q.driverById(drivers, nextId);
      const currentDriver = Q.driverById(drivers, vehicle.driverId);
      const releasedVehicle =
        nextDriver && nextDriver.vehicleId != null && nextDriver.vehicleId !== vehicle.id
          ? Q.vehicleById(vehicles, nextDriver.vehicleId)
          : undefined;
      const warn = (text) =>
        `<li class="flex items-start gap-2 rounded-lg bg-warning-50 px-3 py-2 text-warning-700 dark:bg-warning-500/10 dark:text-warning-500">` +
        icon('alert-triangle', { size: 14, className: 'mt-0.5 shrink-0' }) +
        `<span>${esc(text)}</span></li>`;
      return (
        (currentDriver && currentDriver.id !== nextId
          ? warn(t('vehicles.willRelease', { name: currentDriver.name }))
          : '') +
        (releasedVehicle
          ? warn(
              t('vehicles.willFreeVehicle', {
                plate: releasedVehicle.plate,
                name: nextDriver ? nextDriver.name : '',
              })
            )
          : '') +
        `<li class="flex items-start gap-2 text-muted">${icon('info', {
          size: 14,
          className: 'mt-0.5 shrink-0',
        })}<span>${esc(t('vehicles.exclusiveHint'))}</span></li>`
      );
    }

    mountDialog({
      title: t('vehicles.assignTitle'),
      subtitle: Q.vehicleLabel(vehicle),
      body:
        `<label class="block text-sm font-medium text-heading" for="assign-driver">${t('vehicles.driver')}</label>` +
        `<select id="assign-driver" class="focus-ring mt-2 w-full rounded-lg border border-themed bg-transparent px-3.5 py-2.5 text-sm text-body">${options}</select>` +
        `<ul class="mt-4 space-y-2 text-xs" data-assign-warnings>${warnings(vehicle.driverId)}</ul>`,
      footer:
        cancelButton() +
        `<button type="button" data-assign-save class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600">${t(
          'common.save'
        )}</button>`,
      onMount(api) {
        const select = api.$('#assign-driver');
        const list = api.$('[data-assign-warnings]');
        const readId = () => (select.value === '' ? null : Number(select.value));
        select.addEventListener('change', () => {
          list.innerHTML = warnings(readId());
        });
        api.$('[data-assign-save]').addEventListener('click', () => {
          const nextId = readId();
          const nextDriver = Q.driverById(FL.get().drivers, nextId);
          FL.assignDriver(vehicle.id, nextId);
          notify(
            nextId === null ? t('vehicles.unlinked') : t('vehicles.linked', { name: nextDriver ? nextDriver.name : '' }),
            'success'
          );
          closeDialog();
          rerender();
        });
      },
    });
  }

  // ---- Lançar abastecimento ----
  /**
   * O hodômetro é validado contra o do veículo: leitura menor que a atual é
   * recusada com a mensagem do que está errado (valor atual e valor informado).
   */
  function openFuelDialog(opts) {
    opts = opts || {};
    const st = FL.get();
    const selectable = st.vehicles.filter((v) => v.state !== 'vendido');
    const locked = opts.vehicleId != null;
    let vid = String(locked ? opts.vehicleId : selectable[0] ? selectable[0].id : '');
    const current = () => Q.vehicleById(FL.get().vehicles, Number(vid) || null);

    const vehicle = current();

    const body =
      `<form id="fuel-form" class="space-y-4">` +
      (locked
        ? ''
        : field(
            t('fuel.vehicle'),
            'fuel-vehicle',
            `<select id="fuel-vehicle" class="${control}">${vehicleOptions(selectable, vid)}</select>`
          )) +
      `<div class="grid gap-4 sm:grid-cols-2">` +
      field(
        t('vehicles.odometer'),
        'fuel-odometer',
        `<input id="fuel-odometer" type="number" min="0" step="1" placeholder="${
          vehicle ? vehicle.odometer : ''
        }" class="${control}"/>`,
        `<span data-fuel-current>${vehicle ? esc(t('fuel.currentOdometer', { km: km(vehicle.odometer) })) : ''}</span>`
      ) +
      field(
        t('fuel.station'),
        'fuel-station',
        `<input id="fuel-station" placeholder="${esc(t('fuel.stationPlaceholder'))}" class="${control}"/>`
      ) +
      field(t('fuel.liters'), 'fuel-liters', `<input id="fuel-liters" type="number" min="0" step="0.1" class="${control}"/>`) +
      field(
        t('fuel.pricePerLiter'),
        'fuel-price',
        `<input id="fuel-price" type="number" min="0" step="0.01" class="${control}"/>`
      ) +
      `</div>` +
      `<label class="flex cursor-pointer items-start gap-2.5 rounded-lg border border-themed p-3">` +
      `<input type="checkbox" id="fuel-full" checked class="mt-0.5 h-4 w-4 shrink-0 rounded border-themed accent-brand-500"/>` +
      `<span class="min-w-0"><span class="block text-sm font-medium text-heading">${t('fuel.fullTank')}</span>` +
      `<span class="block text-xs text-muted">${t('fuel.fullTankHint')}</span></span></label>` +
      `<div class="flex items-center justify-between rounded-lg bg-gray-50 px-3 py-2 text-sm dark:bg-gray-900/40">` +
      `<span class="text-muted">${t('fuel.total')}</span>` +
      `<span class="font-semibold text-heading" data-fuel-total>${fmt(0)}</span></div>` +
      `<div data-fuel-error></div></form>`;

    mountDialog({
      title: t('fuel.new'),
      subtitle: vehicle ? Q.vehicleLabel(vehicle) : undefined,
      size: 'lg',
      body,
      footer: cancelButton() + submitButton('fuel-form', t('fuel.save')),
      onMount(api) {
        const form = api.$('#fuel-form');
        const totalEl = api.$('[data-fuel-total]');
        const errorEl = api.$('[data-fuel-error]');
        const select = api.$('#fuel-vehicle');

        function refreshTotal() {
          const l = Number(api.$('#fuel-liters').value) || 0;
          const p = Number(api.$('#fuel-price').value) || 0;
          totalEl.textContent = fmt(l * p);
        }

        form.addEventListener('input', refreshTotal);

        if (select) {
          select.addEventListener('change', () => {
            vid = select.value;
            const v = current();
            const hint = api.$('[data-fuel-current]');
            if (v && hint) hint.textContent = t('fuel.currentOdometer', { km: km(v.odometer) });
            api.$('#fuel-odometer').placeholder = v ? String(v.odometer) : '';
          });
        }

        form.addEventListener('submit', (e) => {
          e.preventDefault();
          errorEl.innerHTML = '';
          const v = current();
          if (!v) return;

          const odometer = Number(api.$('#fuel-odometer').value);
          const l = Number(api.$('#fuel-liters').value);
          const p = Number(api.$('#fuel-price').value);
          if (!odometer || !l || !p) {
            errorEl.innerHTML = errorBox(t('fuel.errors.required'));
            return;
          }

          const result = FL.addFuel({
            vehicleId: v.id,
            driverId: v.driverId != null ? v.driverId : FL.get().drivers[0].id,
            liters: l,
            pricePerLiter: p,
            odometer,
            station: api.$('#fuel-station').value.trim() || t('fuel.unknownStation'),
            full: api.$('#fuel-full').checked,
          });

          if (!result.ok) {
            const message =
              result.reason === 'odometer'
                ? t('fuel.errors.odometer', { current: km(result.current), given: km(result.given) })
                : t('common.error');
            errorEl.innerHTML = errorBox(message);
            notify(message, 'error');
            return;
          }

          notify(t('fuel.created'), 'success');
          closeDialog();
          rerender();
        });
      },
    });
  }

  // ---- Abrir ordem de serviço ----
  function openOrderDialog(opts) {
    opts = opts || {};
    const st = FL.get();
    const selectable = st.vehicles.filter((v) => v.state !== 'vendido');
    const locked = opts.vehicleId != null;
    let vid = String(locked ? opts.vehicleId : selectable[0] ? selectable[0].id : '');
    let kind = 'preventiva';

    const itemOptions = (k) =>
      (k === 'preventiva' ? Data.PREVENTIVE_ITEMS : Data.CORRECTIVE_ITEMS)
        .map((i) => `<option value="${i}">${esc(t('maintenanceItems.' + i))}</option>`)
        .join('');

    const vehicle = Q.vehicleById(st.vehicles, Number(vid) || null);

    mountDialog({
      title: t('maintenance.new'),
      subtitle: vehicle ? Q.vehicleLabel(vehicle) : undefined,
      size: 'lg',
      body:
        `<form id="order-form" class="space-y-4">` +
        (locked
          ? ''
          : field(
              t('maintenance.vehicle'),
              'order-vehicle',
              `<select id="order-vehicle" class="${control}">${vehicleOptions(selectable, vid)}</select>`
            )) +
        `<div class="grid gap-4 sm:grid-cols-2">` +
        field(
          t('maintenance.kind'),
          'order-kind',
          `<select id="order-kind" class="${control}"><option value="preventiva">${esc(
            t('maintenanceKinds.preventiva')
          )}</option><option value="corretiva">${esc(t('maintenanceKinds.corretiva'))}</option></select>`
        ) +
        field(
          t('maintenance.item'),
          'order-item',
          `<select id="order-item" class="${control}">${itemOptions('preventiva')}</select>`
        ) +
        field(
          t('maintenance.workshop'),
          'order-workshop',
          `<input id="order-workshop" placeholder="${esc(t('maintenance.workshopPlaceholder'))}" class="${control}"/>`
        ) +
        field(
          t('maintenance.cost'),
          'order-cost',
          `<input id="order-cost" type="number" min="0" step="0.01" class="${control}"/>`
        ) +
        `</div></form>`,
      footer: cancelButton() + submitButton('order-form', t('maintenance.open')),
      onMount(api) {
        const select = api.$('#order-vehicle');
        if (select) select.addEventListener('change', () => (vid = select.value));

        api.$('#order-kind').addEventListener('change', (e) => {
          kind = e.target.value;
          api.$('#order-item').innerHTML = itemOptions(kind);
        });

        api.$('#order-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const v = Q.vehicleById(FL.get().vehicles, Number(vid) || null);
          if (!v) return;
          FL.openOrder({
            vehicleId: v.id,
            kind,
            item: api.$('#order-item').value,
            workshop: api.$('#order-workshop').value.trim() || t('maintenance.ownWorkshop'),
            cost: Number(api.$('#order-cost').value) || 0,
            odometer: v.odometer,
          });
          notify(t('maintenance.created'), 'success');
          closeDialog();
          rerender();
        });
      },
    });
  }

  // ---- Concluir ordem ----
  /**
   * Se for preventiva, o próximo vencimento é definido aqui — é dele que sai o
   * alerta por km e por data.
   */
  function openOrderCompleteDialog(orderId) {
    const st = FL.get();
    const order = Q.maintenanceById(st.maintenances, orderId);
    if (!order) return;
    const vehicle = Q.vehicleById(st.vehicles, order.vehicleId);
    const preventive = order.kind === 'preventiva';
    const suggestedKm = vehicle ? vehicle.odometer + Data.KIND_PROFILE[vehicle.kind].serviceKm : 0;
    const suggestedAt = new Date();
    suggestedAt.setMonth(suggestedAt.getMonth() + 6);

    mountDialog({
      title: t('maintenance.complete'),
      subtitle: vehicle ? Q.vehicleLabel(vehicle) : undefined,
      body:
        `<form id="order-complete-form" class="space-y-4">` +
        `<p class="text-sm text-muted">${esc(
          t('maintenance.completeHint', { item: t('maintenanceItems.' + order.item) })
        )}</p>` +
        field(
          t('maintenance.cost'),
          'complete-cost',
          `<input id="complete-cost" type="number" min="0" step="0.01" placeholder="${order.cost}" class="${control}"/>`
        ) +
        (preventive
          ? `<div class="grid gap-4 sm:grid-cols-2">` +
            field(
              t('maintenance.nextKm'),
              'complete-next-km',
              `<input id="complete-next-km" type="number" min="0" placeholder="${suggestedKm}" class="${control}"/>`,
              esc(km(suggestedKm))
            ) +
            field(
              t('maintenance.nextAt'),
              'complete-next-at',
              `<input id="complete-next-at" type="date" class="${control}"/>`,
              esc(t('maintenance.nextAtHint'))
            ) +
            `</div>`
          : '') +
        `<p class="flex items-start gap-2 rounded-lg bg-brand-50 px-3 py-2 text-xs text-brand-700 dark:bg-brand-500/10 dark:text-brand-300">` +
        icon('info', { size: 14, className: 'mt-0.5 shrink-0' }) +
        `<span class="min-w-0">${esc(t('maintenance.planExplainer'))}</span></p></form>`,
      footer: cancelButton() + submitButton('order-complete-form', t('maintenance.confirmComplete')),
      onMount(api) {
        api.$('#order-complete-form').addEventListener('submit', (e) => {
          e.preventDefault();
          const nextAtInput = preventive ? api.$('#complete-next-at').value : '';
          FL.completeOrder(order.id, {
            cost: Number(api.$('#complete-cost').value) || order.cost,
            nextKm: preventive ? Number(api.$('#complete-next-km').value) || suggestedKm : null,
            nextAt: preventive
              ? new Date(nextAtInput || suggestedAt.toISOString().slice(0, 10)).toISOString()
              : null,
          });
          notify(t('maintenance.completed'), 'success');
          closeDialog();
          rerender();
        });
      },
    });
  }

  // ---- Abrir viagem ----
  function openTripStartDialog(opts) {
    opts = opts || {};
    const st = FL.get();
    const locked = opts.vehicleId != null;
    const selectable = st.vehicles.filter((v) => v.state === 'ativo' && !Q.openTripOf(st.trips, v.id));

    if (!locked && selectable.length === 0) {
      mountDialog({
        title: t('trips.new'),
        body: `<p class="text-sm text-muted">${esc(t('trips.noVehicleAvailable'))}</p>`,
        footer: cancelButton(),
      });
      return;
    }

    let vid = String(locked ? opts.vehicleId : selectable[0].id);
    let marked = Data.CHECKLIST_OUT.slice();
    const current = () => Q.vehicleById(FL.get().vehicles, Number(vid) || null);
    const vehicle = current();

    const driverOptions = () => {
      const v = current();
      const linked = v && v.driverId ? Q.driverById(FL.get().drivers, v.driverId) : undefined;
      return (
        `<option value="">${esc(linked ? linked.name : t('vehicles.noDriver'))}</option>` +
        FL.get()
          .drivers.filter((d) => d.active)
          .map((d) => `<option value="${d.id}">${esc(d.name)}</option>`)
          .join('')
      );
    };

    const cargoOptions = Data.CARGO_KINDS.map(
      (c) => `<option value="${c}">${esc(t('cargo.' + c))}</option>`
    ).join('');

    mountDialog({
      title: t('trips.new'),
      subtitle: vehicle ? Q.vehicleLabel(vehicle) : undefined,
      size: 'lg',
      body:
        `<form id="trip-form" class="space-y-4">` +
        (locked
          ? ''
          : `<div class="grid gap-4 sm:grid-cols-2">` +
            field(
              t('trips.vehicle'),
              'trip-vehicle',
              `<select id="trip-vehicle" class="${control}">${vehicleOptions(selectable, vid)}</select>`
            ) +
            field(t('trips.driver'), 'trip-driver', `<select id="trip-driver" class="${control}">${driverOptions()}</select>`) +
            `</div>`) +
        `<div class="grid gap-4 sm:grid-cols-2">` +
        field(
          t('trips.origin'),
          'trip-origin',
          `<input id="trip-origin" placeholder="${esc(t('trips.originPlaceholder'))}" class="${control}"/>`
        ) +
        field(
          t('trips.destination'),
          'trip-destination',
          `<input id="trip-destination" placeholder="${esc(t('trips.destinationPlaceholder'))}" class="${control}"/>`
        ) +
        field(t('trips.cargo'), 'trip-cargo', `<select id="trip-cargo" class="${control}">${cargoOptions}</select>`) +
        field(
          t('trips.kmStart'),
          'trip-km',
          `<input id="trip-km" type="number" min="0" placeholder="${vehicle ? vehicle.odometer : ''}" class="${control}"/>`,
          `<span data-trip-current>${vehicle ? esc(t('fuel.currentOdometer', { km: km(vehicle.odometer) })) : ''}</span>`
        ) +
        `</div>` +
        `<div data-trip-checklist>${checklistBox(t('trips.checklistOut'), Data.CHECKLIST_OUT, marked, {
          name: 'out',
        })}</div>` +
        `<div data-trip-error></div></form>`,
      footer: cancelButton() + submitButton('trip-form', t('trips.start')),
      onMount(api) {
        const select = api.$('#trip-vehicle');
        const errorEl = api.$('[data-trip-error]');
        const checklistEl = api.$('[data-trip-checklist]');

        function paintChecklist() {
          checklistEl.innerHTML = checklistBox(t('trips.checklistOut'), Data.CHECKLIST_OUT, marked, { name: 'out' });
        }

        checklistEl.addEventListener('change', (e) => {
          const input = e.target.closest('[data-checklist="out"]');
          if (!input) return;
          const item = input.getAttribute('data-item');
          marked = marked.indexOf(item) !== -1 ? marked.filter((i) => i !== item) : marked.concat([item]);
          paintChecklist();
        });

        if (select) {
          select.addEventListener('change', () => {
            vid = select.value;
            const v = current();
            const hint = api.$('[data-trip-current]');
            if (v && hint) hint.textContent = t('fuel.currentOdometer', { km: km(v.odometer) });
            api.$('#trip-km').placeholder = v ? String(v.odometer) : '';
            api.$('#trip-driver').innerHTML = driverOptions();
          });
        }

        api.$('#trip-form').addEventListener('submit', (e) => {
          e.preventDefault();
          errorEl.innerHTML = '';
          const v = current();
          if (!v) return;

          const origin = api.$('#trip-origin').value.trim();
          const destination = api.$('#trip-destination').value.trim();
          if (!origin || !destination) {
            errorEl.innerHTML = errorBox(t('trips.errors.route'));
            return;
          }

          const driverSelect = api.$('#trip-driver');
          const driverId =
            driverSelect && driverSelect.value !== ''
              ? Number(driverSelect.value)
              : v.driverId != null
                ? v.driverId
                : FL.get().drivers[0].id;

          const result = FL.addTrip({
            vehicleId: v.id,
            driverId,
            origin,
            destination,
            cargo: api.$('#trip-cargo').value,
            kmStart: Number(api.$('#trip-km').value) || v.odometer,
            checklistOut: marked,
          });

          if (!result.ok) {
            const message =
              result.reason === 'odometer'
                ? t('trips.errors.odometerStart', { current: km(result.current), given: km(result.given) })
                : t('common.error');
            errorEl.innerHTML = errorBox(message);
            notify(message, 'error');
            return;
          }

          notify(t('trips.created'), 'success');
          closeDialog();
          rerender();
        });
      },
    });
  }

  // ---- Fechar viagem ----
  /**
   * Duas travas: o checklist de chegada precisa estar completo (o botão fica
   * desabilitado enquanto faltar item) e o hodômetro de chegada não pode ser
   * menor que o atual do veículo.
   */
  function openTripCloseDialog(tripId) {
    const trip0 = Q.tripById(FL.get().trips, tripId);
    if (!trip0) return;

    const tripNow = () => Q.tripById(FL.get().trips, tripId);
    const currentKm = () => {
      const trip = tripNow();
      const vehicle = Q.vehicleById(FL.get().vehicles, trip.vehicleId);
      return Math.max(vehicle ? vehicle.odometer : 0, trip.kmStart);
    };

    function checklistHtml() {
      const trip = tripNow();
      return checklistBox(t('trips.checklistIn'), Data.CHECKLIST_IN, trip.checklistIn, { name: 'in' });
    }
    function warningHtml() {
      const trip = tripNow();
      if (Q.checklistComplete(trip.checklistIn, Data.CHECKLIST_IN)) return '';
      return (
        `<p class="flex items-start gap-2 rounded-lg bg-warning-50 px-3 py-2 text-sm text-warning-700 dark:bg-warning-500/10 dark:text-warning-500">` +
        icon('info', { size: 16, className: 'mt-0.5 shrink-0' }) +
        `<span class="min-w-0">${esc(t('trips.checklistBlocks'))}</span></p>`
      );
    }

    const complete0 = Q.checklistComplete(trip0.checklistIn, Data.CHECKLIST_IN);

    mountDialog({
      title: t('trips.close'),
      subtitle: `${trip0.origin} → ${trip0.destination}`,
      size: 'lg',
      body:
        `<form id="trip-close-form" class="space-y-4">` +
        `<div data-close-checklist>${checklistHtml()}</div>` +
        `<div data-close-warning>${warningHtml()}</div>` +
        field(
          t('trips.kmEnd'),
          'trip-km-end',
          `<input id="trip-km-end" type="number" min="0" placeholder="${currentKm()}" class="${control}"/>`,
          esc(t('fuel.currentOdometer', { km: km(currentKm()) }))
        ) +
        `<div data-close-error></div></form>`,
      footer:
        cancelButton() +
        submitButton(
          'trip-close-form',
          t('trips.confirmClose'),
          `data-close-submit ${complete0 ? '' : `disabled title="${esc(t('trips.errors.checklistShort'))}"`}`
        ),
      onMount(api) {
        const checklistEl = api.$('[data-close-checklist]');
        const warningEl = api.$('[data-close-warning]');
        const errorEl = api.$('[data-close-error]');
        const submit = api.$('[data-close-submit]');

        function paint() {
          checklistEl.innerHTML = checklistHtml();
          warningEl.innerHTML = warningHtml();
          const done = Q.checklistComplete(tripNow().checklistIn, Data.CHECKLIST_IN);
          submit.disabled = !done;
          if (done) submit.removeAttribute('title');
          else submit.setAttribute('title', t('trips.errors.checklistShort'));
        }

        checklistEl.addEventListener('change', (e) => {
          const input = e.target.closest('[data-checklist="in"]');
          if (!input) return;
          FL.toggleChecklist(tripId, 'in', input.getAttribute('data-item'));
          paint();
        });

        api.$('#trip-close-form').addEventListener('submit', (e) => {
          e.preventDefault();
          errorEl.innerHTML = '';
          const value = Number(api.$('#trip-km-end').value);
          if (!value) {
            errorEl.innerHTML = errorBox(t('trips.errors.kmRequired'));
            return;
          }

          const result = FL.closeTrip(tripId, value);
          if (!result.ok) {
            const message =
              result.reason === 'checklist'
                ? t('trips.errors.checklist', {
                    items: result.missing.map((i) => t('checklistItems.' + i)).join(', '),
                  })
                : result.reason === 'odometer'
                  ? t('trips.errors.odometerEnd', { current: km(result.current), given: km(result.given) })
                  : t('common.error');
            errorEl.innerHTML = errorBox(message);
            notify(message, 'error');
            return;
          }

          notify(t('trips.closed'), 'success');
          closeDialog();
          rerender();
        });
      },
    });
  }

  // ---- AuthShell — layout em branco de login / registro ----
  function authShell(title, subtitle, inner, footer) {
    return (
      `<div class="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-brand-50 via-white to-brand-100 px-4 py-10 dark:from-gray-900 dark:via-gray-dark dark:to-gray-900">` +
      `<div class="pointer-events-none absolute inset-0 overflow-hidden"><div class="absolute -top-32 -right-32 h-96 w-96 rounded-full bg-brand-200/40 blur-3xl dark:bg-brand-500/10"></div><div class="absolute -bottom-32 -left-32 h-96 w-96 rounded-full bg-warning-100/60 blur-3xl dark:bg-brand-700/10"></div></div>` +
      `<div class="relative w-full max-w-md"><div class="mb-6 flex flex-col items-center">` +
      `<a href="index.html" class="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-500 text-white shadow-theme-md">${icon(
        'truck',
        { size: 26 }
      )}</a>` +
      `<h1 class="mt-5 text-title-sm font-bold text-heading">${title}</h1>` +
      `<p class="mt-2 text-center text-sm text-muted">${subtitle}</p></div>` +
      `<div class="surface-card rounded-2xl border p-6 shadow-theme-md md:p-8">${inner}</div>` +
      (footer ? `<p class="mt-6 text-center text-sm text-muted">${footer}</p>` : '') +
      `<p class="mt-6 text-center text-xs text-muted"><a href="index.html" class="hover:text-brand-500">← ${t(
        'brand'
      )}</a></p></div></div>`
    );
  }

  // ============================================================
  // Chrome: navbar / rodapé públicos
  // ============================================================
  const PUBLIC_LINKS = [
    { href: 'index.html', key: 'nav.home' },
    { href: 'recursos.html', key: 'nav.features' },
    { href: 'frota.html', key: 'nav.fleet' },
    { href: 'precos.html', key: 'nav.pricing' },
    { href: 'contato.html', key: 'nav.contact' },
  ];

  function here() {
    return window.location.pathname.split('/').pop() || 'index.html';
  }

  function renderPublicNavbar() {
    const dark = UIState.get().darkMode;
    const isAuth = Auth.isAuthenticated();
    const page = here();

    const linkCls = (active) =>
      `rounded-lg px-3 py-2 text-sm font-medium transition ${
        active ? 'text-brand-600 dark:text-brand-400' : 'text-body hover:text-heading'
      }`;

    const links = PUBLIC_LINKS.map(
      (l) => `<a href="${l.href}" class="${linkCls(page === l.href)}">${t(l.key)}</a>`
    ).join('');
    const mobileLinks = PUBLIC_LINKS.map(
      (l) =>
        `<a href="${l.href}" class="rounded-lg px-3 py-2.5 text-sm font-medium text-body hover:bg-gray-50 dark:hover:bg-gray-800">${t(
          l.key
        )}</a>`
    ).join('');

    const account = isAuth
      ? `<a href="app.html" class="hidden h-10 items-center rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex">${t(
          'nav.dashboard'
        )}</a>`
      : `<a href="login.html" class="hidden h-10 items-center rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800 sm:flex">${t(
          'nav.login'
        )}</a>` +
        `<a href="contato.html" class="hidden h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex">${icon(
          'rocket',
          { size: 16 }
        )}${t('nav.demo')}</a>`;

    return (
      `<div class="mx-auto flex h-16 max-w-7xl items-center gap-3 px-4 sm:px-6 lg:px-8">` +
      `<a href="index.html" class="flex min-w-0 items-center gap-2.5"><span class="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-brand-500 text-white shadow-theme-md">${icon(
        'truck',
        { size: 18 }
      )}</span><span class="truncate text-lg font-bold text-heading">${t('brand')}</span></a>` +
      `<nav class="ml-6 hidden items-center gap-1 lg:flex">${links}</nav>` +
      `<div class="ml-auto flex items-center gap-1 sm:gap-2">` +
      `<button type="button" data-action="toggle-dark" aria-label="${esc(
        t('common.theme')
      )}" class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">${icon(
        dark ? 'sun' : 'moon',
        { size: 18 }
      )}</button>` +
      langDropdown('fl-lang') +
      account +
      `<button type="button" data-action="toggle-mobile-menu" class="flex h-10 w-10 items-center justify-center rounded-lg text-body lg:hidden" aria-label="Menu">${icon(
        'menu',
        { size: 22 }
      )}</button>` +
      `</div></div>` +
      `<div id="fl-mobile-menu" class="surface-card border-t border-themed lg:hidden hidden"><nav class="flex flex-col gap-1 px-4 py-4 sm:px-6">` +
      mobileLinks +
      `<div class="mt-2 flex flex-col gap-2 border-t border-themed pt-3">` +
      (isAuth
        ? `<a href="app.html" class="flex h-11 items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white">${t(
            'nav.dashboard'
          )}</a>`
        : `<a href="login.html" class="flex h-11 items-center justify-center rounded-lg border border-themed text-sm font-medium text-body">${t(
            'nav.login'
          )}</a>` +
          `<a href="contato.html" class="flex h-11 items-center justify-center rounded-lg bg-brand-500 text-sm font-medium text-white">${t(
            'nav.demo'
          )}</a>`) +
      `</div></nav></div>`
    );
  }

  function renderPublicFooter() {
    const year = new Date().getFullYear();
    const links = PUBLIC_LINKS.map(
      (l) => `<a href="${l.href}" class="text-muted transition hover:text-brand-600">${t(l.key)}</a>`
    ).join('');
    const social = ['github', 'slack', 'globe']
      .map(
        (name) =>
          `<a href="#" aria-label="${name}" class="flex h-9 w-9 items-center justify-center rounded-full border border-themed text-muted transition hover:text-brand-500">${icon(
            name,
            { size: 16 }
          )}</a>`
      )
      .join('');

    return (
      `<div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">` +
      `<div class="flex flex-col items-start justify-between gap-8 lg:flex-row">` +
      `<div class="max-w-sm"><a href="index.html" class="flex items-center gap-2.5"><span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">${icon(
        'truck',
        { size: 18 }
      )}</span><span class="text-lg font-bold text-heading">${t('brand')}</span></a>` +
      `<p class="mt-4 text-sm text-muted">${t('landing.footer.tagline')}</p></div>` +
      `<div class="flex flex-wrap gap-x-10 gap-y-2 text-sm">${links}</div></div>` +
      `<div class="mt-10 flex flex-col items-center justify-between gap-4 border-t border-themed pt-6 sm:flex-row">` +
      `<p class="text-xs text-muted">© ${year} ${t('brand')}. ${t('landing.footer.rights')}</p>` +
      `<div class="flex items-center gap-3">${social}</div></div></div>`
    );
  }

  // ============================================================
  // Chrome: sidebar / topbar / rodapé da operação
  // ============================================================
  const APP_SECTIONS = [
    {
      titleKey: 'appNav.operationSection',
      items: [
        { href: 'app.html', labelKey: 'appNav.dashboard', icon: 'dashboard' },
        { href: 'app-veiculos.html', labelKey: 'appNav.vehicles', icon: 'truck' },
        { href: 'app-motoristas.html', labelKey: 'appNav.drivers', icon: 'id-card' },
        { href: 'app-viagens.html', labelKey: 'appNav.trips', icon: 'route' },
      ],
    },
    {
      titleKey: 'appNav.upkeepSection',
      items: [
        { href: 'app-manutencao.html', labelKey: 'appNav.maintenance', icon: 'wrench' },
        { href: 'app-abastecimento.html', labelKey: 'appNav.fuel', icon: 'fuel' },
      ],
    },
    {
      titleKey: 'appNav.settingsSection',
      items: [{ href: 'app-configuracoes.html', labelKey: 'appNav.settings', icon: 'settings' }],
    },
  ];

  function pendingList() {
    const st = FL.get();
    return Q.pendencies(FL.dataset(), st.alerts.km, st.alerts.days);
  }

  function renderSidebar() {
    const collapsed = UIState.get().sidebarCollapsed;
    let page = here();
    if (page === 'app-veiculo.html') page = 'app-veiculos.html';
    const orders = Q.openOrders(FL.get().maintenances).length;
    const pending = pendingList().length;

    const navCls = (active) =>
      `group flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
        collapsed ? 'justify-center' : ''
      } ${active ? 'is-sidebar-active' : 'is-sidebar-inactive'}`;

    const sections = APP_SECTIONS.map(
      (section) =>
        `<nav>${
          collapsed
            ? ''
            : `<h3 class="mb-2 px-2 text-[11px] font-semibold uppercase tracking-wider">${t(section.titleKey)}</h3>`
        }<ul class="flex flex-col gap-1">${section.items
          .map((item) => {
            const active = item.href === page;
            const count =
              !collapsed && item.href === 'app-manutencao.html' && orders > 0
                ? `<span class="rounded-full bg-error-500 px-2 py-0.5 text-[11px] font-semibold text-white">${orders}</span>`
                : '';
            return `<li><a href="${item.href}" class="${navCls(active)}" ${
              collapsed ? `title="${esc(t(item.labelKey))}"` : ''
            }>${icon(item.icon, { size: 20 })}${
              collapsed ? '' : `<span class="min-w-0 flex-1 truncate">${t(item.labelKey)}</span>${count}`
            }</a></li>`;
          })
          .join('')}</ul></nav>`
    ).join('');

    return (
      `<div class="flex items-center pt-7 pb-6 ${collapsed ? 'justify-center' : 'justify-between'}">` +
      `<a href="app.html" class="flex items-center gap-2.5"><span class="flex h-9 w-9 items-center justify-center rounded-lg bg-brand-500 text-white shadow-theme-sm">${icon(
        'truck',
        { size: 18 }
      )}</span>${collapsed ? '' : `<span data-brand-text class="text-lg font-semibold">${t('brand')}</span>`}</a>` +
      (collapsed
        ? ''
        : `<button type="button" data-action="toggle-sidebar" class="is-sidebar-inactive hidden h-8 w-8 items-center justify-center rounded-lg border border-themed lg:flex" title="${esc(
            t('appNav.collapse')
          )}">${icon('chevron-right', { size: 14, className: 'rotate-180' })}</button>`) +
      `</div>` +
      `<div class="flex flex-col gap-5 overflow-y-auto no-scrollbar pb-4">${sections}</div>` +
      `<div class="mt-auto space-y-3 border-t border-themed py-4">` +
      (collapsed
        ? ''
        : `<div class="rounded-xl bg-brand-50 p-4 dark:bg-brand-500/10"><p class="text-xs font-medium text-muted">${t(
            'appNav.alertTitle'
          )}</p><p class="mt-0.5 text-sm font-semibold text-heading">${t('appNav.alertCount', {
            count: pending,
          })}</p>` +
          `<a href="app.html" class="mt-3 flex h-9 w-full items-center justify-center rounded-lg bg-brand-500 text-xs font-medium text-white transition hover:bg-brand-600">${t(
            'appNav.openAlerts'
          )}</a></div>`) +
      `<button type="button" data-action="logout" class="${navCls(false)} w-full" ${
        collapsed ? `title="${esc(t('appNav.logout'))}"` : ''
      }>${icon('logout', { size: 20 })}${collapsed ? '' : `<span>${t('appNav.logout')}</span>`}</button>` +
      `</div>`
    );
  }

  function renderTopbar() {
    const dark = UIState.get().darkMode;
    const user = Auth.getUser();
    const initials = user ? initialsOf(user.name) : '?';
    // As notificações são as pendências reais, não uma lista fixa.
    const pending = pendingList();

    const notifs = pending.length
      ? `<ul class="max-h-80 divide-y divide-[color:var(--tx-border)] overflow-y-auto">${pending
          .slice(0, 6)
          .map((p) => `<li class="px-4 py-3">${pendingLine(p)}</li>`)
          .join('')}</ul>`
      : `<p class="px-4 py-6 text-sm text-muted">${t('alerts.empty')}</p>`;

    return (
      `<div class="flex flex-grow items-center justify-between gap-4 px-4 py-3 md:px-6 2xl:px-10">` +
      `<div class="flex items-center gap-3">` +
      `<button type="button" data-action="toggle-sidebar-responsive" class="flex h-10 w-10 items-center justify-center rounded-lg border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800" aria-label="${esc(
        t('appNav.toggleSidebar')
      )}">${icon('menu', { size: 20 })}</button>` +
      `<a href="app-abastecimento.html" class="hidden h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600 sm:flex">${icon(
        'plus',
        { size: 18 }
      )}${t('fuel.new')}</a>` +
      `</div>` +
      `<div class="flex items-center gap-2">` +
      `<a href="app-veiculos.html" class="hidden h-10 items-center gap-2 rounded-lg border border-themed px-4 text-sm text-muted transition hover:bg-gray-50 md:flex dark:hover:bg-gray-800">${icon(
        'search',
        { size: 16 }
      )}${t('common.search')}</a>` +
      langDropdown('fl-app-lang') +
      `<button type="button" data-action="toggle-dark" class="flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800" aria-label="${esc(
        t('common.theme')
      )}">${icon(dark ? 'sun' : 'moon', { size: 18 })}</button>` +
      `<div class="relative" id="fl-notif"><button type="button" data-action="toggle-menu" data-menu="#fl-notif-menu" class="relative flex h-10 w-10 items-center justify-center rounded-full border border-themed text-muted hover:bg-gray-50 dark:hover:bg-gray-800" aria-label="${esc(
        t('appNav.notifications')
      )}">${icon('bell', { size: 18 })}${
        pending.length
          ? `<span class="absolute top-1.5 right-1.5 flex h-2 w-2"><span class="absolute inline-flex h-full w-full animate-ping rounded-full bg-error-400 opacity-75"></span><span class="relative inline-flex h-2 w-2 rounded-full bg-error-500"></span></span>`
          : ''
      }</button>` +
      `<div id="fl-notif-menu" class="surface-card absolute right-0 mt-3 w-80 max-w-[calc(100vw-2rem)] rounded-xl border shadow-theme-lg hidden z-50">` +
      `<div class="flex items-center justify-between gap-2 border-b border-themed px-4 py-3"><p class="text-sm font-semibold text-heading">${t(
        'appNav.notifications'
      )}</p><span class="text-xs text-muted">${t('alerts.count', { count: pending.length })}</span></div>` +
      notifs +
      `</div></div>` +
      `<div class="relative" id="fl-profile"><button type="button" data-action="toggle-menu" data-menu="#fl-profile-menu" class="ml-1 flex items-center gap-3"><span class="hidden text-right lg:block"><span class="block text-sm font-medium text-heading">${esc(
        (user && user.name) || t('common.guest')
      )}</span><span class="block text-xs text-muted">${esc(
        (user && user.role) || '—'
      )}</span></span><span class="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-brand-500 font-semibold text-white">${esc(
        initials
      )}</span>${icon('chevron-down', { size: 16, className: 'text-muted' })}</button>` +
      `<div id="fl-profile-menu" class="surface-card absolute right-0 mt-3 w-56 rounded-xl border shadow-theme-lg hidden z-50"><div class="border-b border-themed px-4 py-3"><p class="truncate text-sm font-medium text-heading">${esc(
        (user && user.name) || t('common.guest')
      )}</p><p class="truncate text-xs text-muted">${esc((user && user.email) || '')}</p></div>` +
      `<ul class="py-1"><li><a href="app-configuracoes.html" class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800">${icon(
        'settings',
        { size: 16 }
      )} ${t('appNav.settings')}</a></li>` +
      `<li><a href="index.html" class="flex items-center gap-2 px-4 py-2 text-sm text-body hover:bg-gray-50 dark:hover:bg-gray-800">${icon(
        'globe',
        { size: 16 }
      )} ${t('appNav.viewSite')}</a></li></ul>` +
      `<div class="border-t border-themed py-1"><button type="button" data-action="logout" class="flex w-full items-center gap-2 px-4 py-2 text-sm text-error-600 hover:bg-error-50 dark:hover:bg-error-500/10">${icon(
        'logout',
        { size: 16 }
      )} ${t('appNav.logout')}</button></div></div></div>` +
      `</div></div>`
    );
  }

  function renderAppFooter() {
    const year = new Date().getFullYear();
    return (
      `<div class="flex flex-col items-start justify-between gap-2 sm:flex-row sm:items-center">` +
      `<p class="text-xs text-muted">© ${year} ${t('brand')}. ${t('landing.footer.rights')}</p>` +
      `<div class="flex items-center gap-4 text-xs text-muted"><a href="recursos.html" class="hover:text-brand-500">${t(
        'nav.features'
      )}</a><a href="precos.html" class="hover:text-brand-500">${t(
        'nav.pricing'
      )}</a><a href="#" class="hover:text-brand-500">${t('landing.footer.privacy')}</a></div></div>`
    );
  }

  // ============================================================
  // Banner de cookies + toasts
  // ============================================================
  function renderCookieBanner() {
    const ui = UIState.get();
    if (!ui.showCookieBanner) return '';
    return (
      `<div class="fixed inset-x-0 bottom-0 z-[60] p-4">` +
      `<div class="surface-card mx-auto flex max-w-3xl flex-col gap-4 rounded-2xl border p-5 shadow-theme-xl sm:flex-row sm:items-center">` +
      `<span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">${icon(
        'cookie',
        { size: 22 }
      )}</span>` +
      `<div class="flex-1"><p class="text-sm font-semibold text-heading">${t('cookie.title')}</p>` +
      `<p class="mt-0.5 text-xs text-muted">${t(
        'cookie.desc'
      )} <a href="#" class="font-medium text-brand-500 hover:text-brand-600">${t('cookie.policy')}</a></p></div>` +
      `<div class="flex shrink-0 items-center gap-2">` +
      `<button type="button" data-action="decline-cookies" class="focus-ring rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800">${t(
        'cookie.decline'
      )}</button>` +
      `<button type="button" data-action="accept-cookies" class="focus-ring rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600">${t(
        'cookie.accept'
      )}</button>` +
      `</div></div></div>`
    );
  }

  function updateCookieBanner() {
    const el = document.getElementById('fl-cookie');
    if (el) el.innerHTML = renderCookieBanner();
  }

  const TOAST_STYLES = {
    success: { border: 'border-success-200 dark:border-success-500/30', icon: 'check', color: 'text-success-500' },
    error: { border: 'border-error-200 dark:border-error-500/30', icon: 'x', color: 'text-error-500' },
    warning: { border: 'border-warning-200 dark:border-warning-500/30', icon: 'bell', color: 'text-warning-500' },
    info: { border: 'border-blue-light-200 dark:border-blue-light-500/30', icon: 'bell', color: 'text-blue-light-500' },
  };

  function notify(message, type, duration) {
    type = type || 'info';
    duration = duration || 4000;
    const s = TOAST_STYLES[type] || TOAST_STYLES.info;
    const stack = document.getElementById('fl-toast-stack');
    if (!stack) {
      console.log('[notify]', message);
      return;
    }
    const el = document.createElement('div');
    el.className =
      'pointer-events-auto flex w-80 max-w-[calc(100vw-2rem)] items-start gap-3 rounded-lg border bg-white p-4 shadow-theme-md dark:bg-gray-dark ' +
      s.border;
    el.innerHTML =
      '<span class="' + s.color + '">' + icon(s.icon, { size: 20 }) + '</span>' +
      '<div class="min-w-0 flex-1"><p class="text-sm font-medium text-heading">' + esc(message) + '</p></div>' +
      '<button type="button" class="shrink-0 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">' +
      icon('x', { size: 16 }) +
      '</button>';
    el.querySelector('button').addEventListener('click', () => el.remove());
    stack.appendChild(el);
    setTimeout(() => el.remove(), duration);
  }

  // ============================================================
  // Atualização do DOM
  // ============================================================
  function updateNavbar() {
    const el = document.getElementById('fl-navbar');
    if (el) el.innerHTML = renderPublicNavbar();
  }
  function updateFooter() {
    const el = document.getElementById('fl-footer');
    if (el) el.innerHTML = renderPublicFooter();
  }
  function updateSidebar() {
    const el = document.getElementById('fl-sidebar');
    if (!el) return;
    el.style.width = UIState.get().sidebarCollapsed ? '90px' : '280px';
    el.innerHTML = renderSidebar();
  }
  function updateTopbar() {
    const el = document.getElementById('fl-topbar');
    if (el) el.innerHTML = renderTopbar();
  }
  function updateAppFooter() {
    const el = document.getElementById('fl-app-footer');
    if (el) el.innerHTML = renderAppFooter();
  }
  function updateSidebarMobile() {
    const el = document.getElementById('fl-sidebar');
    const overlay = document.getElementById('fl-sidebar-overlay');
    if (!el) return;
    const open = UIState.get().sidebarMobileOpen;
    el.classList.toggle('translate-x-0', open);
    el.classList.toggle('-translate-x-full', !open);
    if (overlay) overlay.classList.toggle('hidden', !open);
  }

  // Navbar pública: fundo sólido só depois de rolar (espelha o React).
  function bindNavbarScroll() {
    const header = document.getElementById('fl-navbar');
    if (!header) return;
    const onScroll = () => {
      const scrolled = window.scrollY > 8;
      header.classList.toggle('surface-header', scrolled);
      header.classList.toggle('border-themed', scrolled);
      header.classList.toggle('backdrop-blur', scrolled);
      header.classList.toggle('border-transparent', !scrolled);
      header.classList.toggle('bg-transparent', !scrolled);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  // ============================================================
  // Delegação de eventos
  // ============================================================
  function closeAllMenus(except) {
    document.querySelectorAll('[id$="-menu"]').forEach((m) => {
      if (m !== except) m.classList.add('hidden');
    });
  }

  function handleClick(e) {
    const trigger = e.target.closest('[data-action], [data-tab]');

    if (
      !trigger ||
      ((trigger.getAttribute('data-action') || '').indexOf('toggle-menu') === -1 &&
        trigger.getAttribute('data-action') !== 'toggle-lang')
    ) {
      closeAllMenus();
    }
    if (!trigger) return;

    // ---- Abas: só troca o painel visível ----
    if (trigger.hasAttribute('data-tab')) {
      const wrap = trigger.closest('[data-tabs]');
      if (!wrap) return;
      const index = Number(trigger.getAttribute('data-tab'));
      wrap.querySelectorAll('[data-tab]').forEach((btn) => {
        const active = Number(btn.getAttribute('data-tab')) === index;
        btn.setAttribute('aria-selected', String(active));
        btn.classList.toggle('border-brand-500', active);
        btn.classList.toggle('text-brand-600', active);
        btn.classList.toggle('dark:text-brand-400', active);
        btn.classList.toggle('border-transparent', !active);
        btn.classList.toggle('text-muted', !active);
        btn.classList.toggle('hover:border-gray-300', !active);
        btn.classList.toggle('hover:text-body', !active);
        btn.classList.toggle('dark:hover:border-gray-700', !active);
      });
      wrap.querySelectorAll('[data-tab-panel]').forEach((panel) => {
        panel.classList.toggle('hidden', Number(panel.getAttribute('data-tab-panel')) !== index);
      });
      if (typeof global.onTabChange === 'function') global.onTabChange(index, wrap);
      return;
    }

    const action = trigger.getAttribute('data-action');
    const num = (name) => {
      const v = trigger.getAttribute(name);
      return v === null || v === '' ? null : Number(v);
    };

    switch (action) {
      case 'toggle-dark':
        UIState.toggleDarkMode();
        if (SHELL === 'public') {
          updateNavbar();
          bindNavbarScroll();
        } else if (SHELL === 'app') updateTopbar();
        if (typeof global.onThemeChange === 'function') setTimeout(global.onThemeChange, 50);
        break;
      case 'toggle-lang':
      case 'toggle-menu': {
        e.stopPropagation();
        const sel = trigger.getAttribute('data-menu');
        const menu = sel && document.querySelector(sel);
        closeAllMenus(menu);
        if (menu) menu.classList.toggle('hidden');
        break;
      }
      case 'set-lang':
        e.stopPropagation();
        closeAllMenus();
        if (global.I18n) global.I18n.setLang(trigger.getAttribute('data-lang'));
        break;
      case 'toggle-mobile-menu': {
        const menu = document.getElementById('fl-mobile-menu');
        if (!menu) break;
        menu.classList.toggle('hidden');
        // O botão vira "x" com o menu aberto, igual ao React.
        const svg = trigger.querySelector('svg');
        if (svg) svg.outerHTML = icon(menu.classList.contains('hidden') ? 'menu' : 'x', { size: 22 });
        break;
      }
      case 'toggle-sidebar':
        UIState.toggleSidebar();
        updateSidebar();
        break;
      case 'toggle-sidebar-responsive':
        if (window.innerWidth < 1024) UIState.toggleSidebarMobile();
        else {
          UIState.toggleSidebar();
          updateSidebar();
        }
        break;
      case 'close-sidebar-mobile':
        UIState.toggleSidebarMobile(false);
        break;
      case 'logout':
        Auth.logout();
        window.location.href = 'login.html';
        break;
      case 'accept-cookies':
        UIState.acceptCookies();
        updateCookieBanner();
        break;
      case 'decline-cookies':
        UIState.declineCookies();
        updateCookieBanner();
        break;
      case 'open-cookie-banner':
        UIState.openCookieBanner();
        updateCookieBanner();
        break;

      // ---- Ações de domínio, iguais em todas as telas ----
      case 'fuel-new':
        openFuelDialog({ vehicleId: num('data-vehicle') });
        break;
      case 'fuel-remove':
        FL.removeFuel(num('data-fuel'));
        rerender();
        break;
      case 'trip-new':
        openTripStartDialog({ vehicleId: num('data-vehicle') });
        break;
      case 'trip-close':
        openTripCloseDialog(num('data-trip'));
        break;
      case 'order-new':
        openOrderDialog({ vehicleId: num('data-vehicle') });
        break;
      case 'order-start':
        FL.setOrderStatus(num('data-order'), 'em-execucao');
        rerender();
        break;
      case 'order-complete':
        openOrderCompleteDialog(num('data-order'));
        break;
      case 'order-remove':
        FL.removeOrder(num('data-order'));
        notify(t('maintenance.removed'), 'success');
        rerender();
        break;
      case 'assign-driver':
        openDriverAssign(num('data-vehicle'));
        break;
    }
  }

  // ============================================================
  // Init
  // ============================================================
  function buildPublicShell(inner) {
    return (
      `<div class="flex min-h-screen flex-col overflow-x-hidden" style="background-color:var(--tx-body-bg)">` +
      `<header id="fl-navbar" class="sticky top-0 z-40 border-b transition-colors"></header>` +
      `<main id="fl-main" class="flex-1">${inner}</main>` +
      `<footer id="fl-footer" class="border-t border-themed surface-card"></footer>` +
      `<div id="fl-cookie"></div>` +
      `<div id="fl-toast-stack" class="pointer-events-none fixed top-4 right-4 z-[100] flex flex-col gap-2"></div>` +
      `</div>`
    );
  }

  function buildAppShell(inner) {
    return (
      `<div class="flex h-screen overflow-hidden" style="background-color:var(--tx-body-bg)">` +
      `<aside id="fl-sidebar" class="surface-sidebar fixed left-0 top-0 z-50 flex h-screen flex-col overflow-y-hidden border-r px-4 transition-transform duration-300 -translate-x-full lg:static lg:translate-x-0" style="width:280px"></aside>` +
      `<div id="fl-sidebar-overlay" class="fixed inset-0 z-40 bg-gray-900/50 lg:hidden hidden" data-action="close-sidebar-mobile"></div>` +
      `<div class="relative flex flex-1 flex-col overflow-x-hidden overflow-y-auto">` +
      `<header id="fl-topbar" class="surface-header sticky top-0 z-30 flex w-full border-b"></header>` +
      `<main class="flex-1"><div class="mx-auto max-w-screen-2xl p-4 md:p-6 2xl:p-10">${inner}</div></main>` +
      `<footer id="fl-app-footer" class="surface-header border-t px-4 py-4 md:px-6 2xl:px-10"></footer>` +
      `</div>` +
      `<div id="fl-cookie"></div>` +
      `<div id="fl-toast-stack" class="pointer-events-none fixed top-4 right-4 z-[100] flex flex-col gap-2"></div>` +
      `</div>`
    );
  }

  function buildBlankShell(inner) {
    return (
      `<div class="overflow-x-hidden">` +
      inner +
      `<div id="fl-toast-stack" class="pointer-events-none fixed top-4 right-4 z-[100] flex flex-col gap-2"></div></div>`
    );
  }

  function rerender() {
    if (typeof global.renderPage === 'function') global.renderPage();
  }

  function init() {
    const app = document.getElementById('app');
    if (!app) return;

    if (SHELL === 'app' || document.body.getAttribute('data-guard') === 'true') {
      if (!Auth.requireAuth()) return;
    }

    const inner = app.innerHTML;
    if (SHELL === 'app') app.outerHTML = buildAppShell(inner);
    else if (SHELL === 'blank') app.outerHTML = buildBlankShell(inner);
    else app.outerHTML = buildPublicShell(inner);

    global.UIToast = notify;
    global.notify = notify;

    const renderChrome = () => {
      if (SHELL === 'public') {
        updateNavbar();
        bindNavbarScroll();
        updateFooter();
        updateCookieBanner();
      } else if (SHELL === 'app') {
        updateSidebar();
        updateTopbar();
        updateAppFooter();
        updateSidebarMobile();
        updateCookieBanner();
      }
    };
    renderChrome();

    document.addEventListener('i18n:changed', () => {
      renderChrome();
      rerender();
    });

    UIState.subscribe(() => {
      if (SHELL === 'app') updateSidebarMobile();
    });

    // A sidebar e o sino acompanham o store: contadores de ordem e pendência.
    if (SHELL === 'app') {
      FL.subscribe(() => {
        updateSidebar();
        updateTopbar();
      });
    }

    document.addEventListener('click', handleClick);
    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      closeAllMenus();
      if (dialogOpen()) closeDialog();
      if (UIState.get().sidebarMobileOpen) UIState.toggleSidebarMobile(false);
    });

    // O banner de cookies aparece na primeira visita do site público (sem
    // escolha registrada). A operação não mostra banner, igual ao React.
    if (SHELL === 'public' && !UIState.get().cookiesAccepted) {
      setTimeout(() => {
        UIState.openCookieBanner();
        updateCookieBanner();
      }, 800);
    }

    if (global.I18n) global.I18n.whenReady(rerender);
    else rerender();
  }

  // Helpers expostos para as páginas.
  global.UI = {
    t,
    tArr,
    lang,
    esc,
    setTitle,
    control,
    fmt,
    fmtCompact,
    fmtNumber,
    fmtDate,
    fmtDateTime,
    fmtTime,
    km,
    liters,
    kmL,
    perKm,
    icon,
    notify,
    badge,
    avatar,
    initialsOf,
    vehicleStatePill,
    kindBadge,
    orderStatusPill,
    fineStatusPill,
    tripStatusPill,
    severityPill,
    pointsBadge,
    KIND_ICON,
    kpiCard,
    emptyState,
    breadcrumb,
    pageHeader,
    switchToggle,
    filterBar,
    filterSelect,
    tabs,
    chart,
    costChart,
    pendingTitle,
    pendingReasons,
    pendingLine,
    pendingRow,
    serviceAlert,
    vehicleCard,
    checklistBox,
    consumptionTable,
    authShell,
    field,
    errorBox,
    cancelButton,
    submitButton,
    mountDialog,
    closeDialog,
    openFuelDialog,
    openTripStartDialog,
    openTripCloseDialog,
    openOrderDialog,
    openOrderCompleteDialog,
    openDriverAssign,
    pendingList,
    rerender,
  };

  global.Layout = {
    init,
    updateNavbar,
    updateFooter,
    updateSidebar,
    updateTopbar,
    updateCookieBanner,
  };

  if (document.getElementById('app')) init();
  else document.addEventListener('DOMContentLoaded', init);
})(window);
