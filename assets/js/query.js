/* ===== Consultas derivadas — porta o React src/data/query.ts =====
   Consumo (km/l), custo por km, vencimento de preventiva, painel de pendências
   e pontuação da CNH nascem aqui. Nenhum destes números é gravado: o KPI, a
   tabela e o gráfico chamam sempre a mesma função. */
(function (global) {
  /** Acima disto o motorista aparece marcado na listagem. */
  const POINTS_LIMIT = 20;

  // ---- Lookups ------------------------------------------------------------

  function vehicleById(list, id) {
    if (id === null || id === undefined) return undefined;
    return list.find((v) => v.id === id);
  }

  function vehicleBySlug(list, slug) {
    return list.find((v) => v.slug === slug || String(v.id) === String(slug));
  }

  function driverById(list, id) {
    if (id === null || id === undefined) return undefined;
    return list.find((d) => d.id === id);
  }

  function tripById(list, id) {
    return list.find((t) => t.id === id);
  }

  function maintenanceById(list, id) {
    return list.find((m) => m.id === id);
  }

  function vehicleLabel(v) {
    return `${v.plate} — ${v.brand} ${v.model}`;
  }

  // ---- Datas --------------------------------------------------------------

  const DAY = 86400000;

  /** Dias inteiros até a data (negativo = já passou). */
  function daysUntil(iso, now) {
    const target = new Date(iso);
    target.setHours(0, 0, 0, 0);
    const today = new Date(now || new Date());
    today.setHours(0, 0, 0, 0);
    return Math.round((target.getTime() - today.getTime()) / DAY);
  }

  const PERIOD_KEYS = ['mes', '30d', '90d', 'ano'];

  /** Intervalo de um período nomeado, sempre terminando agora. */
  function periodRange(key, now) {
    const base = now || new Date();
    const to = new Date(base);
    const from = new Date(base);
    if (key === 'mes') {
      from.setDate(1);
      from.setHours(0, 0, 0, 0);
    } else if (key === '30d') {
      from.setDate(from.getDate() - 30);
    } else if (key === '90d') {
      from.setDate(from.getDate() - 90);
    } else {
      from.setMonth(0, 1);
      from.setHours(0, 0, 0, 0);
    }
    return { from: from.toISOString(), to: to.toISOString() };
  }

  function inRange(iso, range) {
    if (!iso) return false;
    return iso >= range.from && iso <= range.to;
  }

  // ---- Consumo (km/l) -----------------------------------------------------
  // Regra: o consumo só fecha entre dois abastecimentos com tanque cheio. Um
  // abastecimento parcial não fecha nada — os litros dele ficam acumulados e
  // entram na conta do próximo cheio. O número nunca é gravado.

  /**
   * Extrato de abastecimento de UM veículo, em ordem cronológica, com o consumo
   * calculado onde ele existe.
   */
  function consumptionRows(fuels, vehicleId) {
    const list = fuels
      .filter((f) => f.vehicleId === vehicleId)
      .slice()
      .sort((a, b) => a.odometer - b.odometer || (a.at < b.at ? -1 : 1));

    const rows = [];
    let lastFullOdometer = null;
    let pendingLiters = 0;

    for (const fuel of list) {
      pendingLiters += fuel.liters;

      if (!fuel.full) {
        // Parcial: acumula e segue — nada a calcular ainda.
        rows.push({ fuel, km: null, liters: pendingLiters, kmL: null, partial: true });
        continue;
      }

      const km = lastFullOdometer !== null ? fuel.odometer - lastFullOdometer : null;
      const kmL = km !== null && km > 0 && pendingLiters > 0 ? km / pendingLiters : null;
      rows.push({ fuel, km, liters: pendingLiters, kmL, partial: false });

      lastFullOdometer = fuel.odometer;
      pendingLiters = 0;
    }

    return rows;
  }

  /** Consumo médio do veículo: km fechados dividido pelos litros dessas janelas. */
  function averageConsumption(fuels, vehicleId) {
    let km = 0;
    let liters = 0;
    for (const row of consumptionRows(fuels, vehicleId)) {
      if (row.kmL === null || row.km === null) continue;
      km += row.km;
      liters += row.liters;
    }
    return liters > 0 ? km / liters : null;
  }

  /** Consumo médio da frota inteira — mesma conta, somando todos os veículos. */
  function fleetConsumption(fuels, vehicles) {
    let km = 0;
    let liters = 0;
    for (const v of vehicles) {
      for (const row of consumptionRows(fuels, v.id)) {
        if (row.kmL === null || row.km === null) continue;
        km += row.km;
        liters += row.liters;
      }
    }
    return liters > 0 ? km / liters : null;
  }

  /** Consumo médio por tipo de veículo — comparar caminhão com carro não ajuda. */
  function consumptionByKind(fuels, vehicles) {
    const kinds = ['leve', 'utilitario', 'caminhao', 'onibus'];
    return kinds.map((kind) => ({
      kind,
      kmL: fleetConsumption(
        fuels,
        vehicles.filter((v) => v.kind === kind)
      ),
    }));
  }

  function fuelCost(f) {
    return f.liters * f.pricePerLiter;
  }

  // ---- Km rodado ----------------------------------------------------------
  // O hodômetro é a fonte: cada viagem e cada abastecimento é uma leitura. O km
  // do período é a leitura do fim menos a leitura do começo.

  function readingsOf(vehicle, trips, fuels, now) {
    const rows = [{ at: (now || new Date()).toISOString(), km: vehicle.odometer }];
    for (const t of trips) {
      if (t.vehicleId !== vehicle.id) continue;
      rows.push({ at: t.startAt, km: t.kmStart });
      if (t.endAt && t.kmEnd !== null) rows.push({ at: t.endAt, km: t.kmEnd });
    }
    for (const f of fuels) {
      if (f.vehicleId !== vehicle.id) continue;
      rows.push({ at: f.at, km: f.odometer });
    }
    return rows.sort((a, b) => (a.at < b.at ? -1 : 1));
  }

  /**
   * Km rodados no período: hodômetro no fim menos hodômetro no começo. Sem
   * leitura anterior ao começo, o ponto de partida é a primeira leitura dentro
   * do período — nunca se inventa quilometragem.
   */
  function kmDriven(data, range, vehicleId) {
    const vehicles = vehicleId ? data.vehicles.filter((v) => v.id === vehicleId) : data.vehicles;
    let total = 0;

    // A leitura sintética "hodômetro agora" precisa entrar ou ficar de fora por
    // inteiro. O `to` do período nasce alguns milissegundos antes desta conta,
    // então comparar com um `new Date()` por veículo faria o total oscilar de
    // recarga para recarga. Numa janela que termina agora as duas pontas empatam;
    // numa janela já encerrada a leitura continua de fora.
    const now = Date.now();
    const toMs = Date.parse(range.to);
    const at = new Date(toMs >= now - 1000 ? toMs : now);

    for (const v of vehicles) {
      const readings = readingsOf(v, data.trips, data.fuels, at);
      let start = null;
      let end = null;
      let firstInside = null;

      for (const r of readings) {
        if (r.at < range.from) {
          start = start === null ? r.km : Math.max(start, r.km);
          continue;
        }
        if (r.at > range.to) break;
        if (firstInside === null) firstInside = r.km;
        end = end === null ? r.km : Math.max(end, r.km);
      }

      // Nada dentro do período: o veículo não gerou leitura, então não rodou.
      if (end === null) continue;
      const from = start !== null ? start : firstInside;
      if (from !== null && end > from) total += end - from;
    }

    return total;
  }

  // ---- Custo por km -------------------------------------------------------
  // (manutenção + combustível + multas) / km rodado no período. O KPI, a tabela
  // e o gráfico chamam esta mesma função.

  function costBreakdown(data, range, vehicleId) {
    const sameVehicle = (id) => vehicleId === undefined || vehicleId === null || id === vehicleId;

    const maintenance = data.maintenances
      .filter((m) => sameVehicle(m.vehicleId) && inRange(m.doneAt !== null ? m.doneAt : m.openedAt, range))
      .reduce((sum, m) => sum + m.cost, 0);

    const fuel = data.fuels
      .filter((f) => sameVehicle(f.vehicleId) && inRange(f.at, range))
      .reduce((sum, f) => sum + fuelCost(f), 0);

    // Multa recorrida ainda não é despesa: fica de fora até o recurso ser julgado.
    const fines = data.fines
      .filter((f) => sameVehicle(f.vehicleId) && f.status !== 'recorrida' && inRange(f.at, range))
      .reduce((sum, f) => sum + f.amount, 0);

    const km = kmDriven(data, range, vehicleId);
    const total = maintenance + fuel + fines;

    return { maintenance, fuel, fines, total, km, perKm: km > 0 ? total / km : null };
  }

  /** Série mensal do custo por categoria — mesma função, um mês de cada vez. */
  function costSeries(data, months, lang, vehicleId) {
    const points = [];
    const now = new Date();

    for (let i = months - 1; i >= 0; i--) {
      const from = new Date(now.getFullYear(), now.getMonth() - i, 1, 0, 0, 0, 0);
      const to = new Date(now.getFullYear(), now.getMonth() - i + 1, 0, 23, 59, 59, 999);
      const range = { from: from.toISOString(), to: to.toISOString() };
      const label = new Intl.DateTimeFormat(lang === 'pt-BR' ? 'pt-BR' : lang === 'es' ? 'es-ES' : 'en-US', {
        month: 'short',
      }).format(from);
      points.push(Object.assign({ label, from: range.from, to: range.to }, costBreakdown(data, range, vehicleId)));
    }

    return points;
  }

  // ---- Manutenção preventiva ---------------------------------------------

  /** A preventiva concluída mais recente que deixou o próximo vencimento marcado. */
  function nextService(maintenances, vehicleId) {
    return maintenances
      .filter(
        (m) =>
          m.vehicleId === vehicleId &&
          m.kind === 'preventiva' &&
          m.status === 'concluida' &&
          (m.nextKm !== null || m.nextAt !== null)
      )
      .sort((a, b) => ((a.doneAt || a.openedAt) < (b.doneAt || b.openedAt) ? 1 : -1))[0];
  }

  /**
   * Compara o plano preventivo com o hodômetro atual e com hoje. As duas
   * condições são independentes: o alerta precisa dizer qual delas disparou.
   */
  function serviceDue(vehicle, service, kmAhead, daysAhead) {
    const kmLeft = service && service.nextKm !== null && service.nextKm !== undefined ? service.nextKm - vehicle.odometer : null;
    const daysLeft = service && service.nextAt !== null && service.nextAt !== undefined ? daysUntil(service.nextAt) : null;

    const reasons = [];
    if (kmLeft !== null && kmLeft <= kmAhead) reasons.push('km');
    if (daysLeft !== null && daysLeft <= daysAhead) reasons.push('date');

    const overdue = (kmLeft !== null && kmLeft < 0) || (daysLeft !== null && daysLeft < 0);
    return { reasons, kmLeft, daysLeft, due: reasons.length > 0, overdue };
  }

  // ---- Painel único de pendências ----------------------------------------
  // Preventiva vencendo, CNH, seguro e licenciamento no mesmo lugar, ordenados
  // por urgência. Km viram "dias equivalentes" para as duas escalas se comparar.

  function severityOf(rank, daysAhead) {
    if (rank < 0) return 'vencido';
    if (rank <= daysAhead / 3) return 'critico';
    return 'atencao';
  }

  function pendencies(data, kmAhead, daysAhead) {
    const rows = [];
    // Km por dia equivalente: converte a folga em km numa escala comparável a dias.
    const kmPerDay = kmAhead / Math.max(daysAhead, 1);

    for (const v of data.vehicles) {
      if (v.state === 'vendido') continue;

      // Preventiva
      const service = nextService(data.maintenances, v.id);
      const due = serviceDue(v, service, kmAhead, daysAhead);
      if (service && due.due) {
        const kmRank = due.kmLeft !== null && due.reasons.indexOf('km') !== -1 ? due.kmLeft / kmPerDay : Infinity;
        const dayRank = due.daysLeft !== null && due.reasons.indexOf('date') !== -1 ? due.daysLeft : Infinity;
        const rank = Math.min(kmRank, dayRank);
        rows.push({
          id: 'prev-' + service.id,
          kind: 'preventiva',
          severity: severityOf(rank, daysAhead),
          vehicleId: v.id,
          driverId: null,
          subject: v.plate,
          itemKey: service.item,
          reasons: due.reasons,
          kmLeft: due.kmLeft,
          daysLeft: due.daysLeft,
          maintenanceId: service.id,
          rank,
        });
      }

      // Seguro
      const insurance = daysUntil(v.insuranceUntil);
      if (insurance <= daysAhead) {
        rows.push({
          id: 'seg-' + v.id,
          kind: 'seguro',
          severity: severityOf(insurance, daysAhead),
          vehicleId: v.id,
          driverId: null,
          subject: v.plate,
          itemKey: null,
          reasons: ['date'],
          kmLeft: null,
          daysLeft: insurance,
          maintenanceId: null,
          rank: insurance,
        });
      }

      // Licenciamento
      const license = daysUntil(v.licenseUntil);
      if (license <= daysAhead) {
        rows.push({
          id: 'lic-' + v.id,
          kind: 'licenciamento',
          severity: severityOf(license, daysAhead),
          vehicleId: v.id,
          driverId: null,
          subject: v.plate,
          itemKey: null,
          reasons: ['date'],
          kmLeft: null,
          daysLeft: license,
          maintenanceId: null,
          rank: license,
        });
      }
    }

    // CNH
    for (const d of data.drivers) {
      if (!d.active) continue;
      const left = daysUntil(d.licenseUntil);
      if (left > daysAhead) continue;
      rows.push({
        id: 'cnh-' + d.id,
        kind: 'cnh',
        severity: severityOf(left, daysAhead),
        vehicleId: d.vehicleId,
        driverId: d.id,
        subject: d.name,
        itemKey: null,
        reasons: ['date'],
        kmLeft: null,
        daysLeft: left,
        maintenanceId: null,
        rank: left,
      });
    }

    return rows.sort((a, b) => a.rank - b.rank);
  }

  // ---- Motoristas ---------------------------------------------------------

  /** Pontuação da CNH: soma das multas não recorridas. Nunca é gravada. */
  function driverPoints(fines, driverId) {
    return fines
      .filter((f) => f.driverId === driverId && f.status !== 'recorrida')
      .reduce((sum, f) => sum + f.points, 0);
  }

  function isPointsCritical(fines, driverId) {
    return driverPoints(fines, driverId) > POINTS_LIMIT;
  }

  function driverFines(fines, driverId) {
    return fines.filter((f) => f.driverId === driverId).sort((a, b) => (a.at < b.at ? 1 : -1));
  }

  // ---- Viagens ------------------------------------------------------------

  function tripStatus(t) {
    return t.endAt === null || t.kmEnd === null ? 'em-curso' : 'concluida';
  }

  function tripKm(t) {
    return t.kmEnd === null ? null : t.kmEnd - t.kmStart;
  }

  /** A viagem só fecha com o checklist de chegada completo. */
  function checklistComplete(marked, items) {
    return items.every((i) => marked.indexOf(i) !== -1);
  }

  function openTrips(trips) {
    return trips.filter((t) => tripStatus(t) === 'em-curso');
  }

  /** Viagem em curso de um veículo — impede duas viagens abertas ao mesmo tempo. */
  function openTripOf(trips, vehicleId) {
    return trips.find((t) => t.vehicleId === vehicleId && tripStatus(t) === 'em-curso');
  }

  // ---- Multas -------------------------------------------------------------

  function openFines(fines) {
    return fines.filter((f) => f.status === 'aberta' || f.status === 'vencida');
  }

  function finesTotal(fines) {
    return fines.reduce((sum, f) => sum + f.amount, 0);
  }

  // ---- Recortes por veículo ----------------------------------------------

  function vehicleTrips(trips, vehicleId) {
    return trips.filter((t) => t.vehicleId === vehicleId).sort((a, b) => (a.startAt < b.startAt ? 1 : -1));
  }

  function vehicleMaintenances(maintenances, vehicleId) {
    return maintenances.filter((m) => m.vehicleId === vehicleId).sort((a, b) => (a.openedAt < b.openedAt ? 1 : -1));
  }

  function vehicleFuels(fuels, vehicleId) {
    return fuels.filter((f) => f.vehicleId === vehicleId).sort((a, b) => (a.at < b.at ? 1 : -1));
  }

  function vehicleFines(fines, vehicleId) {
    return fines.filter((f) => f.vehicleId === vehicleId).sort((a, b) => (a.at < b.at ? 1 : -1));
  }

  function lastFuel(fuels, vehicleId) {
    return vehicleFuels(fuels, vehicleId)[0];
  }

  // ---- Números da frota ---------------------------------------------------

  function countByState(vehicles, state) {
    return vehicles.filter((v) => v.state === state).length;
  }

  function countByKind(vehicles) {
    const kinds = ['leve', 'utilitario', 'caminhao', 'onibus'];
    return kinds.map((kind) => ({ kind, count: vehicles.filter((v) => v.kind === kind).length }));
  }

  function totalOdometer(vehicles) {
    return vehicles.reduce((sum, v) => sum + v.odometer, 0);
  }

  function openOrders(maintenances) {
    return maintenances.filter((m) => m.status !== 'concluida').sort((a, b) => (a.openedAt < b.openedAt ? 1 : -1));
  }

  // ---- Formatação específica da frota ------------------------------------

  const LOCALE = { 'pt-BR': 'pt-BR', en: 'en-US', es: 'es-ES' };

  function formatKm(value, lang) {
    return `${new Intl.NumberFormat(LOCALE[lang] || 'pt-BR').format(Math.round(value))} km`;
  }

  function formatLiters(value, lang) {
    return `${new Intl.NumberFormat(LOCALE[lang] || 'pt-BR', { maximumFractionDigits: 1 }).format(value)} L`;
  }

  /** km/l com uma casa; travessão quando ainda não há como calcular. */
  function formatKmL(value, lang) {
    if (value === null || value === undefined) return '—';
    return `${new Intl.NumberFormat(LOCALE[lang] || 'pt-BR', {
      minimumFractionDigits: 1,
      maximumFractionDigits: 1,
    }).format(value)} km/l`;
  }

  /** Custo por km — em centavos por km a diferença aparece. */
  function formatPerKm(value, lang) {
    if (value === null || value === undefined) return '—';
    const cfg =
      lang === 'en'
        ? { locale: 'en-US', currency: 'USD' }
        : lang === 'es'
          ? { locale: 'es-ES', currency: 'EUR' }
          : { locale: 'pt-BR', currency: 'BRL' };
    return new Intl.NumberFormat(cfg.locale, {
      style: 'currency',
      currency: cfg.currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(value);
  }

  function slugify(value) {
    return String(value)
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
  }

  global.Query = {
    POINTS_LIMIT,
    PERIOD_KEYS,
    vehicleById,
    vehicleBySlug,
    driverById,
    tripById,
    maintenanceById,
    vehicleLabel,
    daysUntil,
    periodRange,
    consumptionRows,
    averageConsumption,
    fleetConsumption,
    consumptionByKind,
    fuelCost,
    kmDriven,
    costBreakdown,
    costSeries,
    nextService,
    serviceDue,
    pendencies,
    driverPoints,
    isPointsCritical,
    driverFines,
    tripStatus,
    tripKm,
    checklistComplete,
    openTrips,
    openTripOf,
    openFines,
    finesTotal,
    vehicleTrips,
    vehicleMaintenances,
    vehicleFuels,
    vehicleFines,
    lastFuel,
    countByState,
    countByKind,
    totalOdometer,
    openOrders,
    formatKm,
    formatLiters,
    formatKmL,
    formatPerKm,
    slugify,
  };
})(window);
