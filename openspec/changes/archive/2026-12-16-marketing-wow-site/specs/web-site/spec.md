# Spec Delta

## MODIFIED Requirements

### Requirement: Neutral visual language with reserved status color

The site SHALL use a visual language owned by PQC Grade built from its neutral
ink scale and PQC violet accent, and SHALL NOT present itself as an
IBM-branded product. Ink and violet MAY carry brand identity boldly, including
dark surfaces, decorative motifs, and motion on the root route, while colors
reserved for status semantics — verdicts and Red/Yellow severities — SHALL
appear only on status elements. Status indications SHALL carry a text label,
not rely on color alone, and SHALL meet readable contrast between text and
background on every surface.

#### Scenario: Status color carries meaning

- **WHEN** a visitor views a verdict or finding severity
- **THEN** its color communicates the status and no non-status content on the
  page uses a status color

#### Scenario: Status is legible without relying on color alone

- **WHEN** a visitor views a verdict or finding severity
- **THEN** the status is shown as a labelled element, not color-only text, and
  its text meets readable contrast against its background

#### Scenario: Theme is not IBM-branded

- **WHEN** the site renders
- **THEN** its accent, typography, and identity reflect PQC Grade, not IBM

#### Scenario: Brand surface stays within the owned palette

- **WHEN** a visitor views the root route's dark hero band or any decorative
  motif or motion
- **THEN** it is rendered from the neutral ink and PQC violet palette, status
  hues appear only on status elements, and all text meets readable contrast

## ADDED Requirements

### Requirement: Interactive sealed sample showcase

The root route SHALL present an interactive showcase over committed sealed
sample reports that lets visitors switch between samples, filter findings by
sealed status, and inspect a finding's file, line, rule, basis, and citation.
It SHALL render sealed values verbatim, SHALL NOT accept a target path or URL,
and SHALL NOT recompute, simulate, or derive any verdict, grade, or count.

#### Scenario: Visitor explores a sealed sample

- **WHEN** a visitor selects a sample in the showcase and filters or expands a
  finding
- **THEN** the displayed verdict, grades, inventory, and finding details match
  the committed envelope verbatim and include the stated basis and citation

#### Scenario: Showcase is not a scan surface and never recomputes

- **WHEN** a visitor interacts with any control in the showcase
- **THEN** no control accepts a repository path or URL, no analysis runs, and
  no verdict, grade, or count is recalculated from other data

#### Scenario: Showcase labels each presented sample once

- **WHEN** a sample is presented in the showcase
- **THEN** the shared illustrative statement appears once for that presented
  sample in the view, headings and chrome remain neutral, and the view links to
  the full sample report

### Requirement: Root route transition timeline and assessment path

The root route SHALL show a transition timeline from the pinned standards data
(deprecated after 2030, disallowed after 2035) with standards attribution and
the $0 assessment path. The local install command SHALL remain the only
scan-initiated call to action.

#### Scenario: Leader sees transition urgency and assessment path

- **WHEN** a visitor loads the root route
- **THEN** the page shows the 2030/2035 transition timeline with its standards
  attribution and a link to the $0 assessment

#### Scenario: Only the local command initiates a scan

- **WHEN** a visitor views any call to action on the root route
- **THEN** the local install command is the only action that initiates a scan

### Requirement: Root route credibility section

The root route SHALL show a credibility section covering deterministic output,
per-rule citations, measured-versus-estimated results, zero runtime
dependencies, Apache-2.0 licence, and not-examined surfaces, and SHALL link to
the Method, Rules, Standards, and Outputs routes.

#### Scenario: Researcher sees credibility evidence

- **WHEN** a visitor loads the root route
- **THEN** the credibility section states the listed evidence and links to the
  Method, Rules, Standards, and Outputs routes

### Requirement: Root route outputs showcase

The root route SHALL show an outputs showcase presenting the report, CBOM, and
badge from committed artifacts without implying a live scan.

#### Scenario: Outputs are shown from real artifacts

- **WHEN** a visitor views the outputs showcase
- **THEN** it presents the report, CBOM, and badge outputs using committed
  artifact content and does not imply a live scan

### Requirement: Site discovery metadata and assets

The site SHALL provide build-time OpenGraph and Twitter metadata with preview
images, a favicon or app icon, a sitemap listing static and sample routes, and
a robots file. Generated URLs and asset references SHALL respect the site's
configured deployment base path.

#### Scenario: Shared link carries preview metadata

- **WHEN** a visitor shares a site route and the page is fetched for a link
  preview
- **THEN** the document carries OpenGraph and Twitter metadata referencing a
  build-generated preview image under the deployment base path

#### Scenario: Discovery files are exported

- **WHEN** the site build completes
- **THEN** the exported artifact contains the icon, sitemap.xml, and robots.txt,
  and every URL in them is prefixed with the configured base path

### Requirement: Copyable install command

The site SHALL provide a copy control alongside the install-and-scan command
that copies the exact command to the clipboard and announces success
accessibly. The command SHALL remain visible and usable when JavaScript is
disabled.

#### Scenario: Visitor copies the command

- **WHEN** a visitor activates the copy control
- **THEN** the exact command text is copied and the success state is announced
  to assistive technology

#### Scenario: Command works without client script

- **WHEN** a visitor loads the page with JavaScript disabled
- **THEN** the command remains visible and selectable and no content depends
  on the copy control to be usable

### Requirement: Motion respects reduced-motion preference

Decorative animations and transitions SHALL respect the visitor's
`prefers-reduced-motion` setting and SHALL never hide or gate content or
status.

#### Scenario: Reduced motion disables animation

- **WHEN** a visitor has `prefers-reduced-motion: reduce` set and loads a route
- **THEN** decorative animations and transitions are disabled while all
  content, statuses, and controls remain fully visible and usable
