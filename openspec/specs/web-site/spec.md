# web-site Specification

## Purpose

Defines the project's public website: its routes and content, the sealed
sample-report rendering contract, the illustrative labeling rule, the
site/CLI boundary, and the static-export deployment model.

## Requirements

### Requirement: Static artifact with no server runtime

The site SHALL be produced as a static export — a directory of HTML and
assets with no server process behind it — and every route SHALL be a
committed document or a build-time rendering of committed inputs. No route
SHALL read request data or perform I/O at request time, and the site SHALL
never execute a scan.

#### Scenario: Exported artifact contains no server code

- **WHEN** the site build completes
- **THEN** the output is a directory of HTML and static assets that can be
  served by any static host without a Node process

#### Scenario: No scan surface exists

- **WHEN** a visitor loads any site route
- **THEN** no control accepts a repository path or URL to scan, and no
  request triggers any analysis

### Requirement: Deployment through CI

The site SHALL be deployed to a static host by a CI workflow that builds the
export on every pull request and deploys only from the project's main
branch. The deployment artifact SHALL include the files a static host needs
to serve build output correctly.

#### Scenario: Pull request builds without deploying

- **WHEN** a pull request is opened against the site
- **THEN** the workflow builds and validates the export and deploys nothing

#### Scenario: Main branch deploys

- **WHEN** the main branch is updated
- **THEN** the workflow builds the export and deploys it to the static host

### Requirement: Marketing route

The site SHALL provide a root marketing route whose primary call to action
is the local install-and-scan command, with the coverage statement and the
privacy/no-network guarantee visible above the fold, and whose report teaser
is a committed sample labelled illustrative. The route SHALL show the
current release's coverage summary and link to the Rules and Standards
routes. The only call to action that initiates a scan SHALL be the local
command; an external assessment link in the shared header is not a scan
surface and is permitted.

#### Scenario: Visitor lands on the home route

- **WHEN** a visitor loads the root route
- **THEN** the install command, the coverage statement, and the privacy
  guarantee are visible without scrolling, and the only scan-related call to
  action is the local command

#### Scenario: Home links to reference material

- **WHEN** a visitor loads the root route
- **THEN** the page shows the release coverage summary and offers links to
  the Rules and Standards routes alongside the sample teaser and method link

### Requirement: Sample gallery

The site SHALL provide a gallery route listing every committed sealed sample
envelope. Every committed sample SHALL be a sealed scan of a real public
repository at the recorded commit; synthetic fixture corpora SHALL NOT be
committed as samples. Each row SHALL carry the illustrative label before any
score or verdict, and SHALL show the sealed verdict or withheld-verdict
reason with coverage, including red/yellow tallies and detected languages.
Each sample SHALL carry committed provenance metadata and the row SHALL show
its repository and commit provenance. The set of samples SHALL grow by adding
a committed envelope and provenance sidecar; no sample list SHALL be
hand-maintained separately from the committed files.

#### Scenario: Gallery lists committed samples

- **WHEN** a visitor loads the gallery route
- **THEN** every committed sealed envelope appears as a row labelled
  illustrative, ordered by sealed scan time descending

#### Scenario: Adding a sample requires only the envelope file

- **WHEN** a new sealed envelope file and its required provenance sidecar
  are committed under the site's sample directory
- **THEN** the next build includes it in the gallery without any manifest
  being edited by hand

#### Scenario: Sample provenance is shown when committed

- **WHEN** a committed sample is rendered in the gallery
- **THEN** its row displays the repository and commit provenance from its
  sidecar alongside the sealed illustrative values

#### Scenario: Only real-repository samples are committed

- **WHEN** the committed sample set is inspected
- **THEN** every envelope is a real scan of the public repository named in
  its sidecar at the recorded commit, and no synthetic fixture corpus is
  committed as a sample

### Requirement: Sample detail route

The site SHALL provide one pre-rendered detail route per committed sample,
rendering the full sealed result: verdict with profile and reason, the
exposure, strength and agility grades, cryptographic inventory, findings,
libraries, suppressed matches, hybrid credits, agility details, coverage
including skipped and unread counts, standards provenance, optional
estimated score, and provenance. Findings and inventory entries SHALL link
to matching reference entries where the reference routes define them. An
unknown slug SHALL render the site's not-found document.

#### Scenario: Sealed sample renders its full report

- **WHEN** a visitor opens a committed sample's detail route
- **THEN** the page shows the sealed verdict, grades, inventory, findings,
  libraries, suppressed matches, hybrid credits, agility, coverage,
  standards provenance, and provenance exactly as the sealed envelope states
  them

#### Scenario: Unknown slug

- **WHEN** a visitor requests a sample slug that has no committed envelope
- **THEN** the not-found document is served

#### Scenario: Findings link to reference material

- **WHEN** a sample detail page renders a finding whose rule or algorithm
  status appears in the rules or standards routes
- **THEN** the finding links to that rule or standards entry

### Requirement: Sealed results are never re-derived

The site SHALL render the sealed values carried by a committed envelope —
verdict, grades, counts, and percentages — and MUST NOT recompute any
headline from source data. Sample envelopes SHALL be produced by real runs
of the shipped scanner and committed to the repository.

#### Scenario: Headline comes from the seal

- **WHEN** the site renders a sample's verdict or grade
- **THEN** the displayed value is the sealed value from the committed
  envelope, not a value computed at build or request time

#### Scenario: Envelope provenance is stated

- **WHEN** a sample detail page renders
- **THEN** it states the scanner version, the target, and the scan time
  carried by the envelope

### Requirement: Illustrative labeling on every sample view

Every view that presents a sample — gallery row, detail page, and any
teaser — SHALL state that the sample is illustrative and is not a verdict on
the scanned project or a customer scan. A view that presents one sample SHALL
carry the statement with that sample. A view that presents more than one
sample SHALL state the statement once for the view, in a dedicated notice
outside page chrome, and SHALL mark each presented sample as illustrative
before its score or verdict. The statement SHALL NOT be repeated in page
chrome or metadata such as headings, eyebrows, intro copy, or page titles.

#### Scenario: Label precedes the score

- **WHEN** any sample score or verdict is displayed
- **THEN** the illustrative label is visible on the same view, before the
  score

#### Scenario: The illustrative qualifier is not repeated in page chrome

- **WHEN** a visitor loads the gallery, a sample detail page, or the home
  teaser
- **THEN** the required illustrative statement appears on the sample view,
  while headings, eyebrows, intro copy, and page titles use neutral sample
  wording without repeating the illustrative qualifier

#### Scenario: A multi-sample view states the statement once

- **WHEN** a visitor loads a view that presents more than one sample
- **THEN** the illustrative statement appears exactly once for that view in a
  dedicated notice outside its headings, eyebrows, intro copy, and title, and
  every presented sample carries an illustrative marker before its score or
  verdict

#### Scenario: A single-sample view carries the statement with its sample

- **WHEN** a visitor loads a view that presents exactly one sample
- **THEN** the illustrative statement appears once with that sample and
  before its score or verdict

### Requirement: Method route

The site SHALL provide a method route explaining the grading model: the
profiles and their verdict dependencies, the standards the profiles cite,
the exposure, strength and agility grade tables, verdict derivation order
and withholding rules, scoring conventions including weights, the
exposure-zero cap and high-readiness threshold, worked examples, the
measured-versus-estimated distinction, and the not-examined surfaces. It
SHALL state the verification state of every pinned edition the profiles
cite, as committed in the standards data, and link to the Rules and
Standards routes.

#### Scenario: Visitor reads the method

- **WHEN** a visitor loads the method route
- **THEN** the page states both profiles, the standards each cites, the
  three grade tables, verdict derivation, scoring conventions, the
  measured-versus-estimated distinction, the unexamined surfaces, and the
  verification state of each pinned edition

### Requirement: Not-found document

The site SHALL serve its own not-found document for unknown paths, linking
back to the root route.

#### Scenario: Unknown path

- **WHEN** a visitor requests a path that no route serves
- **THEN** the not-found document is served with a link to the root route

### Requirement: Site/CLI boundary

The site's served dependency graph MUST NOT include CLI source code, and
MUST NOT import filesystem or child-process APIs outside build-time
tooling. A build-time check SHALL enforce this boundary and fail the build
when it is violated.

#### Scenario: Boundary check passes

- **WHEN** the site is built
- **THEN** the boundary check verifies the served graph reaches no CLI
  source and no filesystem or process APIs, and passes

#### Scenario: Boundary violation fails the build

- **WHEN** a change makes the served graph import CLI code or a
  filesystem/process API
- **THEN** the build fails on the boundary check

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

### Requirement: Rules route

The site SHALL provide a rules route cataloguing the scanner's detection and
inventory rules from the committed rule data: each rule's surface, kind,
severity or classification, description, and standards citation. Raw
detection patterns SHALL NOT be published. The route SHALL also present the
language support and coverage matrix from the committed language-gate data.

#### Scenario: Visitor browses the detector rules

- **WHEN** a visitor loads the rules route
- **THEN** every committed detection and inventory rule is listed with its
  surface, kind, description, and citation, and no raw pattern source is
  published

#### Scenario: Language coverage is shown

- **WHEN** a visitor loads the rules route
- **THEN** the page states which source languages have enabled rules and
  which languages are detected but uncovered

### Requirement: Standards route

The site SHALL provide a standards route listing the pinned standards
editions with edition date, URL, and verification state; the algorithm
status tables per profile with per-row citations; the Red and Yellow
strength rules; and the PQC snapshot version, date, and staleness state.
Unverified pins SHALL be labelled as unverified.

#### Scenario: Visitor reads cited standards

- **WHEN** a visitor loads the standards route
- **THEN** every pinned edition appears with its edition date, URL, and
  verification state, and every algorithm status row shows its citation

#### Scenario: Unverified pin is disclosed

- **WHEN** a pinned edition is marked unverified in the standards data
- **THEN** the page labels that pin unverified rather than presenting it as
  verified

### Requirement: Outputs route

The site SHALL provide an outputs route documenting the scan outputs: JSON,
Markdown and HTML reports, the CycloneDX 1.6 CBOM, the badge, and a local CI
workflow snippet. The route SHALL NOT accept a target and SHALL NOT execute
a scan.

#### Scenario: Visitor reads output documentation

- **WHEN** a visitor loads the outputs route
- **THEN** all supported output formats, the CBOM, the badge, and a CI
  snippet are documented with no scan input on the page

### Requirement: Shared navigation and assessment link

The shared site header and footer SHALL link to the site's primary routes:
home, Samples, Method, Rules, Standards, and Outputs. The header SHALL
include an external **$0 Assessment** link to
`https://www.legacyleap.ai/legacy-codebase-assessment` on every route, and
a GitHub link once a canonical repository URL is configured.

#### Scenario: Navigation reaches every primary route

- **WHEN** a visitor views any site route
- **THEN** the shared header and footer expose links to Samples, Method,
  Rules, Standards, and Outputs

#### Scenario: Assessment link is present

- **WHEN** a visitor views any site route
- **THEN** the header shows the **$0 Assessment** link pointing to
  `https://www.legacyleap.ai/legacy-codebase-assessment` as an external link

### Requirement: Sample provenance metadata

Every committed sample SHALL have a metadata sidecar supplying repository,
commit, URL, and display label for its sealed envelope. The envelope SHALL
remain unmodified scanner output. The site SHALL NOT expose an absolute
local filesystem path for any sample.

#### Scenario: Provenance sidecar enriches a sample

- **WHEN** a committed sample has a metadata sidecar naming its repository,
  commit, URL, and display label
- **THEN** the gallery and detail views display that provenance and link to
  the repository and commit

#### Scenario: Absolute local path is not displayed

- **WHEN** a sample envelope's sealed target is an absolute local filesystem
  path
- **THEN** the site displays the sidecar's stable label rather than the
  absolute path

### Requirement: Grade indicators named by concept

The site SHALL label the three grade indicators as Quantum exposure, Primitive strength and Crypto agility on the home teaser, the method route and the sample detail views, and SHALL NOT display SEC-11, SEC-12 or SEC-13 labels anywhere.

#### Scenario: Home and sample tiles use concept labels

- **WHEN** a visitor views the home teaser or any sample view
- **THEN** the three grade tiles are labelled Quantum exposure, Primitive strength and Crypto agility

#### Scenario: Reference routes carry no rubric IDs

- **WHEN** a visitor loads the method or standards route
- **THEN** the rendered text names exposure, strength and agility by concept and contains no SEC-11, SEC-12 or SEC-13 identifier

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
