// SPDX-License-Identifier: Apache-2.0
// Holds the standards route contract (change
// expand-site-reference-and-samples): pinned editions with verification
// state, per-profile status tables with citations, strength rules, the PQC
// snapshot, and the unverified-pin disclosure.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { getStandardsData } from "@/lib/standards";

import Standards from "./page";
import { VerificationNotice } from "./verification-notice";

describe("standards route", () => {
  test("lists every pinned edition with edition date, URL, and verification state", () => {
    const data = getStandardsData();
    const { container } = render(<Standards />);
    const text = container.textContent ?? "";
    for (const edition of data.editions) {
      expect(text).toContain(edition.title);
      expect(text).toContain(edition.edition);
      expect(text).toContain(edition.verification);
      if (edition.url) {
        expect(container.querySelector(`a[href="${edition.url}"]`)).toBeTruthy();
      }
    }
  });

  test("discloses a planted unverified pin", () => {
    const { container } = render(
      <VerificationNotice
        editions={[
          { title: "Planted source", edition: "1999", verification: "unverified" },
          { title: "Verified source", edition: "1999", verification: "verified" },
        ]}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("unverified");
    expect(text).toContain("Planted source");
    expect(text).not.toContain("Verified source");
  });

  test("states that every pin is verified when none is unverified", () => {
    const { container } = render(
      <VerificationNotice
        editions={[
          { title: "One", edition: "1999", verification: "verified" },
          { title: "Two", edition: "1999", verification: "verified" },
        ]}
      />,
    );
    const text = container.textContent ?? "";
    expect(text).toContain("verified");
    expect(text).toContain("All 2 pinned editions are verified");
    expect(text).not.toContain("unverified");
  });

  test("renders both profile status tables with citations and anchors", () => {
    const data = getStandardsData();
    const { container } = render(<Standards />);
    const text = container.textContent ?? "";
    for (const profile of [data.profiles.nist, data.profiles.cnsa2]) {
      for (const row of profile.rows.slice(0, 4)) {
        expect(text).toContain(row.algorithm);
        expect(text).toContain(row.status);
        expect(text).toContain(row.citation.document);
      }
    }
    expect(container.querySelector("#status-nist-rsa")).toBeTruthy();
    expect(container.querySelector("#status-cnsa2-rsa")).toBeTruthy();
  });

  test("renders strength rules and snapshot provenance", () => {
    const data = getStandardsData();
    const { container } = render(<Standards />);
    const text = container.textContent ?? "";
    for (const rule of data.strengthRules) {
      expect(text).toContain(rule.id);
    }
    expect(text).toContain(data.snapshot.version);
    expect(text).toContain(data.snapshot.dataDate);
    expect(text).toContain("Staleness");
  });
});
