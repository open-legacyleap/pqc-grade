// SPDX-License-Identifier: Apache-2.0
// Task 5.5: explicit snapshot refresh command and stale-snapshot warning.
// Verifies the network notice prints before any request, refresh updates the
// snapshot only on success, scans never refresh, and staleness boundaries.

import { test } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { refreshSnapshot, bumpVersion, NETWORK_NOTICE } from "../src/lib/libraries/refresh.js";
import {
  loadSnapshot,
  resolvePqc,
  snapshotMeta,
  snapshotStale,
  SNAPSHOT_STALE_DAYS,
} from "../src/lib/libraries/snapshot.js";
import { buildLibraryScan } from "../src/lib/libraries/index.js";
import { rootPath } from "../src/lib/pkg-root.js";

const SNAPSHOT = rootPath("data", "pqc-snapshot.json");

function tempSnapshot(): { dir: string; snapshotPath: string; outputPath: string } {
  const dir = mkdtempSync(join(tmpdir(), "pqcgrade-refresh-"));
  const snapshotPath = join(dir, "pqc-snapshot.json");
  cpSync(SNAPSHOT, snapshotPath);
  return { dir, snapshotPath, outputPath: join(dir, "out.json") };
}

/** Mock fetch: registry-shaped responses by URL; records call order. */
function mockFetch(events: string[]) {
  return async (url: string): Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }> => {
    events.push(`fetch: ${url}`);
    if (url.startsWith("https://registry.npmjs.org/")) {
      return { ok: true, status: 200, json: async () => ({ "dist-tags": { latest: "9.9.9" } }) };
    }
    if (url.startsWith("https://pypi.org/pypi/")) {
      return { ok: true, status: 200, json: async () => ({ info: { version: "8.8.8" } }) };
    }
    if (url.startsWith("https://search.maven.org/")) {
      return { ok: true, status: 200, json: async () => ({ response: { docs: [{ latestVersion: "7.7.7" }] } }) };
    }
    if (url.startsWith("https://proxy.golang.org/")) {
      return { ok: true, status: 200, json: async () => ({ Version: "v6.6.6" }) };
    }
    return { ok: false, status: 404, json: async () => ({}) };
  };
}

test("refresh: the network notice prints before any request", async () => {
  const { dir, snapshotPath, outputPath } = tempSnapshot();
  try {
    const events: string[] = [];
    const log = (line: string): void => {
      events.push(`log: ${line}`);
    };
    await refreshSnapshot({
      snapshotPath,
      outputPath,
      fetchImpl: mockFetch(events),
      log,
      now: () => new Date("2026-12-16T00:00:00Z"),
    });
    const noticeIndex = events.findIndex((e) => e.includes("uses the network"));
    const firstFetch = events.findIndex((e) => e.startsWith("fetch:"));
    assert.ok(noticeIndex >= 0, "the notice must be logged");
    assert.ok(firstFetch >= 0, "at least one request must happen");
    assert.ok(noticeIndex < firstFetch, "the notice must precede every request");
    assert.equal(events[noticeIndex], `log: ${NETWORK_NOTICE}`);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("refresh: successful refresh records latest_seen/last_checked and bumps the version", async () => {
  const { dir, snapshotPath, outputPath } = tempSnapshot();
  try {
    const beforeContent = readFileSync(SNAPSHOT, "utf8");
    const before = JSON.parse(beforeContent) as { version: string };
    const result = await refreshSnapshot({
      snapshotPath,
      outputPath,
      fetchImpl: mockFetch([]),
      log: () => {},
      now: () => new Date("2026-12-16T00:00:00Z"),
    });
    assert.equal(result.ok, true);
    assert.ok(result.checked > 0);
    assert.equal(result.failed, 0);

    const after = JSON.parse(readFileSync(outputPath, "utf8")) as {
      version: string;
      data_date: string;
      entries: Array<{ package: string; latest_seen?: string; last_checked?: string }>;
    };
    assert.notEqual(after.version, before.version, "the version must bump");
    assert.equal(after.data_date, "2026-12-16");
    const tweetnacl = after.entries.find((e) => e.package === "tweetnacl");
    assert.equal(tweetnacl?.latest_seen, "9.9.9");
    assert.equal(tweetnacl?.last_checked, "2026-12-16");
    const circl = after.entries.find((e) => e.package === "github.com/cloudflare/circl");
    assert.equal(circl?.latest_seen, "6.6.6", "go proxy versions drop the v prefix");
    // Runtimes are skipped, not fetched.
    const node = after.entries.find((e) => e.package === "node");
    assert.equal(node?.latest_seen, undefined);
    // The original vendored snapshot is untouched.
    assert.equal(readFileSync(SNAPSHOT, "utf8"), beforeContent);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("refresh: with the network down the snapshot is left unchanged and the run fails", async () => {
  const { dir, snapshotPath, outputPath } = tempSnapshot();
  try {
    const result = await refreshSnapshot({
      snapshotPath,
      outputPath,
      fetchImpl: async () => {
        throw new Error("network blocked");
      },
      log: () => {},
      now: () => new Date("2026-12-16T00:00:00Z"),
    });
    assert.equal(result.ok, false);
    assert.equal(result.checked, 0);
    assert.ok(result.failed > 0);
    assert.match(result.error ?? "", /left unchanged/);
    assert.equal(existsSync(outputPath), false, "no output written when nothing could be checked");
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test("refresh: scans never refresh — snapshot reads work with the network blocked", async () => {
  // Block every network entry point the scan path could possibly use.
  const originalFetch = globalThis.fetch;
  const blocked = (): never => {
    throw new Error("network blocked during scan");
  };
  globalThis.fetch = blocked as unknown as typeof fetch;
  try {
    const doc = loadSnapshot();
    assert.ok(doc.entries.length > 0);
    assert.equal(resolvePqc("go", "github.com/cloudflare/circl", "1.5.0").pqc_path, "ready");
    assert.ok(snapshotMeta().version.length > 0);
    const scan = buildLibraryScan(new Map([["go.mod", "module x\n\ngo 1.24\n"]]));
    assert.equal(scan.libraries.some((l) => l.name === "go-stdlib"), true);
    // Staleness is computed offline from the data date.
    assert.equal(typeof snapshotStale(Date.parse("2026-12-15T00:00:00Z")), "boolean");
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("staleness: the snapshot warns after 180 days", () => {
  const dataDate = "2026-12-15";
  const base = Date.parse(`${dataDate}T00:00:00Z`);
  const day = 86_400_000;
  assert.equal(snapshotStale(base, dataDate), false, "same day is fresh");
  assert.equal(snapshotStale(base + (SNAPSHOT_STALE_DAYS - 1) * day, dataDate), false);
  assert.equal(snapshotStale(base + SNAPSHOT_STALE_DAYS * day, dataDate), false, "exactly 180 days is not yet stale");
  assert.equal(snapshotStale(base + (SNAPSHOT_STALE_DAYS + 1) * day, dataDate), true);
  // The real snapshot uses its own data date.
  assert.equal(snapshotStale(Date.parse("2026-12-15T12:00:00Z")), false);
});

test("refresh: bumpVersion increments the revision and resets on month rollover", () => {
  assert.equal(bumpVersion("pqcgrade-pqc-2026.12-1", new Date("2026-12-16T00:00:00Z")), "pqcgrade-pqc-2026.12-2");
  assert.equal(bumpVersion("pqcgrade-pqc-2026.12-3", new Date("2027-01-02T00:00:00Z")), "pqcgrade-pqc-2027.01-1");
  assert.equal(bumpVersion("legacy-format", new Date("2026-12-16T00:00:00Z")).startsWith("legacy-format"), true);
});