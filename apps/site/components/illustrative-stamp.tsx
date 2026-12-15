import type { SealedSample } from "@/lib/envelope";

// The shared illustrative stamp (change pqcgrade-web-site, design D7):
// every view that presents a sample — gallery row, detail page, home
// teaser — composes this component, so the label can never be dropped from
// one view without the test in lib/illustrative.test.tsx failing.
//
// The stamp states what the sample is (a real scan of a named target at a
// stated time) and what it is not (a verdict on the project, a customer
// scan). It renders sealed values verbatim.
export function IllustrativeStamp({ envelope }: { envelope: SealedSample }) {
  return (
    <p
      className="illustrative-stamp rounded-card border border-ink-200 border-l-4 border-l-ink-400 bg-ink-50 px-4 py-3 text-sm leading-relaxed break-words text-ink-700"
      data-testid="illustrative-stamp"
    >
      <strong className="font-semibold text-ink-900">Illustrative sample.</strong>{" "}
      Sealed from a real scan of {envelope.target} at {envelope.scanTime} by{" "}
      {envelope.tool.name} {envelope.tool.version}. It is not a verdict on the
      project and not a customer scan.
    </p>
  );
}
