const state = {
  beamTypes: [
    { id: crypto.randomUUID(), name: "Type A", e: 210000000000, i: 0.00008, g: 81000000000, as: 0.0032 }
  ],
  spans: [],
  supports: [
    { x: 0, type: "pin" },
    { x: 6, type: "roller" },
    { x: 11, type: "roller" }
  ],
  internalPins: [],
  loads: [
    { id: crypto.randomUUID(), type: "udl", start: 0, end: 6, value: 18, start_value: "", end_value: "" },
    { id: crypto.randomUUID(), type: "point", x: 8.5, value: 30, start: "", end: "", start_value: "", end_value: "" }
  ],
  result: null,
  timing: null,
  pendingSolveStartedAt: null
};

const LOAD_COLOR = "#39FF14";
const LOAD_TEXT_COLOR = "#007600";

state.spans = [
  { length: 6, beam_type_id: state.beamTypes[0].id },
  { length: 5, beam_type_id: state.beamTypes[0].id }
];

ensureBeamTypesPanel();

const elements = {
  beamTypesTable: document.getElementById("beamTypesTable"),
  spansTable: document.getElementById("spansTable"),
  supportsTable: document.getElementById("supportsTable"),
  pinsTable: document.getElementById("pinsTable"),
  loadsTable: document.getElementById("loadsTable"),
  beamSvg: document.getElementById("beamSvg"),
  solverStatus: document.getElementById("solverStatus"),
  extremaCards: document.getElementById("extremaCards"),
  spanSummary: document.getElementById("spanSummary"),
  supportSummary: document.getElementById("supportSummary"),
  debugSummary: document.getElementById("debugSummary"),
  poiTable: document.getElementById("poiTable")
};

document.querySelectorAll("[data-add-row]").forEach((button) => {
  button.addEventListener("click", () => addRow(button.dataset.addRow));
});

function addRow(section) {
  if (section === "beamTypes") state.beamTypes.push(newBeamType(`Type ${state.beamTypes.length + 1}`));
  if (section === "spans") state.spans.push({ length: 4, beam_type_id: defaultBeamTypeId() });
  if (section === "supports") state.supports.push({ x: totalLength(), type: "roller" });
  if (section === "pins") state.internalPins.push({ x: totalLength() / 2, spring_stiffness: 0 });
  if (section === "loads") {
    state.loads.push({
      id: crypto.randomUUID(),
      type: "udl",
      start: 0,
      end: totalLength(),
      value: 10,
      x: "",
      start_value: "",
      end_value: ""
    });
  }
  renderTables();
  queueSolve();
}

function newBeamType(name) {
  return { id: crypto.randomUUID(), name, e: 210000000000, i: 0.00008, g: 81000000000, as: 0.0032 };
}

function defaultBeamTypeId() {
  return state.beamTypes[0]?.id ?? "";
}

function ensurePlotToggle(key, label, checked, insertAfterKey) {
  if (document.querySelector(`[data-plot="${key}"]`)) {
    if (checked) document.querySelector(`[data-plot="${key}"]`).checked = true;
    return;
  }
  const toggleRow = document.querySelector(".output-toggles") || document.querySelector(".toggle-row");
  if (!toggleRow) return;

  const wrapper = document.createElement("label");
  wrapper.innerHTML = `<input type="checkbox" data-plot="${key}" ${checked ? "checked" : ""}> ${label}`;
  const anchor = insertAfterKey ? toggleRow.querySelector(`[data-plot="${insertAfterKey}"]`)?.closest("label") : null;
  if (anchor?.nextSibling) {
    toggleRow.insertBefore(wrapper, anchor.nextSibling);
  } else if (anchor) {
    toggleRow.appendChild(wrapper);
  } else {
    toggleRow.appendChild(wrapper);
  }
}

function ensureBeamTypesPanel() {
  if (document.getElementById("beamTypesTable")) return;

  const firstPanel = document.querySelector(".panel-stack .panel");
  if (!firstPanel) return;

  const header = firstPanel.querySelector(".panel-header");
  if (header) {
    const title = header.querySelector("h2");
    if (title) title.textContent = "Beam Types";
    if (!header.querySelector('[data-add-row="beamTypes"]')) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "ghost-button";
      button.dataset.addRow = "beamTypes";
      button.textContent = "Add Type";
      header.appendChild(button);
    }
  }

  const legacyGrid = firstPanel.querySelector(".property-grid");
  const beamTypesTable = document.createElement("div");
  beamTypesTable.id = "beamTypesTable";
  beamTypesTable.className = "table-wrap";

  if (legacyGrid) {
    legacyGrid.replaceWith(beamTypesTable);
  } else {
    firstPanel.appendChild(beamTypesTable);
  }
}

function totalLength() {
  return state.spans.reduce((sum, span) => sum + Number(span.length || 0), 0);
}

function renderTables() {
  elements.beamTypesTable.innerHTML = `
    ${state.beamTypes.map((beamType, index) => `
      <div class="data-row beam-type-row">
        <div class="beam-type-fields">
          <label class="inline-field"><span class="inline-label">Name</span><input type="text" value="${beamType.name}" data-section="beamTypes" data-index="${index}" data-key="name"></label>
          <label class="inline-field"><span class="inline-label">E (N/m²)</span><input type="number" step="any" value="${beamType.e}" data-section="beamTypes" data-index="${index}" data-key="e"></label>
          <label class="inline-field"><span class="inline-label">I (m⁴)</span><input type="number" step="any" value="${beamType.i}" data-section="beamTypes" data-index="${index}" data-key="i"></label>
          <label class="inline-field"><span class="inline-label">G (N/m²)</span><input type="number" step="any" value="${beamType.g}" data-section="beamTypes" data-index="${index}" data-key="g"></label>
          <label class="inline-field"><span class="inline-label">As (m²)</span><input type="number" step="any" value="${beamType.as}" data-section="beamTypes" data-index="${index}" data-key="as"></label>
        </div>
        <button class="delete-button beam-type-remove" data-delete="beamTypes" data-index="${index}">Remove</button>
      </div>
    `).join("")}
  `;

  elements.spansTable.innerHTML = `
    <div class="header-row span-row"><div>Beam Type</div><div>Length (m)</div><div></div></div>
    ${state.spans.map((span, index) => `
      <div class="data-row span-row">
        <label class="inline-field">
          <span class="inline-label">Type</span>
          <select data-section="spans" data-index="${index}" data-key="beam_type_id">
            ${beamTypeOptions(span.beam_type_id)}
          </select>
        </label>
        <label class="inline-field"><span class="inline-label">L (m)</span><input type="number" step="any" value="${span.length}" data-section="spans" data-index="${index}" data-key="length"></label>
        <button class="delete-button" data-delete="spans" data-index="${index}">Remove</button>
      </div>
    `).join("")}
  `;

  elements.supportsTable.innerHTML = `
    <div class="header-row support-row"><div>x (m)</div><div>Type</div><div></div></div>
    ${state.supports.map((support, index) => `
      <div class="data-row support-row ${rowStatusClass(getSupportStatus(support))}">
        <label><input type="number" step="any" value="${support.x}" data-section="supports" data-index="${index}" data-key="x"></label>
        <label>
          <select data-section="supports" data-index="${index}" data-key="type">
            ${["fixed", "pin", "roller"].map((type) => `<option value="${type}" ${support.type === type ? "selected" : ""}>${type}</option>`).join("")}
          </select>
        </label>
        <button class="delete-button" data-delete="supports" data-index="${index}">Remove</button>
      </div>
    `).join("")}
  `;

  elements.pinsTable.innerHTML = `
    <div class="header-row pin-row"><div>x (m)</div><div>k (Nm/rad)</div><div></div></div>
    ${state.internalPins.map((pin, index) => `
      <div class="data-row pin-row ${rowStatusClass(getPinStatus(pin))}">
        <label><input type="number" step="any" value="${pin.x}" data-section="pins" data-index="${index}" data-key="x"></label>
        <label><input type="number" step="any" value="${valueOrEmpty(pin.spring_stiffness ?? 0)}" data-section="pins" data-index="${index}" data-key="spring_stiffness"></label>
        <button class="delete-button" data-delete="pins" data-index="${index}">Remove</button>
      </div>
    `).join("")}
  `;

  elements.loadsTable.innerHTML = `
    <div class="header-row load-row"><div>Type</div><div>x / start</div><div>end</div><div>value</div><div>end value</div><div></div></div>
    ${state.loads.map((load, index) => `
      <div class="data-row load-row ${rowStatusClass(getLoadStatus(load))}">
        <label>
          <select data-section="loads" data-index="${index}" data-key="type">
            ${["udl", "vdl", "point", "moment"].map((type) => `<option value="${type}" ${load.type === type ? "selected" : ""}>${type}</option>`).join("")}
          </select>
        </label>
        <label><input type="number" step="any" value="${load.type === "point" || load.type === "moment" ? valueOrEmpty(load.x) : valueOrEmpty(load.start)}" data-section="loads" data-index="${index}" data-key="${load.type === "point" || load.type === "moment" ? "x" : "start"}"></label>
        <label><input type="number" step="any" value="${load.type === "udl" || load.type === "vdl" ? valueOrEmpty(load.end) : ""}" data-section="loads" data-index="${index}" data-key="end" ${load.type === "point" || load.type === "moment" ? "disabled" : ""}></label>
        <label><input type="number" step="any" value="${load.type === "vdl" ? valueOrEmpty(load.start_value) : valueOrEmpty(load.value)}" data-section="loads" data-index="${index}" data-key="${load.type === "vdl" ? "start_value" : "value"}"></label>
        <label><input type="number" step="any" value="${load.type === "vdl" ? valueOrEmpty(load.end_value) : ""}" data-section="loads" data-index="${index}" data-key="end_value" ${load.type === "vdl" ? "" : "disabled"}></label>
        <button class="delete-button" data-delete="loads" data-index="${index}">Remove</button>
      </div>
    `).join("")}
  `;

  bindTableEvents();
}

function valueOrEmpty(value) {
  return value ?? "";
}

function bindTableEvents() {
  document.querySelectorAll("[data-section]").forEach((input) => {
    input.addEventListener("input", handleFieldChange);
    input.addEventListener("change", handleFieldChange);
  });
  document.querySelectorAll("[data-delete]").forEach((button) => {
    button.addEventListener("click", () => {
      const section = button.dataset.delete;
      const index = Number(button.dataset.index);
      if (section === "beamTypes") removeBeamType(index);
      if (section === "spans") removeSpan(index);
      if (section === "supports") state.supports.splice(index, 1);
      if (section === "pins") state.internalPins.splice(index, 1);
      if (section === "loads") state.loads.splice(index, 1);
      renderTables();
      queueSolve();
    });
  });
}

function handleFieldChange(event) {
  const { section, index, key } = event.target.dataset;
  const rowIndex = Number(index);
  const value = event.target.value;
  const isCommit = event.type === "change";
  const parsedValue = coerceFieldValue(event.target, value, isCommit);

  if (section === "beamTypes") {
    state.beamTypes[rowIndex][key] = parsedValue;
  }
  if (section === "spans") {
    state.spans[rowIndex][key] = parsedValue;
    if (isCommit) sanitizeGeometry();
  }
  if (section === "supports") {
    state.supports[rowIndex][key] = parsedValue;
    delete state.supports[rowIndex]._excluded;
  }
  if (section === "pins") {
    state.internalPins[rowIndex][key] = parsedValue;
    delete state.internalPins[rowIndex]._excluded;
  }
  if (section === "loads") {
    if (key === "type") {
      const existing = state.loads[rowIndex];
      state.loads[rowIndex] = {
        id: existing.id,
        type: value,
        x: existing.x ?? "",
        start: existing.start ?? 0,
        end: existing.end ?? totalLength(),
        value: existing.value ?? 10,
        start_value: existing.start_value ?? 0,
        end_value: existing.end_value ?? 10
      };
      delete state.loads[rowIndex]._excluded;
      renderTables();
    } else {
      state.loads[rowIndex][key] = parsedValue;
      delete state.loads[rowIndex]._excluded;
    }
  }
  if (isCommit) {
    renderTables();
  }
  queueSolve();
}

function coerceFieldValue(input, value, isCommit) {
  if (input.tagName === "SELECT") return value;
  if (input.type !== "number") return value;
  if (!isCommit) return value;
  return value === "" ? "" : Number(value);
}

function beamTypeOptions(selectedId) {
  return state.beamTypes
    .map((beamType) => `<option value="${beamType.id}" ${beamType.id === selectedId ? "selected" : ""}>${beamType.name}</option>`)
    .join("");
}

let solveTimer = null;

function spanBounds(index) {
  let start = 0;
  for (let current = 0; current < index; current += 1) {
    start += Number(state.spans[current].length || 0);
  }
  const length = Number(state.spans[index]?.length || 0);
  return { start, end: start + length, length };
}

function removeBeamType(index) {
  if (state.beamTypes.length <= 1 || index < 0 || index >= state.beamTypes.length) return;
  const removedId = state.beamTypes[index].id;
  state.beamTypes.splice(index, 1);
  const fallbackId = defaultBeamTypeId();
  state.spans = state.spans.map((span) => (
    span.beam_type_id === removedId ? { ...span, beam_type_id: fallbackId } : span
  ));
}

function shiftOrDropPosition(x, removedStart, removedEnd, removedLength) {
  const numericX = Number(x);
  if (!Number.isFinite(numericX)) return null;
  if (numericX > removedStart && numericX < removedEnd) return null;
  if (numericX >= removedEnd) return numericX - removedLength;
  return numericX;
}

function removeSpan(index) {
  if (state.spans.length <= 1 || index < 0 || index >= state.spans.length) return;

  const { start, end, length } = spanBounds(index);
  state.spans.splice(index, 1);

  state.supports = state.supports.map((support) => shiftSupportForRemovedSpan(support, start, end, length));

  state.internalPins = state.internalPins.map((pin) => shiftPinForRemovedSpan(pin, start, end, length));

  state.loads = state.loads.map((load) => shiftOrFlagLoad(load, start, end, length));
}

function shiftSupportForRemovedSpan(support, removedStart, removedEnd, removedLength) {
  const x = Number(support.x);
  if (!Number.isFinite(x)) return { ...support };
  if (x > removedStart) return { ...support, _excluded: "removed-span" };
  return { ...support };
}

function shiftPinForRemovedSpan(pin, removedStart, removedEnd, removedLength) {
  const x = Number(pin.x);
  if (!Number.isFinite(x)) return { ...pin };
  if (x > removedStart) return { ...pin, _excluded: "removed-span" };
  return { ...pin };
}

function shiftOrFlagLoad(load, removedStart, removedEnd, removedLength) {
  if (load.type === "point" || load.type === "moment") {
    const nextX = shiftOrDropPosition(load.x, removedStart, removedEnd, removedLength);
    return nextX === null ? { ...load, _excluded: "removed-span" } : { ...load, x: nextX };
  }

  const start = Number(load.start);
  const end = Number(load.end);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return load;

  if (end <= removedStart) return load;
  if (start >= removedEnd) {
    return { ...load, start: start - removedLength, end: end - removedLength };
  }

  return { ...load, _excluded: "removed-span" };
}

function sanitizeGeometry() {
  renderTables();
}

function getSupportStatus(support) {
  const x = Number(support.x);
  if (support._excluded) return "invalid";
  if (!Number.isFinite(x)) return "invalid";
  return x >= 0 && x <= totalLength() ? "valid" : "invalid";
}

function getPinStatus(pin) {
  const x = Number(pin.x);
  const excluded = pin?._excluded ?? "";
  if (excluded) return "invalid";
  if (!Number.isFinite(x)) return "invalid";
  const length = totalLength();
  return x > 0 && x < length ? "valid" : "invalid";
}

function getLoadStatus(load) {
  if (load._excluded) return "invalid";
  const length = totalLength();
  if (load.type === "point" || load.type === "moment") {
    const x = Number(load.x);
    if (!Number.isFinite(x)) return "invalid";
    return x >= 0 && x <= length ? "valid" : "invalid";
  }

  const start = Number(load.start);
  const end = Number(load.end);
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "invalid";
  return start >= 0 && end <= length && end > start ? "valid" : "invalid";
}

function rowStatusClass(status) {
  return status === "valid" ? "row-valid" : "row-invalid";
}

function validSupports() {
  return state.supports.filter((support) => getSupportStatus(support) === "valid");
}

function validPins() {
  return state.internalPins.filter((pin) => getPinStatus(pin) === "valid");
}

function validLoads() {
  return state.loads.filter((load) => getLoadStatus(load) === "valid");
}

function queueSolve() {
  state.pendingSolveStartedAt = performance.now();
  window.clearTimeout(solveTimer);
  solveTimer = window.setTimeout(runSolve, 180);
}

function buildPayload() {
  return {
    beam_types: state.beamTypes.map((item) => ({
      id: item.id,
      name: item.name,
      e: Number(item.e),
      i: Number(item.i),
      g: Number(item.g),
      as: Number(item.as)
    })),
    spans: state.spans.map((item) => ({
      length: Number(item.length),
      beam_type_id: item.beam_type_id
    })),
    supports: validSupports().map((item) => ({ x: Number(item.x), type: item.type })),
    internal_pins: validPins().map((item) => ({
      x: Number(item.x),
      spring_stiffness: Number(item.spring_stiffness || 0)
    })),
    loads: validLoads().map((item) => {
      if (item.type === "point" || item.type === "moment") {
        return {
          id: item.id,
          type: item.type,
          x: Number(item.x),
          value: item.type === "point" ? toBaseForce(item.value) : toBaseMoment(item.value)
        };
      }
      if (item.type === "udl") {
        return {
          id: item.id,
          type: "udl",
          start: Number(item.start),
          end: Number(item.end),
          value: toBaseDistributedLoad(item.value)
        };
      }
      return {
        id: item.id,
        type: "vdl",
        start: Number(item.start),
        end: Number(item.end),
        start_value: toBaseDistributedLoad(item.start_value),
        end_value: toBaseDistributedLoad(item.end_value)
      };
    })
  };
}

async function runSolve() {
  try {
    const cycleStartedAt = state.pendingSolveStartedAt ?? performance.now();
    const runStartedAt = performance.now();
    elements.solverStatus.textContent = "Solving...";
    const payload = buildPayload();
    const requestStartedAt = performance.now();
    const response = await fetch("/api/solve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const responseReceivedAt = performance.now();
    const data = await response.json();
    const responseParsedAt = performance.now();
    if (!response.ok) throw new Error(data.detail?.[0]?.msg || "Beam solve failed");
    state.result = data;
    const solver = data.solver;
    const visualsStartedAt = performance.now();
    try {
      renderSummary();
      drawOutput();
      const visualsFinishedAt = performance.now();
      const debounceWaitMs = runStartedAt - cycleStartedAt;
      const dataPreparationMs = requestStartedAt - runStartedAt;
      const backendTotalMs = Number(data.debug?.backend_total_ms || 0);
      const openseesSolverMs = Number(data.debug?.opensees_solver_ms || 0);
      const backendOverheadMs = Math.max(0, backendTotalMs - openseesSolverMs);
      const requestResponseMs = Math.max(
        0,
        (responseParsedAt - requestStartedAt) - backendTotalMs,
      );
      const updatingVisualsMs = visualsFinishedAt - visualsStartedAt;
      const displayed = {
        debounceWaitMs: roundMs(debounceWaitMs),
        dataPreparationMs: roundMs(dataPreparationMs),
        backendOverheadMs: roundMs(backendOverheadMs),
        openseesSolverMs: roundMs(openseesSolverMs),
        requestResponseMs: roundMs(requestResponseMs),
        updatingVisualsMs: roundMs(updatingVisualsMs),
      };
      state.timing = {
        ...displayed,
        totalMs: roundMs(
          displayed.debounceWaitMs
          + displayed.dataPreparationMs
          + displayed.backendOverheadMs
          + displayed.openseesSolverMs
          + displayed.requestResponseMs
          + displayed.updatingVisualsMs
        ),
      };
      renderDebugSummary();
      elements.solverStatus.textContent = `${solver.requested.toUpperCase()} request: ${solver.status}. ${solver.message}`;
    } catch (error) {
      console.error(error);
      elements.solverStatus.textContent = `Solved, but the optional diagram rendering failed: ${error.message}`;
    }
  } catch (error) {
    state.result = null;
    state.timing = null;
    elements.solverStatus.textContent = error.message;
    elements.beamSvg.innerHTML = "";
    elements.poiTable.innerHTML = "";
    elements.extremaCards.innerHTML = "";
    elements.supportSummary.textContent = "";
    elements.debugSummary.textContent = "";
  } finally {
    state.pendingSolveStartedAt = null;
  }
}

function renderSummary() {
  if (!state.result) return;
  if (state.result.mechanism?.detected) {
    elements.spanSummary.innerHTML = "";
    elements.poiTable.innerHTML = "";
    elements.extremaCards.innerHTML = "";
    elements.supportSummary.textContent = "";
    return;
  }
  elements.spanSummary.innerHTML = state.result.beam.spans.map((span) => `
    <div class="span-pill">
      <strong>${beamTypeNameFor(span.beam_type_id)}</strong>
      <span>${format(span.start)} m to ${format(span.end)} m</span>
      <span>L = ${format(span.length)} m</span>
    </div>
  `).join("");
  renderPointsOfInterestTable();

  const extrema = state.result.extrema;
  elements.extremaCards.innerHTML = [
    renderExtremaCard("Deflection", extrema.deflection, "mm"),
    renderExtremaCard("Moment", extrema.moment, "kNm"),
    renderExtremaCard("Shear", extrema.shear, "kN")
  ].join("");

  elements.supportSummary.textContent = state.result.supports
    .map((support) => `${support.type} at ${format(support.x)} m: Rv = ${format(toDisplayForce(support.vertical_reaction))} kN, M = ${format(toDisplayMoment(support.moment_reaction))} kNm`)
    .join(" | ");
}

function renderDebugSummary() {
  if (!state.timing) {
    elements.debugSummary.textContent = "";
    return;
  }
  elements.debugSummary.innerHTML = [
    `Debounce wait: ${format(state.timing.debounceWaitMs)} ms`,
    `Data preperation: ${format(state.timing.dataPreparationMs)} ms`,
    `Backend overhead: ${format(state.timing.backendOverheadMs)} ms`,
    `Opensees solver: ${format(state.timing.openseesSolverMs)} ms`,
    `Request/response: ${format(state.timing.requestResponseMs)} ms`,
    `Updating visuals: ${format(state.timing.updatingVisualsMs)} ms`,
    `TOTAL: ${format(state.timing.totalMs)} ms`,
  ].join("<br>");
}

function renderExtremaCard(title, values, unit) {
  const scale = unit === "mm" ? 1000 : 1 / 1000;
  return `
    <article class="extrema-card">
      <h3>${title}</h3>
      <p>Max: ${format(values.max.value * scale)} ${unit} at x = ${format(values.max.x)} m</p>
      <p>Min: ${format(values.min.value * scale)} ${unit} at x = ${format(values.min.x)} m</p>
      <p>Abs max: ${format(values.abs.value * scale)} ${unit} at x = ${format(values.abs.x)} m</p>
    </article>
  `;
}

function drawOutput() {
  if (!state.result) return;
  const svg = elements.beamSvg;
  const width = 960;
  const displayLoads = buildDisplayLoads();
  const distributedLoads = displayLoads.filter((load) => load?.type === "udl" || load?.type === "vdl");
  const distributedLayout = buildDistributedLoadLayout(distributedLoads);
  const pointMomentLayout = buildPointMomentLayout(
    displayLoads.filter((load) => load?.type === "point" || load?.type === "moment"),
    longestSpanLength() * 0.05,
    distributedLoads,
    distributedLayout,
  );
  const topPositiveRows = distributedLayout.topRowCount;
  const extraTopSpace = Math.max(0, topPositiveRows - 1) * 72 + pointMomentLayout.rowCount * 72;
  const height = 1380 + extraTopSpace;
  if (state.result.mechanism?.detected) {
    svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
    svg.innerHTML = `
      <rect x="18" y="18" width="${width - 36}" height="${height - 36}" rx="18" fill="rgba(229,231,235,0.85)"></rect>
      <rect x="18" y="18" width="${width - 36}" height="${height - 36}" rx="18" fill="rgba(156,163,175,0.18)"></rect>
      <text x="${width / 2}" y="${height / 2}" text-anchor="middle" fill="#b91c1c" font-size="36" font-weight="700">[MECHANISM DETECTED]</text>
      <text x="${width / 2}" y="${height / 2 + 34}" text-anchor="middle" fill="#7f1d1d" font-size="16">${state.result.mechanism.reason}</text>
    `;
    return;
  }
  const margin = { top: 34, right: 30, bottom: 40, left: 30 };
  const xValues = state.result.plots.x;
  const length = state.result.beam.length;
  const xScale = (x) => margin.left + (x / length) * (width - margin.left - margin.right);
  const responsePlotHeight = 76;
  const sectionGap = 170;
  const spanY = 88;
  const loadingBeamY = 220 + extraTopSpace;
  const loadY = loadingBeamY - 78;
  const deflectionBeamY = loadingBeamY + sectionGap;
  const momentBaseline = deflectionBeamY + sectionGap + 72;
  const shearBaseline = momentBaseline + responsePlotHeight + 148;
  const modelCenterY = shearBaseline + responsePlotHeight + 180;
  const deflectionHeight = 62;
  const pointsOfInterest = buildPointsOfInterest();
  const guideTop = spanY - 28;
  const guideBottom = modelCenterY + 26;

  const diagramDefs = [
    { key: "moment", color: "#c2410c", baseline: momentBaseline, plotHeight: responsePlotHeight },
    { key: "shear", color: "#1d4ed8", baseline: shearBaseline, plotHeight: responsePlotHeight }
  ];
  const beamColor = "#2f2a26";
  const supportColor = "#1b1c1d";
  const deflectionBeamColor = "#cbd5e1";
  const deflectionSupportColor = "#cbd5e1";

  svg.setAttribute("viewBox", `0 0 ${width} ${height}`);
  svg.innerHTML = `
    <defs>
      <filter id="softGlow">
        <feDropShadow dx="0" dy="10" stdDeviation="8" flood-color="rgba(0,0,0,0.15)"></feDropShadow>
      </filter>
      <marker id="loadArrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="${LOAD_COLOR}"></path>
      </marker>
      <marker id="momentArrow" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto">
        <path d="M 0 0 L 10 5 L 0 10 z" fill="${LOAD_COLOR}"></path>
      </marker>
    </defs>
    <rect x="18" y="18" width="${width - 36}" height="${height - 36}" rx="18" fill="rgba(255,255,255,0.32)"></rect>
  `;

  pointsOfInterest.forEach((x) => {
    const xPlot = xScale(x);
    svg.insertAdjacentHTML("beforeend", `
      <line x1="${xPlot}" y1="${guideTop}" x2="${xPlot}" y2="${guideBottom}" stroke="rgba(107,114,128,0.35)" stroke-width="1.2"></line>
    `);
  });
  state.result.beam.spans.forEach((span) => {
    const x0 = xScale(span.start);
    const x1 = xScale(span.end);
    const beamTypeName = beamTypeNameFor(span.beam_type_id);
    svg.insertAdjacentHTML("beforeend", `
      <line x1="${x0}" y1="${spanY}" x2="${x1}" y2="${spanY}" stroke="rgba(27,28,29,0.22)" stroke-width="2"></line>
      <text x="${(x0 + x1) / 2}" y="${spanY - 28}" text-anchor="middle" fill="#5b544c" font-size="14">Span ${span.index}: ${format(span.length)} m (${beamTypeName})</text>
    `);
  });

  drawBeamSection(svg, xScale, loadingBeamY, beamColor, supportColor);
  drawLoads(svg, displayLoads, xScale, loadingBeamY, loadY, 1, distributedLayout, pointMomentLayout);

  drawBeamSection(svg, xScale, deflectionBeamY, deflectionBeamColor, deflectionSupportColor, 4.5);
  drawBeamOverlayDiagram(svg, "deflection", xValues, state.result.plots.deflection, xScale, deflectionBeamY, deflectionHeight, "#dc2626");

  diagramDefs.forEach((diagram) => {
    drawResponseBand(svg, diagram, xValues, xScale, width, margin);
  });

  drawSolverModel(svg, xScale, modelCenterY);
  bindDiagramCursor(svg, xScale, guideTop, guideBottom, {
    deflectionY: deflectionBeamY - deflectionHeight - 34,
    momentY: momentBaseline - responsePlotHeight - 34,
    shearY: shearBaseline - responsePlotHeight - 34
  }, pointsOfInterest);
}

function drawBeamSection(svg, xScale, beamY, beamColor, supportColor, beamStrokeWidth = 7) {
  state.result.beam.spans.forEach((span, index) => {
    const x0 = xScale(span.start);
    const x1 = xScale(span.end);
    const strokeWidth = scaledBeamStrokeWidth(span.beam_type_id, beamStrokeWidth);
    const lineCap = index === 0 || index === state.result.beam.spans.length - 1 ? "round" : "butt";
    svg.insertAdjacentHTML("beforeend", `
      <line x1="${x0}" y1="${beamY}" x2="${x1}" y2="${beamY}" stroke="${beamColor}" stroke-width="${strokeWidth}" stroke-linecap="${lineCap}"></line>
    `);
  });

  state.result.supports.forEach((support) => {
    const x = xScale(support.x);
    let supportShape = "";
    if (support.type === "fixed") {
      const hatchDirection = Math.abs(support.x - state.result.beam.length) < 1e-6 ? 1 : -1;
      const hatchLength = 9;
      const hatchStroke = 2;
      const hatchOffsets = [-28, -14, 0, 14, 28];
      supportShape = `
        <line x1="${x}" y1="${beamY - 34}" x2="${x}" y2="${beamY + 34}" stroke="${supportColor}" stroke-width="6"></line>
        ${hatchOffsets.map((offset) => `
          <line
            x1="${x}"
            y1="${beamY + offset}"
            x2="${x + hatchDirection * hatchLength}"
            y2="${beamY + offset + hatchLength}"
            stroke="${supportColor}"
            stroke-width="${hatchStroke}"
          ></line>
        `).join("")}
      `;
    } else if (support.type === "roller") {
      supportShape = `
        <polygon points="${x - 18},${beamY + 32} ${x + 18},${beamY + 32} ${x},${beamY + 8}" fill="${supportColor}"></polygon>
        <circle cx="${x - 10}" cy="${beamY + 39}" r="4.8" fill="#fff7ed" stroke="${supportColor}" stroke-width="2"></circle>
        <circle cx="${x}" cy="${beamY + 39}" r="4.8" fill="#fff7ed" stroke="${supportColor}" stroke-width="2"></circle>
        <circle cx="${x + 10}" cy="${beamY + 39}" r="4.8" fill="#fff7ed" stroke="${supportColor}" stroke-width="2"></circle>
      `;
    } else {
      supportShape = `<polygon points="${x - 18},${beamY + 42} ${x + 18},${beamY + 42} ${x},${beamY + 10}" fill="${supportColor}"></polygon>`;
    }
    svg.insertAdjacentHTML("beforeend", supportShape);
  });

  state.result.nodes.filter((node) => node.is_internal_pin).forEach((node) => {
    const x = xScale(node.x);
    svg.insertAdjacentHTML("beforeend", `<circle cx="${x}" cy="${beamY}" r="9" fill="#fff7ed" stroke="#be123c" stroke-width="4"></circle>`);
  });
}

function scaledBeamStrokeWidth(beamTypeId, maxStrokeWidth) {
  const spanTypes = state.result?.beam?.spans
    ?.map((span) => state.beamTypes.find((beamType) => beamType.id === span.beam_type_id))
    .filter(Boolean) ?? [];
  const maxEi = Math.max(...spanTypes.map((beamType) => Number(beamType.e) * Number(beamType.i)), 1);
  const current = state.beamTypes.find((beamType) => beamType.id === beamTypeId);
  if (!current) return maxStrokeWidth;
  const ratio = (Number(current.e) * Number(current.i)) / maxEi;
  return Math.max(1.5, maxStrokeWidth * ratio);
}

function drawBeamOverlayDiagram(svg, key, xValues, values, xScale, baseline, plotHeight, color) {
  const maxAbs = Math.max(...values.map((value) => Math.abs(diagramDisplayValue(key, value)))) || 1;
  const points = xValues
    .map((x, index) => `${xScale(x)},${baseline - (diagramDisplayValue(key, values[index]) / maxAbs) * plotHeight}`)
    .join(" ");
  const extrema = state.result.extrema[key];
  const extremaLabels = uniqueExtremaItems(
    [
      { kind: "max", item: extrema.max },
      { kind: "min", item: extrema.min },
      ...(key === "deflection" ? [{ kind: "abs", item: extrema.abs }] : [])
    ]
  )
    .filter(({ item }) => key !== "deflection" || !isSupportedLocation(item.x))
    .map(({ kind, item }) => {
    const cx = xScale(item.x);
    const cy = baseline - (diagramDisplayValue(key, item.value) / maxAbs) * plotHeight;
    const label = `${format(toDisplayDeflection(item.value))} mm`;
    const textY = labelYForPoint(cy, baseline);
    return `
      <circle cx="${cx}" cy="${cy}" r="4.5" fill="${color}"></circle>
      <text x="${cx}" y="${textY}" text-anchor="middle" fill="${color}" font-size="12">${label}</text>
    `;
  }).join("");
  svg.insertAdjacentHTML("beforeend", `
    <polyline points="${points}" fill="none" stroke="${color}" stroke-width="3.5" filter="url(#softGlow)"></polyline>
    <text x="${xScale(0)}" y="${baseline - plotHeight - 18}" text-anchor="start" fill="${color}" font-size="15">deflected shape</text>
    ${extremaLabels}
  `);
}

function drawResponseBand(svg, diagram, xValues, xScale, width, margin) {
  const values = state.result.plots[diagram.key];
  const maxAbs = Math.max(...values.map((value) => Math.abs(diagramDisplayValue(diagram.key, value)))) || 1;
  const plottedPoints = xValues.map((x, index) => {
    const px = xScale(x);
    const py = diagram.baseline - (diagramDisplayValue(diagram.key, values[index]) / maxAbs) * diagram.plotHeight;
    return { px, py };
  });
  const points = plottedPoints.map((point) => `${point.px},${point.py}`).join(" ");
  const areaPath = [
    `M ${plottedPoints[0].px} ${diagram.baseline}`,
    ...plottedPoints.map((point) => `L ${point.px} ${point.py}`),
    `L ${plottedPoints[plottedPoints.length - 1].px} ${diagram.baseline}`,
    "Z",
  ].join(" ");
  svg.insertAdjacentHTML("beforeend", `
    <line x1="${margin.left}" y1="${diagram.baseline}" x2="${width - margin.right}" y2="${diagram.baseline}" stroke="rgba(27,28,29,0.18)" stroke-dasharray="6 6"></line>
    <path d="${areaPath}" fill="${diagram.color}" opacity="0.18"></path>
    <polyline points="${points}" fill="none" stroke="${diagram.color}" stroke-width="3.5" filter="url(#softGlow)"></polyline>
    <text x="${margin.left}" y="${diagram.baseline - diagram.plotHeight - 14}" text-anchor="start" fill="${diagram.color}" font-size="15">${diagram.key}</text>
    <text x="${width - margin.right}" y="${diagram.baseline + 18}" text-anchor="end" fill="rgba(91,84,76,0.9)" font-size="12">0</text>
  `);

  const extrema = state.result.extrema[diagram.key];
  uniqueExtremaItems([
    { kind: "max", item: extrema.max },
    { kind: "min", item: extrema.min },
    { kind: "abs", item: extrema.abs }
  ]).forEach(({ kind, item }) => {
    const cx = xScale(item.x);
    const cy = diagram.baseline - (diagramDisplayValue(diagram.key, item.value) / maxAbs) * diagram.plotHeight;
    const unit = diagram.key === "moment" ? " kNm" : " kN";
    const labelValue = diagram.key === "moment" ? -toDisplayMoment(item.value) : toDisplayForce(item.value);
    const label = `${format(labelValue)}${unit}`;
    const textY = labelYForPoint(cy, diagram.baseline);
    svg.insertAdjacentHTML("beforeend", `
      <circle cx="${cx}" cy="${cy}" r="4.5" fill="${diagram.color}"></circle>
      <text x="${cx}" y="${textY}" text-anchor="middle" fill="${diagram.color}" font-size="12">${label}</text>
    `);
  });
}

function buildPointsOfInterest() {
  return buildPointsOfInterestDetails().map((item) => item.x);
}

function roundPoint(value) {
  return Math.round(Number(value) * 1e9) / 1e9;
}

function beamTypeNameFor(id) {
  return state.beamTypes.find((beamType) => beamType.id === id)?.name ?? id;
}

function buildPointsOfInterestDetails() {
  if (!state.result) return [];
  const byX = new Map();

  const ensure = (x) => {
    const key = roundPoint(x);
    if (!byX.has(key)) {
      byX.set(key, {
        x: key,
        reasons: {
          x: new Set(),
          deflection: new Set(),
          moment: new Set(),
          shear: new Set()
        }
      });
    }
    return byX.get(key);
  };

  const addReason = (bucket, x, reason) => {
    if (!Number.isFinite(Number(x))) return;
    ensure(x).reasons[bucket].add(reason);
  };

  state.result.beam.spans.forEach((span) => {
    addReason("x", span.start, "span boundary");
    addReason("x", span.end, "span boundary");
  });
  state.result.supports.forEach((support) => addReason("x", support.x, "support"));
  state.result.nodes
    .filter((node) => node.is_internal_pin)
    .forEach((node) => addReason("x", node.x, "internal pin"));
  state.result.loads.forEach((load) => {
    if (load.x !== null && load.x !== undefined) addReason("x", load.x, load.type);
    if (load.start !== null && load.start !== undefined) addReason("x", load.start, `${load.type} start`);
    if (load.end !== null && load.end !== undefined) addReason("x", load.end, `${load.type} end`);
  });

  ["deflection", "moment", "shear"].forEach((key) => {
    const extrema = state.result.extrema[key];
    addReason(key, extrema.max.x, "max");
    addReason(key, extrema.min.x, "min");
    localExtremaFor(key).forEach((item) => addReason(key, item.x, item.kind));
  });

  return Array.from(byX.values()).sort((a, b) => a.x - b.x);
}

function localExtremaFor(key) {
  const xValues = state.result.plots.x;
  const values = state.result.plots[key].map((value) => diagramDisplayValue(key, value));
  const items = [];
  for (let index = 1; index < xValues.length - 1; index += 1) {
    if (Math.abs(xValues[index] - xValues[index - 1]) < 1e-9) continue;
    if (Math.abs(xValues[index + 1] - xValues[index]) < 1e-9) continue;
    const previous = values[index - 1];
    const current = values[index];
    const next = values[index + 1];
    if (current >= previous && current >= next && (current > previous || current > next)) {
      items.push({ x: xValues[index], kind: "local max" });
    }
    if (current <= previous && current <= next && (current < previous || current < next)) {
      items.push({ x: xValues[index], kind: "local min" });
    }
  }
  const deduped = [];
  items.forEach((item) => {
    if (!deduped.some((existing) => Math.abs(existing.x - item.x) < 1e-6 && existing.kind === item.kind)) {
      deduped.push(item);
    }
  });
  return deduped;
}

function renderPointsOfInterestTable() {
  const points = buildPointsOfInterestDetails();
  elements.poiTable.innerHTML = `
    <div class="panel-header"><h3>Points of Interest</h3></div>
    <table class="poi-table">
      <thead>
        <tr>
          <th>x (m)</th>
          <th>Deflection (mm)</th>
          <th>Moment (kNm)</th>
          <th>Shear (kN)</th>
        </tr>
      </thead>
      <tbody>
        ${points.map((point) => renderPointOfInterestRow(point)).join("")}
      </tbody>
    </table>
  `;
}

function renderPointOfInterestRow(point) {
  const deflection = interpolatePlotValue("deflection", point.x);
  const moment = interpolatePlotValue("moment", point.x);
  const shear = interpolatePlotValue("shear", point.x);
  return `
    <tr>
      ${renderPoiCell(format(point.x), point.reasons.x)}
      ${renderPoiCell(format(deflection), point.reasons.deflection, " mm")}
      ${renderPoiCell(format(moment), point.reasons.moment, " kNm")}
      ${renderPoiCell(format(shear), point.reasons.shear, " kN")}
    </tr>
  `;
}

function renderPoiCell(value, reasons, suffix = "") {
  const reasonList = Array.from(reasons);
  const highlight = reasonList.length ? "poi-highlight" : "";
  const title = reasonList.length ? ` title="${reasonList.join(", ")}"` : "";
  return `<td class="${highlight}"${title}>${value}${suffix}</td>`;
}

function drawSolverModel(svg, xScale, centerY) {
  const model = state.result.model;
  if (!model) return;

  const grouped = new Map();
  model.nodes.forEach((node) => {
    const key = roundPoint(node.x);
    const items = grouped.get(key) ?? [];
    items.push(node);
    grouped.set(key, items);
  });

  const nodePositions = new Map();
  Array.from(grouped.entries()).forEach(([x, group]) => {
    const offsets = spreadOffsets(group.length, 14);
    group.forEach((node, index) => {
      nodePositions.set(node.tag, { x: xScale(x) + offsets[index], y: centerY });
    });
  });

  model.elements.forEach((element) => {
    const start = nodePositions.get(element.i_node);
    const end = nodePositions.get(element.j_node);
    if (!start || !end) return;
    svg.insertAdjacentHTML("beforeend", `
      <line x1="${start.x}" y1="${start.y}" x2="${end.x}" y2="${end.y}" stroke="#374151" stroke-width="3" stroke-linecap="round"></line>
    `);
  });

  model.nodes.forEach((node) => {
    const point = nodePositions.get(node.tag);
    if (!point) return;
    svg.insertAdjacentHTML("beforeend", `
      <circle cx="${point.x}" cy="${point.y}" r="6.5" fill="#fff" stroke="#111827" stroke-width="2"></circle>
      <text x="${point.x}" y="${point.y - 12}" text-anchor="middle" fill="#4b5563" font-size="11">n${node.tag}</text>
      <text x="${point.x}" y="${point.y + 22}" text-anchor="middle" fill="#374151" font-size="11">DOF: ${node.dof}</text>
      <text x="${point.x}" y="${point.y + 38}" text-anchor="middle" fill="#6b7280" font-size="10">Ux ${format(node.ux)} m</text>
      <text x="${point.x}" y="${point.y + 52}" text-anchor="middle" fill="#6b7280" font-size="10">Uy ${format(node.uy)} m</text>
      <text x="${point.x}" y="${point.y + 66}" text-anchor="middle" fill="#6b7280" font-size="10">Rz ${format(node.rz)}</text>
      <text x="${point.x}" y="${point.y + 82}" text-anchor="middle" fill="#6b7280" font-size="10">Rx ${format(node.rx)} N</text>
      <text x="${point.x}" y="${point.y + 96}" text-anchor="middle" fill="#6b7280" font-size="10">Ry ${format(node.ry)} N</text>
      <text x="${point.x}" y="${point.y + 110}" text-anchor="middle" fill="#6b7280" font-size="10">Rmz ${format(node.rmz)} Nm</text>
    `);
  });

  model.elements.forEach((element) => {
    const start = nodePositions.get(element.i_node);
    const end = nodePositions.get(element.j_node);
    if (!start || !end) return;
    const midX = (start.x + end.x) / 2;
    svg.insertAdjacentHTML("beforeend", `
      <text x="${midX}" y="${centerY + 138}" text-anchor="middle" fill="#374151" font-size="10">Start: Fx ${format(element.forces.local_start.fx)} N, Fy ${format(element.forces.local_start.fy)} N, Mz ${format(element.forces.local_start.mz)} Nm</text>
      <text x="${midX}" y="${centerY + 152}" text-anchor="middle" fill="#374151" font-size="10">End: Fx ${format(element.forces.local_end.fx)} N, Fy ${format(element.forces.local_end.fy)} N, Mz ${format(element.forces.local_end.mz)} Nm</text>
    `);
  });

  svg.insertAdjacentHTML("beforeend", `
    <text x="${xScale(0)}" y="${centerY - 30}" text-anchor="start" fill="#374151" font-size="15">solver model</text>
  `);
}

function spreadOffsets(count, step) {
  if (count <= 1) return [0];
  const start = -((count - 1) * step) / 2;
  return Array.from({ length: count }, (_, index) => start + index * step);
}

function drawLoads(
  svg,
  loads,
  xScale,
  beamY,
  loadY,
  opacity = 1,
  distributedLayout = buildDistributedLoadLayout([]),
  pointMomentLayout = buildPointMomentLayout([], 0),
) {
  const laneStep = 72;
  const distributedMaxVisualHeight = 42;
  const distributedMaxMagnitude = maxDistributedLoadMagnitude(loads.filter((load) => load?.type === "udl" || load?.type === "vdl"));
  const topDistributedRows = distributedLayout.topRowCount;
  const topDistributedEnvelope = beamY - ((topDistributedRows - 1) * laneStep + distributedMaxVisualHeight);
  const beamLoadTopY = beamY - 6;
  const beamLoadBottomY = beamY + 6;
  loads.forEach((load) => {
    if (!load || !load.type) return;

    if (load.type === "point") {
      if (!Number.isFinite(Number(load.x)) || !Number.isFinite(Number(load.value))) return;
      const x = xScale(load.x);
      const direction = Number(load.value) >= 0 ? 1 : -1;
      const laneRow = pointMomentLayout.rows.get(load.id) ?? 0;
      const laneBaseline = beamY - laneRow * laneStep;
      const laneY = laneBaseline - 52;
      const yStart = laneY;
      const yEnd = direction >= 0
        ? (laneRow === 0 ? beamLoadTopY : laneBaseline - 6)
        : (laneRow === 0 ? beamLoadBottomY : laneBaseline + 6);
      const labelX = direction >= 0 ? x : x + 16;
      const labelY = direction >= 0 ? laneY - 10 : laneY + 18;
      const textAnchor = direction >= 0 ? "middle" : "start";
      svg.insertAdjacentHTML("beforeend", `
        <line x1="${x}" y1="${yStart}" x2="${x}" y2="${yEnd}" stroke="${LOAD_COLOR}" stroke-width="3" marker-end="url(#loadArrow)" opacity="${opacity}"></line>
        <text x="${labelX}" y="${labelY}" text-anchor="${textAnchor}" fill="${LOAD_TEXT_COLOR}" font-size="13" opacity="${opacity}">P ${format(load.value)} kN</text>
      `);
    }

    if (load.type === "moment") {
      if (!Number.isFinite(Number(load.x)) || !Number.isFinite(Number(load.value))) return;
      const x = xScale(load.x);
      const laneRow = pointMomentLayout.rows.get(load.id) ?? 0;
      const laneBaseline = beamY - laneRow * laneStep;
      const laneY = laneBaseline - 52;
      const direction = Number(load.value) >= 0 ? 1 : -1;
      const sweep = direction >= 0 ? 0 : 1;
      svg.insertAdjacentHTML("beforeend", `
        <path d="M ${x - 22} ${laneY + 10} A 22 22 0 1 ${sweep} ${x + 22} ${laneY + 10}" fill="none" stroke="${LOAD_COLOR}" stroke-width="3" marker-end="url(#momentArrow)" opacity="${opacity}"></path>
        <text x="${x}" y="${laneY - 18}" text-anchor="middle" fill="${LOAD_TEXT_COLOR}" font-size="13" opacity="${opacity}">M ${format(load.value)} kNm</text>
      `);
    }

    if (load.type === "udl") {
      if (!Number.isFinite(Number(load.start)) || !Number.isFinite(Number(load.end)) || !Number.isFinite(Number(load.value))) return;
      drawDistributedLoad(
        svg,
        xScale(load.start),
        xScale(load.end),
        beamY,
        loadY,
        load.value,
        load.value,
        opacity,
        distributedLayout.rows.get(load.id) ?? { row: 0, bucket: "positive" },
        distributedMaxMagnitude,
        beamLoadTopY,
        beamLoadBottomY,
        distributedLabelOptions(load, loads, distributedLayout),
      );
    }

    if (load.type === "vdl") {
      if (
        !Number.isFinite(Number(load.start))
        || !Number.isFinite(Number(load.end))
        || !Number.isFinite(Number(load.start_value))
        || !Number.isFinite(Number(load.end_value))
      ) return;
      drawDistributedLoad(
        svg,
        xScale(load.start),
        xScale(load.end),
        beamY,
        loadY,
        load.start_value,
        load.end_value,
        opacity,
        distributedLayout.rows.get(load.id) ?? { row: 0, bucket: "positive" },
        distributedMaxMagnitude,
        beamLoadTopY,
        beamLoadBottomY,
        distributedLabelOptions(load, loads, distributedLayout),
      );
    }
  });
}

function buildDisplayLoads() {
  return validLoads().map((load) => ({
    id: load.id,
    type: load.type,
    x: load.x === "" ? null : Number(load.x),
    start: load.start === "" ? null : Number(load.start),
    end: load.end === "" ? null : Number(load.end),
    value: load.value === "" ? null : Number(load.value),
    start_value: load.start_value === "" ? null : Number(load.start_value),
    end_value: load.end_value === "" ? null : Number(load.end_value)
  }));
}

function drawDistributedLoad(
  svg,
  x0,
  x1,
  beamY,
  loadY,
  q0,
  q1,
  opacity = 1,
  lane = { row: 0, bucket: "positive" },
  maxMagnitude = 1,
  beamLoadTopY = beamY - 6,
  beamLoadBottomY = beamY + 6,
  labelOptions = { showStartLabel: true, showEndLabel: true, showCenterLabel: true },
) {
  const q0Value = Number(q0);
  const q1Value = Number(q1);
  if (!Number.isFinite(x0) || !Number.isFinite(x1) || !Number.isFinite(q0Value) || !Number.isFinite(q1Value)) return;
  const rowStep = 72;
  const maxVisualHeight = 42;
  const bucket = lane.bucket ?? "positive";
  const row = lane.row ?? 0;
  const laneBaseline = bucket === "negative" ? beamY + row * rowStep : beamY - row * rowStep;
  const scaledMagnitude = (value) => (Math.abs(value) / Math.max(maxMagnitude, 1e-9)) * maxVisualHeight;
  const ordinateY = (value) => {
    if (value > 0) return laneBaseline - scaledMagnitude(value);
    if (value < 0) return laneBaseline + scaledMagnitude(Math.abs(value));
    return laneBaseline;
  };
  const topLeft = ordinateY(q0Value);
  const topRight = ordinateY(q1Value);
  const arrowCount = Math.max(3, Math.round((x1 - x0) / 60));
  const labelY = (q0Value < 0 || q1Value < 0) && !(q0Value > 0 || q1Value > 0)
    ? Math.max(topLeft, topRight) + 20
    : Math.min(topLeft, topRight) - 8;
  let arrows = "";
  for (let index = 0; index < arrowCount; index += 1) {
    const t = arrowCount === 1 ? 0 : index / (arrowCount - 1);
    const x = x0 + (x1 - x0) * t;
    const yTop = topLeft + (topRight - topLeft) * t;
    const localValue = q0Value + (q1Value - q0Value) * t;
    const yStart = yTop;
    const yEnd = row === 0
      ? (localValue < 0 ? beamLoadBottomY : beamLoadTopY)
      : laneBaseline;
    const arrowLength = Math.abs(yEnd - yStart);
    const marker = arrowLength >= 14 ? ' marker-end="url(#loadArrow)"' : "";
    arrows += `<line x1="${x}" y1="${yStart}" x2="${x}" y2="${yEnd}" stroke="${LOAD_COLOR}" stroke-width="2.2"${marker} opacity="${opacity}"></line>`;
  }
  const topPath = `
    M ${x0} ${topLeft}
    L ${x1} ${topRight}
    L ${x1} ${laneBaseline}
    L ${x0} ${laneBaseline}
    Z
  `;
  const startLabel = labelOptions.showStartLabel
    ? `<text x="${x0}" y="${q0Value < 0 ? topLeft + 18 : topLeft - 6}" text-anchor="middle" fill="${LOAD_TEXT_COLOR}" font-size="12" opacity="${opacity}">${format(q0Value)} kN/m</text>`
    : "";
  const endLabel = labelOptions.showEndLabel
    ? `<text x="${x1}" y="${q1Value < 0 ? topRight + 18 : topRight - 6}" text-anchor="middle" fill="${LOAD_TEXT_COLOR}" font-size="12" opacity="${opacity}">${format(q1Value)} kN/m</text>`
    : "";
  const centerLabel = labelOptions.showCenterLabel
    ? `<text x="${(x0 + x1) / 2}" y="${labelY}" text-anchor="middle" fill="${LOAD_TEXT_COLOR}" font-size="13" opacity="${opacity}">${formatDistributedLoadLabel(q0Value, q1Value)} kN/m</text>`
    : "";
  svg.insertAdjacentHTML("beforeend", `
    <path d="${topPath}" fill="rgba(57,255,20,0.08)" stroke="none" opacity="${opacity}"></path>
    <path d="M ${x0} ${topLeft} L ${x1} ${topRight}" fill="none" stroke="${LOAD_COLOR}" stroke-width="3" opacity="${opacity}"></path>
    <line x1="${x0}" y1="${Math.min(topLeft, laneBaseline)}" x2="${x0}" y2="${Math.max(topLeft, laneBaseline)}" stroke="${LOAD_COLOR}" stroke-width="2" opacity="${0.5 * opacity}"></line>
    <line x1="${x1}" y1="${Math.min(topRight, laneBaseline)}" x2="${x1}" y2="${Math.max(topRight, laneBaseline)}" stroke="${LOAD_COLOR}" stroke-width="2" opacity="${0.5 * opacity}"></line>
    ${arrows}
    ${startLabel}
    ${endLabel}
    ${centerLabel}
  `);
}

function distributedLabelOptions(load, loads, distributedLayout) {
  if (load.type === "udl") {
    return { showStartLabel: false, showEndLabel: false, showCenterLabel: true };
  }

  const lane = distributedLayout.rows.get(load.id);
  if (!lane) return { showStartLabel: true, showEndLabel: true, showCenterLabel: false };

  const start = Number(load.start);
  const end = Number(load.end);
  const startValue = Number(load.start_value);
  const endValue = Number(load.end_value);
  const sameLaneLoads = loads.filter((candidate) => {
    if (!candidate || candidate.id === load.id) return false;
    const candidateLane = distributedLayout.rows.get(candidate.id);
    return candidateLane && candidateLane.row === lane.row && candidateLane.bucket === lane.bucket;
  });

  const hasMatchingUdlAtStart = sameLaneLoads.some((candidate) =>
    candidate.type === "udl"
    && Math.abs(Number(candidate.end) - start) < 1e-9
    && Math.abs(Number(candidate.value) - startValue) < 1e-9
  );
  const hasMatchingUdlAtEnd = sameLaneLoads.some((candidate) =>
    candidate.type === "udl"
    && Math.abs(Number(candidate.start) - end) < 1e-9
    && Math.abs(Number(candidate.value) - endValue) < 1e-9
  );

  return {
    showStartLabel: !hasMatchingUdlAtStart,
    showEndLabel: !hasMatchingUdlAtEnd,
    showCenterLabel: false,
  };
}

function buildDistributedLoadLayout(loads) {
  const rows = new Map();
  const topLaneEnds = [];
  const bottomLaneEnds = [];
  [...loads]
    .filter((load) => Number.isFinite(Number(load.start)) && Number.isFinite(Number(load.end)))
    .sort((a, b) => {
      const startDelta = Number(a.start) - Number(b.start);
      if (Math.abs(startDelta) > 1e-9) return startDelta;
      const aQ0 = a.type === "udl" ? Number(a.value) : Number(a.start_value);
      const aQ1 = a.type === "udl" ? Number(a.value) : Number(a.end_value);
      const bQ0 = b.type === "udl" ? Number(b.value) : Number(b.start_value);
      const bQ1 = b.type === "udl" ? Number(b.value) : Number(b.end_value);
      const aPriority = (aQ0 < 0 && aQ1 < 0) ? 2 : ((aQ0 > 0 && aQ1 > 0) ? 1 : 0);
      const bPriority = (bQ0 < 0 && bQ1 < 0) ? 2 : ((bQ0 > 0 && bQ1 > 0) ? 1 : 0);
      if (aPriority !== bPriority) return aPriority - bPriority;
      return Number(a.end) - Number(b.end);
    })
    .forEach((load) => {
      const q0 = load.type === "udl" ? Number(load.value) : Number(load.start_value);
      const q1 = load.type === "udl" ? Number(load.value) : Number(load.end_value);
      const bucket = (q0 < 0 && q1 < 0) ? "negative" : ((q0 > 0 && q1 > 0) ? "positive" : "mixed");
      const laneEnds = bucket === "negative" ? bottomLaneEnds : topLaneEnds;
      let rowIndex = laneEnds.findIndex((rowEnd) => Number(load.start) >= rowEnd + 1e-9 || Math.abs(Number(load.start) - rowEnd) <= 1e-9);
      if (rowIndex === -1) {
        rowIndex = laneEnds.length;
        laneEnds.push(Number(load.end));
      } else {
        laneEnds[rowIndex] = Number(load.end);
      }
      rows.set(load.id, { row: rowIndex, bucket });
    });
  return {
    rows,
    positiveRowCount: topLaneEnds.length || 1,
    negativeRowCount: bottomLaneEnds.length || 0,
    mixedRowCount: topLaneEnds.length || 0,
    topRowCount: topLaneEnds.length || 1,
  };
}

function buildPointMomentLayout(loads, threshold, distributedLoads, distributedLayout) {
  const rows = new Map();
  const laneXs = [];
  const maxDistributedRows = Math.max(distributedLayout.positiveRowCount, distributedLayout.mixedRowCount);
  [...loads]
    .filter((load) => Number.isFinite(Number(load.x)))
    .sort((a, b) => Number(a.x) - Number(b.x))
    .forEach((load) => {
      const occupiedRows = distributedRowsAtX(Number(load.x), distributedLoads, distributedLayout);
      const minPointRow = occupiedRows.size ? Math.max(...occupiedRows) + 1 : 0;
      const preferredRows = minPointRow > 0
        ? [Math.max(minPointRow, maxDistributedRows)]
        : (maxDistributedRows > 1
          ? Array.from({ length: maxDistributedRows }, (_, index) => maxDistributedRows - 1 - index)
          : [0]);
      let rowIndex = preferredRows.find((row) =>
        !occupiedRows.has(row)
        && (!laneXs[row] || laneXs[row].every((x) => Math.abs(Number(load.x) - x) > threshold))
      );
      if (rowIndex === -1) {
        rowIndex = laneXs.findIndex((items, index) =>
          index >= Math.max(maxDistributedRows, minPointRow)
          && (!items || items.every((x) => Math.abs(Number(load.x) - x) > threshold))
        );
        if (rowIndex === -1) rowIndex = Math.max(laneXs.length, maxDistributedRows, minPointRow);
      }
      laneXs[rowIndex] = [...(laneXs[rowIndex] ?? []), Number(load.x)];
      rows.set(load.id, rowIndex);
    });
  return { rows, rowCount: laneXs.length };
}

function distributedRowsAtX(x, distributedLoads, distributedLayout) {
  const rows = new Set();
  distributedLoads.forEach((load) => {
    if (x < Number(load.start) - 1e-9 || x > Number(load.end) + 1e-9) return;
    const lane = distributedLayout.rows.get(load.id);
    if (!lane) return;
    if (lane.bucket === "negative") return;
    rows.add(lane.row);
  });
  return rows;
}

function longestSpanLength() {
  return Math.max(...state.spans.map((span) => Number(span.length) || 0), 0);
}

function maxDistributedLoadMagnitude(loads) {
  const magnitudes = loads.flatMap((load) => {
    if (load.type === "udl") return [Math.abs(Number(load.value) || 0)];
    return [Math.abs(Number(load.start_value) || 0), Math.abs(Number(load.end_value) || 0)];
  });
  return Math.max(...magnitudes, 1);
}

function formatDistributedLoadLabel(q0Value, q1Value) {
  return Math.abs(q0Value - q1Value) < 1e-9 ? format(q0Value) : `${format(q0Value)} to ${format(q1Value)}`;
}

function uniqueExtremaItems(items) {
  const unique = [];
  items.forEach((entry) => {
    const duplicate = unique.some((existing) =>
      Math.abs(existing.item.x - entry.item.x) < 1e-6
      && Math.abs(existing.item.value - entry.item.value) < 1e-6
    );
    if (!duplicate) unique.push(entry);
  });
  return unique;
}

function labelYForPoint(cy, baseline) {
  return cy < baseline ? cy - 10 : cy + 18;
}

function bindDiagramCursor(svg, xScale, guideTop, guideBottom, labelRows, pointsOfInterest) {
  svg.onmousemove = (event) => {
    const point = cursorSvgPoint(svg, event);
    const snappedX = snapDiagramX(svg, point.x, xScale, pointsOfInterest);
    renderDiagramCursor(svg, xScale(snappedX), guideTop, guideBottom, labelRows, snappedX);
  };
  svg.onmouseleave = () => {
    const existing = svg.querySelector("#diagramCursorLayer");
    if (existing) existing.remove();
  };
}

function cursorSvgPoint(svg, event) {
  const point = svg.createSVGPoint();
  point.x = event.clientX;
  point.y = event.clientY;
  return point.matrixTransform(svg.getScreenCTM().inverse());
}

function snapDiagramX(svg, mouseSvgX, xScale, pointsOfInterest) {
  const rawX = xFromSvg(mouseSvgX, svg, xScale);
  const nearest = pointsOfInterest.reduce((best, current) => (
    Math.abs(current - rawX) < Math.abs(best - rawX) ? current : best
  ), pointsOfInterest[0] ?? rawX);
  const snapToleranceX = 10 / ((960 - 30 - 30) / state.result.beam.length);
  return Math.abs(nearest - rawX) <= snapToleranceX ? nearest : clamp(rawX, 0, state.result.beam.length);
}

function xFromSvg(svgX, svg, xScale) {
  const left = xScale(0);
  const right = xScale(state.result.beam.length);
  const ratio = (svgX - left) / (right - left);
  return ratio * state.result.beam.length;
}

function renderDiagramCursor(svg, xPx, guideTop, guideBottom, labelRows, xValue) {
  const existing = svg.querySelector("#diagramCursorLayer");
  if (existing) existing.remove();
  const deflection = interpolatePlotValue("deflection", xValue);
  const moment = interpolatePlotValue("moment", xValue);
  const shear = interpolatePlotValue("shear", xValue);
  svg.insertAdjacentHTML("beforeend", `
    <g id="diagramCursorLayer" pointer-events="none">
      <line x1="${xPx}" y1="${guideTop}" x2="${xPx}" y2="${guideBottom}" stroke="rgba(15,23,42,0.65)" stroke-width="1.1"></line>
      <text x="${xPx + 8}" y="${guideTop + 18}" text-anchor="start" fill="#334155" font-size="12">x = ${format(xValue)} m</text>
      <text x="${xPx + 8}" y="${labelRows.deflectionY}" text-anchor="start" fill="#dc2626" font-size="12">${format(deflection)} mm</text>
      <text x="${xPx + 8}" y="${labelRows.momentY}" text-anchor="start" fill="#c2410c" font-size="12">${format(moment)} kNm</text>
      <text x="${xPx + 8}" y="${labelRows.shearY}" text-anchor="start" fill="#1d4ed8" font-size="12">${format(shear)} kN</text>
    </g>
  `);
}

function interpolatePlotValue(key, x) {
  const xValues = state.result.plots.x;
  const values = state.result.plots[key];
  const displayValues = values.map((value) => diagramDisplayValue(key, value));
  for (let index = 0; index < xValues.length; index += 1) {
    if (Math.abs(xValues[index] - x) < 1e-9) return displayValues[index];
  }
  for (let index = 1; index < xValues.length; index += 1) {
    const x0 = xValues[index - 1];
    const x1 = xValues[index];
    if (x0 === x1) continue;
    if (x >= x0 && x <= x1) {
      const t = (x - x0) / (x1 - x0);
      return displayValues[index - 1] + t * (displayValues[index] - displayValues[index - 1]);
    }
  }
  return displayValues[displayValues.length - 1] ?? 0;
}

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

function isSupportedLocation(x) {
  return state.result.supports.some((support) => Math.abs(Number(support.x) - Number(x)) < 1e-6);
}

function toBaseForce(value) {
  return Number(value) * 1000;
}

function toBaseDistributedLoad(value) {
  return Number(value) * 1000;
}

function toBaseMoment(value) {
  return Number(value) * 1000;
}

function toDisplayForce(value) {
  return Number(value) / 1000;
}

function toDisplayMoment(value) {
  return Number(value) / 1000;
}

function toDisplayDeflection(value) {
  return Number(value) * 1000;
}

function format(value) {
  return Number(value).toFixed(3).replace(/\.?0+$/, "");
}

function roundMs(value) {
  return Math.round(Number(value) * 10) / 10;
}

function diagramDisplayValue(key, value) {
  if (key === "deflection") return toDisplayDeflection(value);
  if (key === "moment") return -toDisplayMoment(value);
  if (key === "shear") return toDisplayForce(value);
  return Number(value);
}

renderTables();
queueSolve();
