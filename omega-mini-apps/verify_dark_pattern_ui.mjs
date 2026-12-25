import assert from "node:assert/strict";
import {
  DEFAULT_PUBLIC_BANNER,
  filterPrevalenceRows,
  mountDarkPatternPrevalenceUI,
  summarizePrevalenceRows,
} from "./apps/pa-rating-dashboard/dark_pattern_prevalence_view.js";

function createElement(tagName, ownerDocument) {
  return {
    tagName: String(tagName).toUpperCase(),
    type: "",
    value: "",
    name: "",
    ownerDocument,
    children: [],
    listeners: new Map(),
    _innerHTML: "",
    _textContent: "",
    set innerHTML(html) {
      this._innerHTML = String(html ?? "");
      this.children = parseHtmlFragments(this._innerHTML, this.ownerDocument);
    },
    get innerHTML() {
      return this._innerHTML;
    },
    set textContent(val) {
      this._textContent = String(val ?? "");
    },
    get textContent() {
      if (this.children.length > 0) {
        return this.children.map((c) => c.textContent).join("");
      }
      return this._textContent;
    },
    setAttribute(attr, val) {
      if (attr === "type") this.type = String(val);
      if (attr === "value") this.value = String(val);
      this.listeners.set(`__attr__${attr}`, String(val));
    },
    getAttribute(attr) {
      if (attr === "type" && this.type) return this.type;
      if (attr === "value") return this.value;
      return this.listeners.get(`__attr__${attr}`) ?? null;
    },
    addEventListener(eventName, handler) {
      const list = this.listeners.get(eventName) ?? [];
      list.push(handler);
      this.listeners.set(eventName, list);
    },
    dispatchEvent(eventName, nextValue) {
      if (typeof nextValue === "string") {
        this.value = nextValue;
      }
      const list = this.listeners.get(eventName) ?? [];
      for (const fn of list) {
        fn({ target: this });
      }
    },
    querySelector(selector) {
      const matches = this.querySelectorAll(selector);
      return matches[0] ?? null;
    },
    querySelectorAll(selector) {
      const results = [];
      const walk = (node) => {
        for (const child of node.children ?? []) {
          if (matchesSelector(child, selector)) {
            results.push(child);
          }
          walk(child);
        }
      };
      walk(this);
      return results;
    },
  };
}

function matchesSelector(el, selector) {
  const sel = selector.trim();
  if (sel.startsWith("#")) {
    return el.getAttribute("id") === sel.slice(1);
  }
  if (sel.startsWith(".")) {
    const cls = sel.slice(1);
    const classAttr = el.getAttribute("class") ?? "";
    return classAttr.split(/\s+/).includes(cls);
  }
  const attrMatch = sel.match(/^\[([a-zA-Z0-9_-]+)(?:="([^"]*)")?\]$/);
  if (attrMatch) {
    const [, attrName, expectedVal] = attrMatch;
    const actual = el.getAttribute(attrName);
    if (actual === null) return false;
    return expectedVal === undefined ? true : actual === expectedVal;
  }
  return el.tagName === sel.toUpperCase();
}

function parseHtmlFragments(html, doc) {
  // Stack-based tokenizer parser: the previous regex-pair parser mangled
  // nested same-name tags (KPI cards) and dropped void <input> elements.
  const roots = [];
  const stack = [];
  const VOID = new Set(["input", "br", "hr", "img", "meta", "link"]);
  const tokenRe = /<(\/?)([a-zA-Z0-9]+)((?:[^>"']|"[^"]*"|'[^']*')*)\/?>|([^<]+)/g;
  let m;
  const appendNode = (el) => {
    if (stack.length) stack[stack.length - 1].children.push(el);
    else roots.push(el);
  };
  while ((m = tokenRe.exec(String(html))) !== null) {
    const [, slash, tagRaw, rawAttrs, text] = m;
    if (text !== undefined) {
      if (stack.length) {
        const top = stack[stack.length - 1];
        top._textContent = (top._textContent || "") + text;
      }
      continue;
    }
    const tag = tagRaw.toUpperCase();
    if (slash) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tagName === tag) { stack.length = i; break; }
      }
      continue;
    }
    const el = createElement(tag, doc);
    const attrRegex = /([a-zA-Z0-9_-]+)="([^"]*)"/g;
    let aMatch;
    while ((aMatch = attrRegex.exec(rawAttrs || "")) !== null) {
      el.setAttribute(aMatch[1], aMatch[2]);
    }
    appendNode(el);
    const selfClosing = /\/\s*$/.test(rawAttrs || "") || VOID.has(tag.toLowerCase());
    if (!selfClosing) stack.push(el);
  }
  return roots;
}

function createDocument() {
  const doc = {
    createElement(tag) {
      return createElement(tag, doc);
    },
  };
  return doc;
}

const sampleRows = [
  {
    trap_category: "REDOS",
    signal_code: "REDOS_BACKTRACK_GUARD",
    insurer_name: "Keystone Shield Health",
    service_date: "2026-04-15",
    medical_code: "99214",
    carc_code: "CARC-96",
    hit_count: 3,
    redos_hit_count: 3,
    carc_hit_count: 3,
    last_detail: "Oversized narrative guarded on claim CLM-101",
  },
  {
    trap_category: "CARC_MASKING",
    signal_code: "VAGUE_DENIAL_RATIONALE",
    insurer_name: "Penn Valley Insurers",
    service_date: "2026-05-02",
    medical_code: "27447",
    carc_code: "CARC-50",
    hit_count: 2,
    redos_hit_count: 0,
    carc_hit_count: 2,
    last_detail: "Placeholder reason OTHER flagged",
  },
  {
    trap_category: "ZERO_PAYMENT",
    signal_code: "PA_ZERO_PAYMENT_UNCLASSIFIED",
    insurer_name: "Keystone Shield Health",
    service_date: "2026-06-10",
    medical_code: "99213",
    carc_code: "",
    hit_count: 1,
    redos_hit_count: 0,
    carc_hit_count: 0,
    last_detail: "Allowed > 0 with paid == 0 and missing CARC",
  },
];

const doc = createDocument();
const host = doc.createElement("div");
host.setAttribute("id", "dark-pattern-host");

const controller = mountDarkPatternPrevalenceUI(host, {
  banner: DEFAULT_PUBLIC_BANNER,
  rows: sampleRows,
});

// 1. Verify public banner headline and all-caps body
const headlineText = host.querySelector('[data-dp-field="headline"]')?.textContent ?? "";
const bodyText = host.querySelector('[data-dp-field="body"]')?.textContent ?? "";
assert.equal(headlineText, DEFAULT_PUBLIC_BANNER.headline);
assert.equal(bodyText, DEFAULT_PUBLIC_BANNER.body);
assert.equal(bodyText, bodyText.toUpperCase());

// 2. Verify KPI counters (total hits, ReDoS hits, CARC hits, affected insurers)
const expectedSummary = summarizePrevalenceRows(sampleRows);
assert.equal(expectedSummary.total_hits, 6);
assert.equal(expectedSummary.total_redos_hits, 3);
assert.equal(expectedSummary.total_carc_hits, 5);
assert.equal(expectedSummary.distinct_insurers_count, 2);

assert.equal(host.querySelector('[data-dp-kpi="total_hits"]')?.textContent, "6");
assert.equal(host.querySelector('[data-dp-kpi="total_redos_hits"]')?.textContent, "3");
assert.equal(host.querySelector('[data-dp-kpi="total_carc_hits"]')?.textContent, "5");
assert.equal(host.querySelector('[data-dp-kpi="distinct_insurers_count"]')?.textContent, "2");

// 3. Verify insurer, date, medical code, and CARC filtering
const insurerFilter = host.querySelector('[data-dp-filter="insurer"]');
insurerFilter.dispatchEvent("input", "Penn Valley");
assert.equal(host.querySelector('[data-dp-field="row_count"]')?.textContent, "1 of 3 entries");

insurerFilter.dispatchEvent("input", "");
const dateFilter = host.querySelector('[data-dp-filter="serviceDate"]');
dateFilter.dispatchEvent("change", "2026-04-15");
assert.equal(host.querySelector('[data-dp-field="row_count"]')?.textContent, "1 of 3 entries");

dateFilter.dispatchEvent("change", "");
const codeFilter = host.querySelector('[data-dp-filter="medicalCode"]');
codeFilter.dispatchEvent("input", "99213");
assert.equal(host.querySelector('[data-dp-field="row_count"]')?.textContent, "1 of 3 entries");

codeFilter.dispatchEvent("input", "");
const carcFilter = host.querySelector('[data-dp-filter="carcCode"]');
carcFilter.dispatchEvent("input", "CARC-96");
assert.equal(host.querySelector('[data-dp-field="row_count"]')?.textContent, "1 of 3 entries");

// Pure filter helper check across combined criteria
const filtered = filterPrevalenceRows(sampleRows, {
  insurer: "Keystone Shield Health",
  serviceDate: "2026-04-15",
  medicalCode: "99214",
  carcCode: "CARC-96",
  trapCategory: "REDOS",
});
assert.equal(filtered.length, 1);
assert.equal(filtered[0].hit_count, 3);

// 4. Verify reset restores full row count and live payload updates refresh counters
const resetBtn = host.querySelector('[data-dp-action="reset-filters"]');
resetBtn.dispatchEvent("click");
assert.equal(host.querySelector('[data-dp-field="row_count"]')?.textContent, "3 of 3 entries");

controller.updatePayload({
  rows: [
    ...sampleRows,
    {
      trap_category: "REDOS",
      signal_code: "REDOS_BACKTRACK_GUARD",
      insurer_name: "Allegheny Health Plan",
      service_date: "2026-07-01",
      medical_code: "70553",
      carc_code: "CARC-96",
      hit_count: 4,
      redos_hit_count: 4,
      carc_hit_count: 4,
      last_detail: "Second ReDoS guard trigger",
    },
  ],
});

assert.equal(host.querySelector('[data-dp-kpi="total_hits"]')?.textContent, "10");
assert.equal(host.querySelector('[data-dp-kpi="total_redos_hits"]')?.textContent, "7");
assert.equal(host.querySelector('[data-dp-kpi="total_carc_hits"]')?.textContent, "9");
assert.equal(host.querySelector('[data-dp-kpi="distinct_insurers_count"]')?.textContent, "3");

console.log("PASS: verify_dark_pattern_ui.mjs verified banner, ReDoS/CARC KPIs, and insurer/date/code filters.");
