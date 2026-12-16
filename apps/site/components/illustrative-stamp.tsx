import type { SealedSample } from "@/lib/envelope";

import { Callout } from "@/components/ui/callout";

// The shared illustrative labels (change pqcgrade-web-site, design D7;
// expand-site-reference-and-samples, design D6; sample-gallery-illustrative-
// notice, design D1-D4). The rule is stated by multiplicity:
//
// - `IllustrativeNotice` states the invariant disclaimer once for a view
//   that presents more than one sample. It sits outside page chrome.
// - `IllustrativeMarker` classifies one sample in such a view, above its
//   heading and therefore before any score or verdict.
// - `IllustrativeStamp` carries the full statement with a view that presents
//   exactly one sample (detail page, home showcase panel).
//
// lib/illustrative.test.tsx holds the rule for every view.

/** A view presents more than one sample: state the statement once, here. */
export function IllustrativeNotice({ className }: { className?: string }) {
  return (
    <Callout
      title="Illustrative samples."
      className={className}
      data-testid="illustrative-notice"
    >
      Each row is a sealed real scan of a public repository at the recorded
      commit — not a verdict on the project and not a customer scan.
    </Callout>
  );
}

/** One row of a multi-sample view: a classification label, not a callout. */
export function IllustrativeMarker() {
  return (
    <p
      className="font-mono text-xs font-medium uppercase tracking-widest text-ink-500"
      data-testid="illustrative-marker"
    >
      Illustrative sample
    </p>
  );
}

// The full statement: every view that presents exactly one sample composes
// this component, so the label can never be dropped from one view without
// the test in lib/illustrative.test.tsx failing.
//
// The stamp states what the sample is (a real scan of a named target at a
// stated time) and what it is not (a verdict on the project, a customer
// scan). The target is shown via its stable display label, never an
// absolute local filesystem path.
export function IllustrativeStamp({
  envelope,
  label,
}: {
  envelope: Pick<SealedSample, "scanTime" | "tool"> &
    Partial<Pick<SealedSample, "target">>;
  label?: string;
}) {
  const target =
    label ??
    envelope.target?.replace(/[\\/]+$/, "").split(/[\\/]/).pop() ??
    "scanned target";
  return (
    <Callout
      title="Illustrative sample."
      className="illustrative-stamp"
      data-testid="illustrative-stamp"
    >
      Sealed from a real scan of {target} at {envelope.scanTime} by{" "}
      {envelope.tool.name} {envelope.tool.version}. It is not a verdict on the
      project and not a customer scan.
    </Callout>
  );
}
