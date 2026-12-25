import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";

const candidates = [
  path.join(process.env.HOME || "", "mini-apps", "pa-rating-dashboard", "index.html"),
  path.resolve("apps/pa-rating-dashboard/index.html"),
];
const htmlPath = candidates.find((p) => p && fs.existsSync(p));
assert.ok(htmlPath, "pa-rating-dashboard/index.html not found in expected paths");

const html = fs.readFileSync(htmlPath, "utf8");
const scriptMatches = [...html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)];
assert.ok(scriptMatches.length > 0, "Expected at least one <script> block in index.html");

function createMockNode(tagName, attrs = {}, textContent = "") {
  const classes = new Set(String(attrs.class || "").split(/\s+/).filter(Boolean));
  const attributes = { ...attrs };
  const children = [];
  const node = {
    tagName: String(tagName).toUpperCase(),
    textContent: String(textContent),
    value: attrs.value ?? "",
    style: {},
    children,
    classList: {
      contains: (c) => classes.has(c),
      add: (c) => classes.add(c),
      remove: (c) => classes.delete(c),
    },
    getAttribute: (k) => (k in attributes ? String(attributes[k]) : null),
    setAttribute: (k, v) => {
      attributes[k] = String(v);
    },
    appendChild(child) {
      child.parentNode = node;
      children.push(child);
      return child;
    },
    querySelector(selector) {
      const all = node.querySelectorAll(selector);
      return all.length > 0 ? all[0] : null;
    },
    querySelectorAll(selector) {
      const results = [];
      const parts = selector.split(",").map((s) => s.trim()).filter(Boolean);
      function matchesSingle(el, sel) {
        if (sel.startsWith("#")) return el.getAttribute("id") === sel.slice(1);
        if (sel.startsWith(".")) return el.classList.contains(sel.slice(1));
        const attrEq = sel.match(/^\[([^=\]]+)='([^']*)'\]$/) || sel.match(/^\[([^=\]]+)="([^"]*)"\]$/);
        if (attrEq) return el.getAttribute(attrEq[1]) === attrEq[2];
        const attrOnly = sel.match(/^\[([^\]]+)\]$/);
        if (attrOnly) return el.getAttribute(attrOnly[1]) !== null;
        const tagAttr = sel.match(/^([a-zA-Z0-9-]+)\[([^\]]+)\]$/);
        if (tagAttr) {
          return el.tagName === tagAttr[1].toUpperCase() && el.getAttribute(tagAttr[2]) !== null;
        }
        const tagClass = sel.match(/^([a-zA-Z0-9-]+)\.([a-zA-Z0-9_-]+)$/);
        if (tagClass) {
          return el.tagName === tagClass[1].toUpperCase() && el.classList.contains(tagClass[2]);
        }
        return el.tagName === sel.toUpperCase();
      }
      function walk(el) {
        for (const ch of el.children) {
          if (parts.some((p) => matchesSingle(ch, p))) {
            results.push(ch);
          }
          walk(ch);
        }
      }
      walk(node);
      return results;
    },
  };
  return node;
}

const root = createMockNode("html");
const body = createMockNode("body");
const areaSelect = createMockNode("select", { id: "ratingAreaSelect", "data-active-area": "ALL", value: "ALL" }, "");
const fipsSelect = createMockNode("select", { id: "countySelect", "data-active-fips": "", value: "" }, "");
body.appendChild(areaSelect);
body.appendChild(fipsSelect);

// KPI tiles
const kpiCarriersVal = createMockNode("span", { "data-kpi-value": "true" }, "0");
const kpiCarriers = createMockNode("div", { "data-kpi": "carriers", class: "kpi-card" }, "Active Carriers");
kpiCarriers.appendChild(kpiCarriersVal);

const kpiSilverVal = createMockNode("span", { "data-kpi-value": "true" }, "$0.00");
const kpiSilver = createMockNode("div", { "data-kpi": "silver_benchmark", class: "kpi-card" }, "Avg Silver Benchmark");
kpiSilver.appendChild(kpiSilverVal);

const kpiEnrollVal = createMockNode("span", { "data-kpi-value": "true" }, "0");
const kpiEnroll = createMockNode("div", { "data-kpi": "enrollment", class: "kpi-card" }, "Enrollment");
kpiEnroll.appendChild(kpiEnrollVal);

body.appendChild(kpiCarriers);
body.appendChild(kpiSilver);
body.appendChild(kpiEnroll);

// Carrier comparison matrix: one sample row (33871) and one documented PY2027 row (22444)
const tbody = createMockNode("tbody");
const sampleRow = createMockNode("tr", { "data-hios": "33871" });
const sampleBench = createMockNode("td", { "data-col": "benchmark", class: "col-benchmark" }, "$399.00");
const sampleEnr = createMockNode("td", { "data-col": "enrollment", class: "col-enrollment" }, "100");
sampleRow.appendChild(sampleBench);
sampleRow.appendChild(sampleEnr);

const docRow = createMockNode("tr", { "data-hios": "22444", "data-documented": "true", class: "documented-row" });
const docDelta = createMockNode("td", { "data-col": "delta", class: "col-delta" }, "+2.4% (Req -> Appr)");
const docBench = createMockNode("td", { "data-col": "benchmark", class: "col-benchmark" }, "$412.50");
docRow.appendChild(docDelta);
docRow.appendChild(docBench);

tbody.appendChild(sampleRow);
tbody.appendChild(docRow);
body.appendChild(tbody);

// Enrollment bar for Lehigh County (42077)
const barLehigh = createMockNode("div", { "data-county-fips": "42077", class: "enrollment-bar" });
const barFill = createMockNode("div", { "data-bar-fill": "true", class: "bar-fill" });
const barVal = createMockNode("span", { "data-bar-value": "true", class: "bar-value" }, "0");
barLehigh.appendChild(barFill);
barLehigh.appendChild(barVal);
body.appendChild(barLehigh);

root.appendChild(body);

const listeners = new Map();
const sandbox = {
  console,
  document: {
    readyState: "complete",
    documentElement: root,
    body,
    addEventListener: (ev, fn) => listeners.set(ev, fn),
    querySelector: (sel) => body.querySelector(sel),
    querySelectorAll: (sel) => body.querySelectorAll(sel),
  },
  window: {
    addEventListener: (ev, fn) => listeners.set(ev, fn),
    dispatchEvent: () => {},
  },
  CustomEvent: class CustomEvent {
    constructor(type, init) {
      this.type = type;
      this.detail = init?.detail;
    }
  },
  fetch: async () => ({ ok: false }),
};
sandbox.window.document = sandbox.document;
sandbox.window.CustomEvent = sandbox.CustomEvent;

const context = vm.createContext(sandbox);
for (const match of scriptMatches) {
  vm.runInContext(match[1], context, { filename: "index.html" });
}

assert.equal(typeof sandbox.window.applyLiveRatingSeed, "function", "applyLiveRatingSeed should be bound");

const livePayload = {
  data_mode: "LIVE_INGESTED",
  generated_at_utc: "2026-12-15T00:00:00Z",
  county_hios_records: [
    {
      county_fips: "42077",
      county_name: "Lehigh",
      rating_area_id: "RA6",
      hios_issuer_id: "33871",
      silver_benchmark: "455.25",
      rate_change_pct: "6.5000",
      enrollment: 2400,
    },
    {
      county_fips: "42077",
      county_name: "Lehigh",
      rating_area_id: "RA6",
      hios_issuer_id: "22444",
      silver_benchmark: "480.75",
      rate_change_pct: "2.4000",
      enrollment: 1600,
    },
    {
      county_fips: "42101",
      county_name: "Philadelphia",
      rating_area_id: "RA1",
      hios_issuer_id: "33871",
      silver_benchmark: "510.00",
      rate_change_pct: "8.0000",
      enrollment: 9000,
    },
  ],
  byFips: {
    "42077": [
      {
        county_fips: "42077",
        county_name: "Lehigh",
        rating_area_id: "RA6",
        hios_issuer_id: "33871",
        silver_benchmark: "455.25",
        rate_change_pct: "6.5000",
        enrollment: 2400,
      },
      {
        county_fips: "42077",
        county_name: "Lehigh",
        rating_area_id: "RA6",
        hios_issuer_id: "22444",
        silver_benchmark: "480.75",
        rate_change_pct: "2.4000",
        enrollment: 1600,
      },
    ],
    "42101": [
      {
        county_fips: "42101",
        county_name: "Philadelphia",
        rating_area_id: "RA1",
        hios_issuer_id: "33871",
        silver_benchmark: "510.00",
        rate_change_pct: "8.0000",
        enrollment: 9000,
      },
    ],
  },
  byRatingArea: {},
};

// 1. Scope to Lehigh County (42077)
fipsSelect.value = "42077";
fipsSelect.setAttribute("data-active-fips", "42077");
sandbox.window.applyLiveRatingSeed(livePayload);

assert.equal(kpiCarriersVal.textContent, "2", "Lehigh should scope to 2 active HIOS issuers");
assert.equal(kpiSilverVal.textContent, "$468.00", "Average of 455.25 and 480.75 should be $468.00");
assert.equal(kpiEnrollVal.textContent, "4,000", "Lehigh enrollment total should be 4,000");

// 2. Sample row updates while documented PY2027 row delta and benchmark remain preserved
assert.equal(sampleBench.textContent, "$455.25");
assert.equal(sampleEnr.textContent, "2,400");
assert.equal(docDelta.textContent, "+2.4% (Req -> Appr)", "Documented PY2027 delta must remain intact");
assert.equal(docBench.textContent, "$412.50", "Documented PY2027 row must not be overwritten");

// 3. Enrollment bar updates width and count
assert.equal(barVal.textContent, "4,000");
assert.equal(barFill.style.width, "100%");

// 4. Non-destructive ZIP / unmapped input does not mutate active KPIs or silently default
fipsSelect.value = "18001";
fipsSelect.setAttribute("data-active-fips", "18001");
sandbox.window.applyLiveRatingSeed(livePayload);
assert.equal(kpiCarriersVal.textContent, "0", "Unmapped/ZIP input must scope to 0 matched records rather than silent default");
assert.equal(docDelta.textContent, "+2.4% (Req -> Appr)");

console.log("PASS: applyLiveRatingSeed KPI scoping, documented row preservation, and non-destructive lookup invariants verified.");
