// SPDX-License-Identifier: Apache-2.0
// @vitest-environment jsdom
// Holds the sample detail contract (change pqcgrade-web-site, task 3.4;
// expand-real-sample-gallery, design D4/D5): displayed values equal the
// sealed envelope values for every committed real sample (nothing
// re-derived), the page carries the illustrative stamp and provenance with
// neutral chrome, and unknown slugs serve the not-found document.

import { render } from "@testing-library/react";
import { describe, expect, test } from "vitest";

import { getSample, getSamples, targetDisplayLabel } from "@/lib/samples";

import SampleDetail, {
  dynamicParams,
  generateMetadata,
  generateStaticParams,
} from "./page";

async function renderSample(slug: string) {
  const element = await SampleDetail({
    params: Promise.resolve({ slug }),
  });
  return render(element);
}

describe("sample detail", () => {
  test("generateStaticParams covers exactly the committed slugs", () => {
    const params = generateStaticParams();
    const slugs = params.map((p) => p.slug).sort();
    const committed = getSamples().map((s) => s.slug).sort();
    expect(slugs).toEqual(committed);
  });

  test("dynamicParams is false: unknown slugs are not generated at request time", () => {
    expect(dynamicParams).toBe(false);
  });

  test("every committed sample renders its sealed verdict, grades, coverage, findings, and provenance", async () => {
    const samples = getSamples();
    expect(samples.length).toBeGreaterThan(0);
    for (const sample of samples) {
      const { container, unmount } = await renderSample(sample.slug);
      const env = sample.envelope;
      const text = container.textContent ?? "";

      const verdict = container.querySelector('[data-testid="sealed-verdict"]');
      expect(verdict?.textContent, sample.slug).toContain(env.verdict.verdict);
      expect(verdict?.textContent, sample.slug).toContain(env.profile);
      if (!env.verdict.ranked) {
        expect(verdict?.textContent, sample.slug).toContain("unranked");
      }

      const exposure = container.querySelector('[data-testid="sealed-exposure"]');
      const strength = container.querySelector('[data-testid="sealed-strength"]');
      const agility = container.querySelector('[data-testid="sealed-agility"]');
      const { exposure: exposureGrade, strength: strengthSummary, agility: agilityGrade } =
        env.grades;
      expect(exposure?.textContent, sample.slug).toContain(
        exposureGrade === null ? "not graded" : `${exposureGrade}/3`,
      );
      expect(strength?.textContent, sample.slug).toContain(`red ${strengthSummary.red}`);
      expect(strength?.textContent, sample.slug).toContain(
        `yellow ${strengthSummary.yellow}`,
      );
      expect(agility?.textContent, sample.slug).toContain(
        agilityGrade === null ? "not graded" : `${agilityGrade}/3`,
      );
      expect(text).toContain("Quantum exposure");
      expect(text).toContain("Primitive strength");
      expect(text).toContain("Crypto agility");
      expect(text).not.toMatch(/SEC-1[123]/);

      const coverage = container.querySelector('[data-testid="sealed-coverage"]');
      expect(coverage?.textContent, sample.slug).toContain(
        `${env.coverage.filesScanned}/${env.coverage.filesTotal} files scanned`,
      );
      for (const surface of env.coverage.notExamined) {
        expect(text, sample.slug).toContain(surface);
      }

      expect(text, sample.slug).toContain(`Cryptographic inventory (${env.inventory.length})`);
      if (env.inventory.length > 0) {
        expect(text, sample.slug).toContain(env.inventory[0].algorithm);
      }
      expect(text, sample.slug).toContain(`Findings (${env.findings.length})`);
      if (env.findings.length > 0) {
        const first = env.findings[0];
        const last = env.findings[env.findings.length - 1];
        expect(text, sample.slug).toContain(first.rule);
        expect(text, sample.slug).toContain(`${first.file}:${first.line}`);
        expect(text, sample.slug).toContain(last.rule);
        expect(text, sample.slug).toContain(`${last.file}:${last.line}`);
      }
      expect(text, sample.slug).toContain(`Libraries (${env.libraries.length})`);
      expect(text, sample.slug).toContain(`Suppressed matches (${env.suppressed.total})`);
      expect(text, sample.slug).toContain(`Hybrid credits (${env.hybridCredits.length})`);
      expect(text, sample.slug).toContain("Unread candidates");
      expect(text, sample.slug).toContain("CBOM present");

      const provenance = container.querySelector('[data-testid="sealed-provenance"]');
      expect(provenance?.textContent, sample.slug).toContain(env.tool.name);
      expect(provenance?.textContent, sample.slug).toContain(env.tool.version);
      expect(provenance?.textContent, sample.slug).toContain(env.scanTime);
      expect(provenance?.textContent, sample.slug).toContain(targetDisplayLabel(sample));
      expect(provenance?.textContent, sample.slug).toContain(env.profile);

      expect(sample.meta?.repository, sample.slug).toBeTruthy();
      expect(sample.meta?.commit, sample.slug).toBeTruthy();
      expect(sample.meta?.url, sample.slug).toBeTruthy();
      const repoProvenance = container.querySelector('[data-testid="sample-provenance"]');
      expect(repoProvenance?.textContent, sample.slug).toContain(sample.meta!.repository!);
      expect(repoProvenance?.textContent, sample.slug).toContain(sample.meta!.commit!);
      expect(
        repoProvenance?.querySelector(`a[href="${sample.meta!.url}"]`),
        sample.slug,
      ).toBeTruthy();

      // The absolute sealed target and local paths are never rendered.
      expect(text, sample.slug).not.toContain(env.target);
      expect(text, sample.slug).not.toContain("/tmp/pqcgrade-samples/");
      expect(text, sample.slug).not.toMatch(/\/Users\/[^\s"<]*/);
      expect(text, sample.slug).not.toMatch(/\/(?:Users|tmp|private\/var)\//);

      const stamp = container.querySelector('[data-testid="illustrative-stamp"]');
      expect(stamp, `detail page for "${sample.slug}" carries the stamp`).toBeTruthy();
      expect(verdict, `detail page for "${sample.slug}" carries the verdict`).toBeTruthy();
      expect(
        stamp!.compareDocumentPosition(verdict!) & Node.DOCUMENT_POSITION_FOLLOWING,
        `the illustrative label must precede the verdict on "${sample.slug}"`,
      ).toBeTruthy();
      expect(stamp?.textContent).toContain("Illustrative sample");
      expect(stamp?.textContent).toContain("not a verdict on the project");
      expect(stamp?.textContent).toContain("not a customer scan");
      for (const heading of Array.from(container.querySelectorAll("h1, h2, h3"))) {
        expect(heading.textContent ?? "", `${sample.slug} heading`).not.toMatch(
          /illustrative/i,
        );
      }
      expect(container.querySelector("h1")?.textContent).toBe(targetDisplayLabel(sample));

      const standards = container.querySelector('[data-testid="sealed-standards"]');
      expect(standards?.textContent, sample.slug).toContain(env.standards.version);
      expect(standards?.textContent, sample.slug).toContain(env.standards.snapshot.version);
      expect(standards?.textContent, sample.slug).toContain(env.standards.snapshot.date);
      expect(standards?.textContent, sample.slug).toContain("Sealed at scan time");

      unmount();
    }
  });

  test("renders sealed libraries for real samples that carry them", async () => {
    for (const slug of ["auth0-node-jsonwebtoken", "wultra-powerauth-crypto"]) {
      const sample = getSample(slug)!;
      expect(sample.envelope.libraries.length).toBeGreaterThan(0);
      const { container, unmount } = await renderSample(slug);
      const libraries = container.querySelector('[data-testid="sealed-libraries"]');
      expect(libraries, slug).toBeTruthy();
      for (const library of sample.envelope.libraries) {
        expect(libraries?.textContent, slug).toContain(
          `${library.ecosystem}/${library.name}`,
        );
        if (library.version) {
          expect(libraries?.textContent, slug).toContain(`@${library.version}`);
        }
        expect(libraries?.textContent, slug).toContain(library.pqcPath);
      }
      unmount();
    }
  });

  test("renders suppressed matches for a real sample that carries them", async () => {
    const sample = getSample("psf-requests")!;
    expect(sample.envelope.suppressed.total).toBeGreaterThan(0);
    expect(sample.envelope.suppressed.matches.length).toBeGreaterThan(0);
    const { container, unmount } = await renderSample("psf-requests");
    const suppressed = container.querySelector('[data-testid="sealed-suppressed"]');
    expect(suppressed?.textContent).toContain(String(sample.envelope.suppressed.total));
    for (const match of sample.envelope.suppressed.matches) {
      expect(suppressed?.textContent).toContain(match.rule);
      expect(suppressed?.textContent).toContain(`${match.file}:${match.line}`);
      expect(suppressed?.textContent).toContain(match.source);
      expect(suppressed?.textContent).toContain(match.reason);
    }
    unmount();
  });

  test("renders hybrid credits for real samples that carry them", async () => {
    for (const slug of ["rustls-rustls", "h5bp-server-configs-nginx"]) {
      const sample = getSample(slug)!;
      expect(sample.envelope.hybridCredits.length).toBeGreaterThan(0);
      const { container, unmount } = await renderSample(slug);
      const hybrid = container.querySelector('[data-testid="sealed-hybrid"]');
      expect(hybrid, slug).toBeTruthy();
      for (const credit of sample.envelope.hybridCredits) {
        expect(hybrid?.textContent, slug).toContain(credit.hybrid);
        expect(hybrid?.textContent, slug).toContain(credit.classicalComponent);
      }
      unmount();
    }
  });

  test("renders CBOM presence for the real sample that commits CBOMs", async () => {
    const sample = getSample("sbom-tool-sbom-tools")!;
    expect(sample.envelope.agility.cbomPresent).toBe(true);
    const { container, unmount } = await renderSample("sbom-tool-sbom-tools");
    const agility = container.querySelector('section[aria-labelledby="agility-heading"]');
    expect(agility?.textContent).toContain("CBOM present");
    expect(agility?.textContent).toContain("yes");
    unmount();
  });

  test("renders skipped-file coverage for real samples that skip files", async () => {
    for (const slug of ["rustls-rustls", "wultra-powerauth-crypto"]) {
      const sample = getSample(slug)!;
      expect(sample.envelope.coverage.skipped.length).toBeGreaterThan(0);
      const { container, unmount } = await renderSample(slug);
      const text = container.textContent ?? "";
      expect(text, slug).toContain("Skipped files");
      for (const skip of sample.envelope.coverage.skipped) {
        expect(text, slug).toContain(`${skip.reason} (${skip.count})`);
      }
      unmount();
    }
  });

  test("findings and citations link to reference entries only when anchors exist", async () => {
    const { container, unmount } = await renderSample("auth0-node-jsonwebtoken");
    const links = Array.from(container.querySelectorAll('a[href*="#rule-"]'));
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) {
      const href = link.getAttribute("href") ?? "";
      expect(href).toMatch(/\/rules\/?#rule-[a-z0-9-]+$/);
    }
    const standardsLinks = Array.from(
      container.querySelectorAll('a[href*="#edition-"]'),
    );
    expect(standardsLinks.length).toBeGreaterThan(0);
    for (const link of standardsLinks) {
      expect(link.getAttribute("href") ?? "").toMatch(/\/standards\/?#edition-/);
    }
    unmount();
  });

  test("metadata titles use neutral sample report wording for every committed sample", async () => {
    for (const sample of getSamples()) {
      const meta = await generateMetadata({
        params: Promise.resolve({ slug: sample.slug }),
      });
      expect(meta.title).toBe(
        `${targetDisplayLabel(sample)} · sample report · PQC Grade`,
      );
      expect(String(meta.title)).not.toMatch(/illustrative/i);
    }
  });

  test("the detail page carries the illustrative stamp before the verdict with neutral chrome", async () => {
    const { container, unmount } = await renderSample("psf-requests");
    const stamp = container.querySelector('[data-testid="illustrative-stamp"]');
    const verdict = container.querySelector('[data-testid="sealed-verdict"]');
    expect(stamp).toBeTruthy();
    expect(verdict).toBeTruthy();
    expect(
      stamp!.compareDocumentPosition(verdict!) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(stamp?.textContent).toContain("Illustrative sample");
    expect(container.querySelector("h1")?.textContent).toBe("psf/requests");
    const text = container.textContent ?? "";
    expect(text).toContain("Sample report");
    for (const heading of Array.from(container.querySelectorAll("h1, h2, h3"))) {
      expect(heading.textContent ?? "").not.toMatch(/illustrative/i);
    }
    unmount();
  });

  test("an unknown slug serves the not-found document", async () => {
    await expect(
      SampleDetail({ params: Promise.resolve({ slug: "does-not-exist" }) }),
    ).rejects.toThrow();
  });
});
