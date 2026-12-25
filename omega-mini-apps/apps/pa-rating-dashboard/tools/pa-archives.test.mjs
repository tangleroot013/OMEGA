// Adversarial matrix for the paArchives audit trail, wired to the REAL
// app.js exports (anonText / anonUrl / makeArchiveEntry / appendArchive /
// filterArchives / verifyArchiveChain). Run: node --test tools/pa-archives.test.mjs
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  anonText, anonUrl, makeArchiveEntry, appendArchive, filterArchives, verifyArchiveChain,
  migrateArchives, hmacSha256Hex,
} from "../app.js";

describe("1. Malformed URLs & origin/path handling", () => {
  it("strips query tokens and retains origin + path", () => {
    assert.equal(anonUrl("https://example.gov/path?token=supersecret12345&user=a@b.com"), "https://example.gov/path");
  });
  it("strips hash-fragment secrets", () => {
    const u = anonUrl("https://example.gov/rate-filings#access_token=abc999&sub=123");
    assert.equal(u, "https://example.gov/rate-filings");
    assert.ok(!u.includes("abc999"));
  });
  it("malformed URL falls back safely and still hashes", () => {
    const e = makeArchiveEntry({ source: "PID", action: "ping", url: "not-a-valid-url://[::1]:badport/../../etc/passwd?api_key=xyz", ts: "2026-12-16T00:00:00.000Z" });
    assert.match(e.entry_hash, /^[0-9a-f]{64}$/);
    assert.ok(!e.url.includes("api_key=xyz"));
  });
  it("strips embedded credentials; file paths keep safe text", () => {
    assert.equal(anonUrl("https://user:pass@cms.gov/data.csv"), "https://cms.gov/data.csv");
    assert.equal(anonUrl("file:///sdcard/Download/seed.json"), "file:///sdcard/Download/seed.json");
  });
  it("redacts person-identifying URL path segments", () => {
    assert.equal(
      anonUrl("https://cms.gov/members/Jane-Doe-12345/records?token=x"),
      "https://cms.gov/members/[REDACTED-PERSON]/records",
    );
  });
  it("strips control characters", () => {
    const e = makeArchiveEntry({ source: "Other", action: "manual", url: "https://x.gov/a\r\n", note: "L1\r\nL2\u0000end", ts: "2026-12-16T00:00:00.000Z" });
    assert.ok(!/[\r\n\u0000]/.test(e.url));
    assert.ok(!/[\r\n\u0000]/.test(e.note));
    assert.equal(anonUrl("javascript:alert(1)"), "javascript://[REDACTED-HOST]");
  });
});

describe("2. Encoded & obfuscated secrets + non-storage of content", () => {
  it("redacts bare token=, both PSEUDO forms, emails, claim IDs", () => {
    const note = anonText("Contact jane.doe@example.org for CLM-998877 and PSEUDO_0123456789abcdef and PSEUDO_member_fedcba9876543210 token=supersecret12345");
    assert.ok(!note.includes("jane.doe@example.org"));
    assert.ok(!note.includes("CLM-998877"));
    assert.ok(!note.includes("0123456789abcdef"));
    assert.ok(!note.includes("fedcba9876543210"));
    assert.ok(!note.includes("supersecret12345"));
    assert.match(note, /PSEUDO_01234567…/);
    assert.match(note, /PSEUDO_member_fedcba98…/);
  });
  it("redacts SSNs, DOBs, phones, member IDs; Bearer tokens", () => {
    const note = anonText("SSN 123-45-6789 DOB 01/02/1980 phone 555-867-5309 member ID MEM-88231 Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.signaturepart");
    assert.ok(!note.includes("123-45-6789"));
    assert.ok(!note.includes("01/02/1980"));
    assert.ok(!note.includes("555-867-5309"));
    assert.ok(!note.includes("MEM-88231"));
    assert.ok(!note.includes("eyJzdWIiOiIxIn0"));
  });
  it("redacts percent-encoded secrets (single decode pass)", () => {
    const note = anonText("Encoded user%40example.org and token%3Dsecret98765");
    assert.ok(!note.includes("user%40example.org"));
    assert.ok(!note.includes("secret98765"));
  });
  it("redacts double-encoded secrets (decode loop)", () => {
    const note = anonText("Encoded user%2540example.org and token%253Dsecret98765");
    assert.ok(!note.includes("example.org"));
    assert.ok(!note.includes("secret98765"));
  });
  it("redacts labeled names", () => {
    const note = anonText("member name: Jane Doe confirmed receipt");
    assert.ok(!note.includes("Jane Doe"));
  });
  it("hmacSha256Hex matches the known test vector", () => {
    assert.equal(
      hmacSha256Hex("key", "The quick brown fox jumps over the lazy dog"),
      "f7bc83f430538424b13298e6aa6fb143ef4d59a14946175997479dbc2d1a3cd8",
    );
  });
  it("HMAC pseudonymizes personal identifiers when a session secret is supplied", () => {
    const note = anonText("member MEM-88231 email a@b.com", "session-secret-16b");
    assert.ok(!note.includes("MEM-88231"));
    assert.ok(!note.includes("a@b.com"));
    assert.match(note, /MEMBER_HMAC_[0-9A-F]{8}/);
    assert.match(note, /EMAIL_HMAC_[0-9A-F]{8}/);
  });
  it("hashes content, distinguishes empty from omitted, never stores raw", () => {
    const secret = "SENSITIVE_RAW_PAYLOAD_BODY_DO_NOT_STORE";
    const ev = makeArchiveEntry({ source: "Local seed / dashboard", action: "upload", url: "https://example.gov/u.json", content: secret, ts: "2026-12-16T00:00:00.000Z" });
    assert.equal(ev.content_provided, true);
    assert.equal(ev.size, secret.length);
    assert.ok(!JSON.stringify(ev).includes(secret));
    const emptyProvided = makeArchiveEntry({ source: "PID (pa.gov)", action: "ping", url: "https://x.gov/", content: "", ts: "2026-12-16T00:00:00.000Z" });
    assert.equal(emptyProvided.content_provided, true);
    assert.equal(emptyProvided.size, 0);
    assert.equal(emptyProvided.sha256, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    const omitted = makeArchiveEntry({ source: "PID (pa.gov)", action: "ping", url: "https://x.gov/", ts: "2026-12-16T00:00:01.000Z" });
    assert.equal(omitted.content_provided, false);
    assert.equal(omitted.size, null);
    assert.notEqual(omitted.sha256, emptyProvided.sha256);
  });
});

describe("3. 200-entry cap eviction & chain integrity", () => {
  it("evicts oldest (FIFO) past 200 and keeps the chain verifiable", () => {
    let list = [];
    for (let i = 1; i <= 205; i += 1) {
      list = appendArchive(list, { source: "PID (pa.gov)", action: "ping", url: `https://example.gov/item-${i}`, note: `Event #${i}`, ts: `2026-12-16T00:00:${String(i % 60).padStart(2, "0")}.000Z` });
    }
    assert.equal(list.length, 200);
    assert.equal(list[0].url, "https://example.gov/item-205");
    assert.equal(list[list.length - 1].url, "https://example.gov/item-6");
    assert.ok(!list.some(e => e.url.endsWith("item-1")));
    const v = verifyArchiveChain(list);
    assert.equal(v.ok, true, JSON.stringify(v.issues));
  });
  it("detects chain tampering", () => {
    let list = [];
    for (let i = 1; i <= 3; i += 1) list = appendArchive(list, { source: "Pennie", action: "fetch", url: `https://pennie.com/${i}`, ts: `2026-12-16T00:00:0${i}.000Z` });
    const tampered = list.map((e, idx) => (idx === 1 ? { ...e, note: "edited" } : e));
    assert.equal(verifyArchiveChain(tampered).ok, false);
  });
  it("recovers from non-array storage values without throwing", () => {
    for (const bad of [{}, "bad", 123, null, undefined]) {
      const list = appendArchive(bad, { source: "Pennie", action: "ping", url: "https://pennie.com/x" });
      assert.equal(list.length, 1);
      assert.deepEqual(filterArchives(list, "nope-nope"), []);
    }
    assert.deepEqual(filterArchives(null, "x"), []);
    assert.equal(verifyArchiveChain({}).ok, true);
    assert.equal(verifyArchiveChain(null).count, 0);
  });
  it("migrates pre-chain entries into a verifiable chain", () => {
    const old = [
      { id: "arc-old2", ts: "2026-12-16T01:00:00.000Z", source: "PID (pa.gov)", action: "fetch", url: "https://www.pa.gov/b.pdf", note: "second", sha256: "a".repeat(64), size: 42, has_content_hash: true },
      { id: "arc-old1", ts: "2026-12-16T00:00:00.000Z", source: "CMS SBE PUF", action: "ping", url: "https://www.cms.gov/a.zip", note: "first", sha256: "b".repeat(64), size: null, has_content_hash: false },
    ];
    const migrated = migrateArchives(old);
    const v = verifyArchiveChain(migrated);
    assert.equal(v.ok, true, JSON.stringify(v.issues));
    assert.equal(migrated[0].actor, "local-user");
    assert.equal(migrated[0].content_provided, true);
    assert.equal(migrated[0].content_sha256, "a".repeat(64));
    assert.equal(migrated[1].content_provided, false);
    assert.equal(migrated[1].content_sha256, null);
  });
  it("searches by uppercase hash prefix after eviction", () => {
    let list = [];
    for (let i = 1; i <= 202; i += 1) list = appendArchive(list, { source: "PID (pa.gov)", action: "fetch", url: `https://example.gov/r/${i}` });
    const kept = list[list.length - 1];
    assert.equal(filterArchives(list, kept.sha256.slice(0, 12).toUpperCase()).length, 1);
    assert.equal(filterArchives(list, kept.entry_hash.slice(0, 12).toUpperCase()).length, 1);
  });
});

describe("4. Export hygiene", () => {
  it("exported JSON contains no raw secrets or content bodies", () => {
    let list = appendArchive([], {
      source: "Pennie", action: "download",
      url: "https://pennie.com/export?token=supersecret12345",
      note: "Claim CLM-554433 for ops@example.gov SSN 123-45-6789",
      content: "RAW_EXPORT_TEST_BODY",
    });
    const exported = JSON.stringify({ archives: list });
    assert.ok(!exported.includes("supersecret12345"));
    assert.ok(!exported.includes("CLM-554433"));
    assert.ok(!exported.includes("ops@example.gov"));
    assert.ok(!exported.includes("123-45-6789"));
    assert.ok(!exported.includes("RAW_EXPORT_TEST_BODY"));
  });
});
