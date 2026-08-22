/* ===== Store da frota — porta o useFleetStore do React. Chave "fl-data" =====
   Veículos, motoristas, viagens, manutenções, abastecimentos e multas, mais o
   CRUD e as regras que não podem ser burladas:

   - o hodômetro nunca anda para trás (abastecimento e fechamento de viagem);
   - vincular motorista é exclusivo dos dois lados;
   - a viagem só fecha com o checklist de chegada completo.

   As ações que podem ser recusadas devolvem `{ ok:false, reason, ... }` com o
   que a tela precisa para montar a mensagem certa. Expõe subscribe(cb) para as
   páginas reagirem a cada mutação. */
(function (global) {
  const STORAGE_KEY = 'fl-data';

  const nextId = (rows) => (rows.length ? Math.max.apply(null, rows.map((r) => r.id)) + 1 : 1);

  function seed() {
    return {
      vehicles: Data.VEHICLES.map((v) => Object.assign({}, v, { seeds: v.seeds.slice() })),
      drivers: Data.DRIVERS.map((d) => Object.assign({}, d)),
      trips: Data.TRIPS.map((t) =>
        Object.assign({}, t, { checklistOut: t.checklistOut.slice(), checklistIn: t.checklistIn.slice() })
      ),
      maintenances: Data.MAINTENANCES.map((m) => Object.assign({}, m)),
      fuels: Data.FUELS.map((f) => Object.assign({}, f)),
      fines: Data.FINES.map((f) => Object.assign({}, f)),
      company: Object.assign({}, Data.COMPANY),
      alerts: Object.assign({}, Data.ALERTS),
    };
  }

  let state = seed();
  const listeners = new Set();

  function load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const p = JSON.parse(raw);
        state = {
          vehicles: p.vehicles || state.vehicles,
          drivers: p.drivers || state.drivers,
          trips: p.trips || state.trips,
          maintenances: p.maintenances || state.maintenances,
          fuels: p.fuels || state.fuels,
          fines: p.fines || state.fines,
          company: p.company || state.company,
          alerts: p.alerts || state.alerts,
        };
      }
    } catch (_) {}
  }

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (_) {}
  }

  function emit() {
    persist();
    Array.from(listeners).forEach((cb) => cb(state));
  }

  function set(patch) {
    state = Object.assign({}, state, patch);
    emit();
  }

  function get() {
    return state;
  }

  function subscribe(cb) {
    listeners.add(cb);
    return () => listeners.delete(cb);
  }

  /** Conjunto de dados no formato que `query.js` espera. */
  function dataset() {
    return {
      vehicles: state.vehicles,
      drivers: state.drivers,
      trips: state.trips,
      maintenances: state.maintenances,
      fuels: state.fuels,
      fines: state.fines,
    };
  }

  // ---- Veículos -----------------------------------------------------------

  function addVehicle(data) {
    const id = nextId(state.vehicles);
    const vehicle = {
      id,
      slug: Query.slugify(`${data.brand} ${data.model} ${data.plate}`) || `veiculo-${id}`,
      plate: String(data.plate).toUpperCase(),
      model: data.model,
      brand: data.brand,
      year: data.year,
      kind: data.kind,
      state: data.state,
      odometer: data.odometer,
      tankLiters: Data.KIND_PROFILE[data.kind].tank,
      seeds: [`veic-${id}-a`, `veic-${id}-b-patio`, `veic-${id}-c`],
      acquiredAt: new Date().toISOString(),
      insuranceUntil: data.insuranceUntil,
      licenseUntil: data.licenseUntil,
      driverId: null,
    };
    set({ vehicles: state.vehicles.concat([vehicle]) });
    if (data.driverId !== null && data.driverId !== undefined) assignDriver(id, data.driverId);
    return vehicle;
  }

  function updateVehicle(id, patch) {
    const rest = Object.assign({}, patch);
    const driverId = rest.driverId;
    delete rest.driverId;
    set({ vehicles: state.vehicles.map((v) => (v.id === id ? Object.assign({}, v, rest) : v)) });
    // O vínculo nunca é gravado direto: passa sempre pelo assignDriver.
    if (driverId !== undefined) assignDriver(id, driverId);
  }

  function removeVehicle(id) {
    set({
      vehicles: state.vehicles.filter((v) => v.id !== id),
      drivers: state.drivers.map((d) => (d.vehicleId === id ? Object.assign({}, d, { vehicleId: null }) : d)),
      trips: state.trips.filter((t) => t.vehicleId !== id),
      maintenances: state.maintenances.filter((m) => m.vehicleId !== id),
      fuels: state.fuels.filter((f) => f.vehicleId !== id),
      fines: state.fines.filter((f) => f.vehicleId !== id),
    });
  }

  function setVehicleState(id, vehicleState) {
    set({ vehicles: state.vehicles.map((v) => (v.id === id ? Object.assign({}, v, { state: vehicleState }) : v)) });
  }

  // ---- Motoristas ---------------------------------------------------------

  function addDriver(data) {
    const id = nextId(state.drivers);
    const driver = {
      id,
      name: data.name,
      avatar: Data.flImage(`motorista-${id}-avatar`, 160, 160),
      license: data.license,
      licenseKind: data.licenseKind,
      licenseUntil: data.licenseUntil,
      points: 0,
      phone: data.phone,
      hiredAt: new Date().toISOString(),
      vehicleId: null,
      active: data.active,
    };
    set({ drivers: state.drivers.concat([driver]) });
    if (data.vehicleId !== null && data.vehicleId !== undefined) assignDriver(data.vehicleId, id);
    return driver;
  }

  function updateDriver(id, patch) {
    const rest = Object.assign({}, patch);
    const vehicleId = rest.vehicleId;
    delete rest.vehicleId;
    set({ drivers: state.drivers.map((d) => (d.id === id ? Object.assign({}, d, rest) : d)) });
    if (vehicleId !== undefined) {
      const current = state.drivers.find((d) => d.id === id);
      if (current && current.vehicleId !== null && current.vehicleId !== vehicleId) {
        // Solta o veículo que este motorista ocupava.
        assignDriver(current.vehicleId, null);
      }
      if (vehicleId !== null) assignDriver(vehicleId, id);
    }
  }

  function removeDriver(id) {
    set({
      drivers: state.drivers.filter((d) => d.id !== id),
      vehicles: state.vehicles.map((v) => (v.driverId === id ? Object.assign({}, v, { driverId: null }) : v)),
    });
  }

  /**
   * Vincular é exclusivo dos dois lados: ao ligar motorista e veículo, o
   * veículo anterior do motorista e o motorista anterior do veículo ficam
   * livres. Nunca sobra um vínculo pendurado.
   */
  function assignDriver(vehicleId, driverId) {
    const vehicles = state.vehicles.slice();
    const drivers = state.drivers.slice();
    const vehicle = vehicles.find((v) => v.id === vehicleId);
    if (!vehicle) return;

    const previousDriverId = vehicle.driverId;
    const linked = driverId !== null ? drivers.find((d) => d.id === driverId) : undefined;
    const previousVehicleId = linked && linked.vehicleId != null ? linked.vehicleId : null;

    const nextVehicles = vehicles.map((v) => {
      if (v.id === vehicleId) return Object.assign({}, v, { driverId });
      // O veículo que o motorista ocupava antes fica sem motorista.
      if (driverId !== null && v.id === previousVehicleId) return Object.assign({}, v, { driverId: null });
      return v;
    });

    const nextDrivers = drivers.map((d) => {
      if (driverId !== null && d.id === driverId) return Object.assign({}, d, { vehicleId });
      // O motorista que estava neste veículo fica sem veículo.
      if (previousDriverId !== null && d.id === previousDriverId && d.id !== driverId) {
        return Object.assign({}, d, { vehicleId: null });
      }
      return d;
    });

    set({ vehicles: nextVehicles, drivers: nextDrivers });
  }

  // ---- Viagens ------------------------------------------------------------

  function addTrip(data) {
    const vehicle = state.vehicles.find((v) => v.id === data.vehicleId);
    if (!vehicle) return { ok: false, reason: 'notFound' };
    // A saída também é uma leitura de hodômetro: não pode ser menor.
    if (data.kmStart < vehicle.odometer) {
      return { ok: false, reason: 'odometer', current: vehicle.odometer, given: data.kmStart };
    }
    const trip = {
      id: nextId(state.trips),
      vehicleId: data.vehicleId,
      driverId: data.driverId,
      origin: data.origin,
      destination: data.destination,
      startAt: new Date().toISOString(),
      endAt: null,
      kmStart: data.kmStart,
      kmEnd: null,
      cargo: data.cargo,
      checklistOut: data.checklistOut.slice(),
      checklistIn: [],
    };
    set({
      trips: [trip].concat(state.trips),
      vehicles: state.vehicles.map((v) =>
        v.id === data.vehicleId ? Object.assign({}, v, { odometer: data.kmStart }) : v
      ),
    });
    return { ok: true };
  }

  function toggleChecklist(tripId, side, item) {
    const key = side === 'out' ? 'checklistOut' : 'checklistIn';
    set({
      trips: state.trips.map((t) => {
        if (t.id !== tripId) return t;
        const list = t[key];
        const patch = {};
        patch[key] = list.indexOf(item) !== -1 ? list.filter((i) => i !== item) : list.concat([item]);
        return Object.assign({}, t, patch);
      }),
    });
  }

  /**
   * Fechar a viagem exige as duas coisas: checklist de chegada completo e
   * hodômetro à frente do atual.
   */
  function closeTrip(tripId, kmEnd) {
    const trip = state.trips.find((t) => t.id === tripId);
    if (!trip) return { ok: false, reason: 'notFound' };

    if (!Query.checklistComplete(trip.checklistIn, Data.CHECKLIST_IN)) {
      return {
        ok: false,
        reason: 'checklist',
        missing: Data.CHECKLIST_IN.filter((i) => trip.checklistIn.indexOf(i) === -1),
      };
    }

    const vehicle = state.vehicles.find((v) => v.id === trip.vehicleId);
    const current = Math.max(vehicle ? vehicle.odometer : 0, trip.kmStart);
    if (kmEnd < current) {
      return { ok: false, reason: 'odometer', current, given: kmEnd };
    }

    set({
      trips: state.trips.map((t) =>
        t.id === tripId ? Object.assign({}, t, { endAt: new Date().toISOString(), kmEnd }) : t
      ),
      vehicles: state.vehicles.map((v) => (v.id === trip.vehicleId ? Object.assign({}, v, { odometer: kmEnd }) : v)),
    });
    return { ok: true };
  }

  function removeTrip(id) {
    set({ trips: state.trips.filter((t) => t.id !== id) });
  }

  // ---- Manutenção ---------------------------------------------------------

  function openOrder(data) {
    const order = {
      id: nextId(state.maintenances),
      vehicleId: data.vehicleId,
      kind: data.kind,
      item: data.item,
      status: 'aberta',
      openedAt: new Date().toISOString(),
      doneAt: null,
      odometer: data.odometer,
      cost: data.cost,
      workshop: data.workshop,
      nextKm: null,
      nextAt: null,
    };
    set({ maintenances: [order].concat(state.maintenances) });
    return order;
  }

  function setOrderStatus(id, status) {
    set({
      maintenances: state.maintenances.map((m) =>
        m.id === id
          ? Object.assign({}, m, {
              status,
              doneAt: status === 'concluida' ? m.doneAt || new Date().toISOString() : null,
            })
          : m
      ),
    });
  }

  function completeOrder(id, data) {
    set({
      maintenances: state.maintenances.map((m) =>
        m.id === id
          ? Object.assign({}, m, {
              status: 'concluida',
              doneAt: new Date().toISOString(),
              cost: data.cost,
              nextKm: data.nextKm,
              nextAt: data.nextAt,
            })
          : m
      ),
    });
  }

  function removeOrder(id) {
    set({ maintenances: state.maintenances.filter((m) => m.id !== id) });
  }

  // ---- Abastecimento ------------------------------------------------------

  /** O hodômetro nunca anda para trás: leitura menor que a atual é recusada. */
  function addFuel(data) {
    const vehicle = state.vehicles.find((v) => v.id === data.vehicleId);
    if (!vehicle) return { ok: false, reason: 'notFound' };
    if (data.odometer < vehicle.odometer) {
      return { ok: false, reason: 'odometer', current: vehicle.odometer, given: data.odometer };
    }
    const fuel = {
      id: nextId(state.fuels),
      vehicleId: data.vehicleId,
      driverId: data.driverId,
      at: new Date().toISOString(),
      liters: data.liters,
      pricePerLiter: data.pricePerLiter,
      odometer: data.odometer,
      station: data.station,
      full: data.full,
    };
    set({
      fuels: [fuel].concat(state.fuels),
      vehicles: state.vehicles.map((v) =>
        v.id === data.vehicleId ? Object.assign({}, v, { odometer: data.odometer }) : v
      ),
    });
    return { ok: true };
  }

  function removeFuel(id) {
    set({ fuels: state.fuels.filter((f) => f.id !== id) });
  }

  // ---- Multas -------------------------------------------------------------

  function addFine(data) {
    const fine = {
      id: nextId(state.fines),
      vehicleId: data.vehicleId,
      driverId: data.driverId,
      at: new Date().toISOString(),
      code: data.code,
      description: data.description,
      points: data.points,
      amount: data.amount,
      dueAt: data.dueAt,
      status: 'aberta',
    };
    set({ fines: [fine].concat(state.fines) });
    return fine;
  }

  function setFineStatus(id, status) {
    set({ fines: state.fines.map((f) => (f.id === id ? Object.assign({}, f, { status }) : f)) });
  }

  function removeFine(id) {
    set({ fines: state.fines.filter((f) => f.id !== id) });
  }

  function updateCompany(patch) {
    set({ company: Object.assign({}, state.company, patch) });
  }

  function updateAlerts(patch) {
    set({ alerts: Object.assign({}, state.alerts, patch) });
  }

  function reset() {
    state = seed();
    emit();
  }

  load();

  global.FL = {
    get,
    dataset,
    subscribe,
    addVehicle,
    updateVehicle,
    removeVehicle,
    setVehicleState,
    addDriver,
    updateDriver,
    removeDriver,
    assignDriver,
    addTrip,
    toggleChecklist,
    closeTrip,
    removeTrip,
    openOrder,
    setOrderStatus,
    completeOrder,
    removeOrder,
    addFuel,
    removeFuel,
    addFine,
    setFineStatus,
    removeFine,
    updateCompany,
    updateAlerts,
    reset,
  };
})(window);
