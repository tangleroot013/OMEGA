export const DEFAULT_PUBLIC_BANNER = Object.freeze({
  headline:
    "PUBLIC AUDIT ALERT: DATA POISONING, DARK PATTERNS & REDOS DETECTION ACTIVE",
  body:
    "THIS PUBLIC AUDIT INTERFACE MONITORS BILLING AND CLAIMS DATA FOR STATISTICAL " +
    "BASELINE POISONING, RATIONALE MASKING, REPLAY INGESTION, PATH TRAVERSAL, " +
    "REGEX BACKTRACKING (REDOS), AND TEMPORAL VERSION MISMATCHES. EVERY DETECTED " +
    "PATTERN OR NON-ANOMALY TRAP IS LOGGED LOUDLY AND RECORDED IN " +
    "DARK_PATTERN_PREVALENCE BY INSURER, DATE, MEDICAL CODE, AND REDOS/CARC COUNTS.",
  active: true,
});

export function summarizePrevalenceRows(rows = []) {
  let totalHits = 0;
  let totalRedosHits = 0;
  let totalCarcHits = 0;
  const insurers = new Set();
  const codes = new Set();

  for (const row of rows) {
    const hits = Number(row.hit_count ?? 0) || 0;
    const redos = Number(row.redos_hit_count ?? 0) || 0;
    const carc = Number(row.carc_hit_count ?? 0) || 0;

    totalHits += hits;
    totalRedosHits += redos;
    totalCarcHits += carc;

    if (row.insurer_name) insurers.add(String(row.insurer_name));
    if (row.medical_code) codes.add(String(row.medical_code));
  }

  return {
    total_hits: totalHits,
    total_redos_hits: totalRedosHits,
    total_carc_hits: totalCarcHits,
    distinct_insurers_count: insurers.size,
    distinct_medical_codes_count: codes.size,
    distinct_rows_count: rows.length,
  };
}

export function filterPrevalenceRows(rows = [], criteria = {}) {
  const insurerQuery = String(criteria.insurer ?? "").trim().toLowerCase();
  const dateQuery = String(criteria.serviceDate ?? "").trim();
  const codeQuery = String(criteria.medicalCode ?? "").trim().toUpperCase();
  const carcQuery = String(criteria.carcCode ?? "").trim().toUpperCase();
  const categoryQuery = String(criteria.trapCategory ?? "").trim().toUpperCase();

  return rows.filter((row) => {
    if (insurerQuery && !String(row.insurer_name ?? "").toLowerCase().includes(insurerQuery)) {
      return false;
    }
    if (dateQuery && String(row.service_date ?? "") !== dateQuery) {
      return false;
    }
    if (codeQuery && !String(row.medical_code ?? "").toUpperCase().includes(codeQuery)) {
      return false;
    }
    if (carcQuery && !String(row.carc_code ?? "").toUpperCase().includes(carcQuery)) {
      return false;
    }
    if (categoryQuery && String(row.trap_category ?? "").toUpperCase() !== categoryQuery) {
      return false;
    }
    return true;
  });
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function mountDarkPatternPrevalenceUI(container, initialPayload = {}) {
  if (!container) {
    throw new Error("mountDarkPatternPrevalenceUI requires a target container element");
  }

  const state = {
    banner: {
      ...DEFAULT_PUBLIC_BANNER,
      ...(initialPayload.banner ?? {}),
    },
    rows: Array.isArray(initialPayload.rows) ? [...initialPayload.rows] : [],
    criteria: {
      insurer: "",
      serviceDate: "",
      medicalCode: "",
      carcCode: "",
      trapCategory: "",
    },
  };

  container.innerHTML = `
    <section id="public-dark-pattern-banner" class="dp-public-banner" role="region" aria-label="Public Dark Pattern and ReDoS Alert">
      <div class="dp-banner-kicker" data-dp-field="headline"></div>
      <p class="dp-banner-copy" data-dp-field="body"></p>
      <div class="dp-kpi-strip" aria-label="Dark Pattern and ReDoS Prevalence Totals">
        <div class="dp-kpi-card">
          <span class="dp-kpi-label">Total Trap Hits</span>
          <strong class="dp-kpi-value" data-dp-kpi="total_hits">0</strong>
        </div>
        <div class="dp-kpi-card dp-kpi-redos">
          <span class="dp-kpi-label">ReDoS Guard Hits</span>
          <strong class="dp-kpi-value" data-dp-kpi="total_redos_hits">0</strong>
        </div>
        <div class="dp-kpi-card dp-kpi-carc">
          <span class="dp-kpi-label">CARC Flagged Hits</span>
          <strong class="dp-kpi-value" data-dp-kpi="total_carc_hits">0</strong>
        </div>
        <div class="dp-kpi-card">
          <span class="dp-kpi-label">Affected Insurers</span>
          <strong class="dp-kpi-value" data-dp-kpi="distinct_insurers_count">0</strong>
        </div>
      </div>
    </section>

    <section id="dark-pattern-prevalence-panel" class="dp-prevalence-panel" aria-label="Dark Pattern Prevalence Breakdown">
      <div class="dp-panel-header">
        <h3>dark_pattern_prevalence Summary</h3>
        <span class="dp-row-count" data-dp-field="row_count">0 entries</span>
      </div>

      <div class="dp-filters" role="group" aria-label="Filter Dark Pattern Prevalence">
        <label>
          Insurer
          <input type="text" data-dp-filter="insurer" placeholder="Filter insurer..." />
        </label>
        <label>
          Date
          <input type="date" data-dp-filter="serviceDate" />
        </label>
        <label>
          Medical Code
          <input type="text" data-dp-filter="medicalCode" placeholder="e.g. 99214" />
        </label>
        <label>
          CARC
          <input type="text" data-dp-filter="carcCode" placeholder="e.g. CARC-50" />
        </label>
        <label>
          Pattern
          <select data-dp-filter="trapCategory">
            <option value="">All Patterns</option>
            <option value="REDOS">REDOS</option>
            <option value="CARC_MASKING">CARC_MASKING</option>
            <option value="ZERO_PAYMENT">ZERO_PAYMENT</option>
            <option value="OUTLIER_FLOOD">OUTLIER_FLOOD</option>
            <option value="REPLAY_DUP">REPLAY_DUP</option>
            <option value="PATH_TRAVERSAL">PATH_TRAVERSAL</option>
            <option value="TEMPORAL_MISMATCH">TEMPORAL_MISMATCH</option>
          </select>
        </label>
        <button type="button" data-dp-action="reset-filters">Reset Filters</button>
      </div>

      <div class="dp-table-wrap">
        <table class="dp-prevalence-table">
          <thead>
            <tr>
              <th>Insurer</th>
              <th>Service Date</th>
              <th>Medical Code</th>
              <th>CARC</th>
              <th>Pattern / Signal</th>
              <th>Hits</th>
              <th>ReDoS</th>
              <th>CARC Hits</th>
              <th>Latest Detail</th>
            </tr>
          </thead>
          <tbody data-dp-field="tbody"></tbody>
        </table>
      </div>
    </section>
  `;

  const headlineEl = container.querySelector('[data-dp-field="headline"]');
  const bodyEl = container.querySelector('[data-dp-field="body"]');
  const rowCountEl = container.querySelector('[data-dp-field="row_count"]');
  const tbodyEl = container.querySelector('[data-dp-field="tbody"]');

  function render() {
    if (headlineEl) headlineEl.textContent = state.banner.headline;
    if (bodyEl) bodyEl.textContent = state.banner.body;

    const filteredRows = filterPrevalenceRows(state.rows, state.criteria);
    const summary = initialPayload.summary && !hasActiveFilter(state.criteria)
      ? { ...summarizePrevalenceRows(state.rows), ...initialPayload.summary }
      : summarizePrevalenceRows(state.rows);

    for (const [key, val] of Object.entries(summary)) {
      const kpiEl = container.querySelector(`[data-dp-kpi="${key}"]`);
      if (kpiEl) kpiEl.textContent = String(val);
    }

    if (rowCountEl) {
      rowCountEl.textContent = `${filteredRows.length} of ${state.rows.length} entries`;
    }

    if (!tbodyEl) return;

    if (filteredRows.length === 0) {
      tbodyEl.innerHTML =
        `<tr><td colspan="9" class="dp-empty-row">No dark_pattern_prevalence records match the active filter.</td></tr>`;
      return;
    }

    tbodyEl.innerHTML = filteredRows
      .map(
        (r) => `
          <tr data-trap-category="${escapeHtml(r.trap_category)}" data-redos-count="${Number(r.redos_hit_count ?? 0) || 0}" data-carc-count="${Number(r.carc_hit_count ?? 0) || 0}">
            <td>${escapeHtml(r.insurer_name)}</td>
            <td>${escapeHtml(r.service_date)}</td>
            <td><code>${escapeHtml(r.medical_code)}</code></td>
            <td><code>${escapeHtml(r.carc_code || "NONE")}</code></td>
            <td><strong>${escapeHtml(r.trap_category)}</strong> / <span>${escapeHtml(r.signal_code)}</span></td>
            <td>${Number(r.hit_count ?? 0) || 0}</td>
            <td>${Number(r.redos_hit_count ?? 0) || 0}</td>
            <td>${Number(r.carc_hit_count ?? 0) || 0}</td>
            <td>${escapeHtml(r.last_detail ?? "")}</td>
          </tr>
        `
      )
      .join("");
  }

  function hasActiveFilter(crit) {
    return Boolean(
      crit.insurer || crit.serviceDate || crit.medicalCode || crit.carcCode || crit.trapCategory
    );
  }

  for (const input of container.querySelectorAll("[data-dp-filter]")) {
    const fieldKey = input.getAttribute("data-dp-filter");
    const eventName = input.tagName === "SELECT" || input.type === "date" ? "change" : "input";
    input.addEventListener(eventName, () => {
      state.criteria[fieldKey] = input.value;
      render();
    });
  }

  const resetBtn = container.querySelector('[data-dp-action="reset-filters"]');
  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      state.criteria = {
        insurer: "",
        serviceDate: "",
        medicalCode: "",
        carcCode: "",
        trapCategory: "",
      };
      for (const input of container.querySelectorAll("[data-dp-filter]")) {
        input.value = "";
      }
      render();
    });
  }

  render();

  return {
    updatePayload(nextPayload = {}) {
      if (nextPayload.banner) {
        state.banner = { ...state.banner, ...nextPayload.banner };
      }
      if (Array.isArray(nextPayload.rows)) {
        state.rows = [...nextPayload.rows];
      }
      render();
    },
    getState() {
      return {
        banner: { ...state.banner },
        rows: [...state.rows],
        criteria: { ...state.criteria },
      };
    },
  };
}
