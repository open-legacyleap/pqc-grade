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
is a committed sample labelled illustrative.

#### Scenario: Visitor lands on the home route

- **WHEN** a visitor loads the root route
- **THEN** the install command, the coverage statement, and the privacy
  guarantee are visible without scrolling, and the only scan-related call to
  action is the local command

### Requirement: Sample gallery

The site SHALL provide a gallery route listing every committed sealed sample
envelope. Each row SHALL carry the illustrative label before any score or
verdict, and SHALL show the sealed verdict or withheld-verdict reason with
coverage. The set of samples SHALL grow by adding a committed envelope file;
no sample list SHALL be hand-maintained separately from the committed files.

#### Scenario: Gallery lists committed samples

- **WHEN** a visitor loads the gallery route
- **THEN** every committed sealed envelope appears as a row labelled
  illustrative, ordered by sealed scan time descending

#### Scenario: Adding a sample requires only the envelope file

- **WHEN** a new sealed envelope file is committed under the site's sample
  directory
- **THEN** the next build includes it in the gallery without any manifest
  being edited by hand

### Requirement: Sample detail route

The site SHALL provide one pre-rendered detail route per committed sample,
rendering the sealed result: verdict with profile and reason, SEC-11/SEC-12/
SEC-13 grades, cryptographic inventory, findings, agility details, coverage
and not-examined surfaces, and provenance. An unknown slug SHALL render the
site's not-found document.

#### Scenario: Sealed sample renders its full report

- **WHEN** a visitor opens a committed sample's detail route
- **THEN** the page shows the sealed verdict, grades, inventory, findings,
  agility, coverage, and provenance exactly as the sealed envelope states
  them

#### Scenario: Unknown slug

- **WHEN** a visitor requests a sample slug that has no committed envelope
- **THEN** the not-found document is served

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
the scanned project or a customer scan.

#### Scenario: Label precedes the score

- **WHEN** any sample score or verdict is displayed
- **THEN** the illustrative label is visible on the same view, before the
  score

### Requirement: Method route

The site SHALL provide a method route explaining the grading model: the
profiles and their verdict dependencies, the standards the profiles cite,
the SEC-11/SEC-12/SEC-13 indicators, and what is measured versus estimated.

#### Scenario: Visitor reads the method

- **WHEN** a visitor loads the method route
- **THEN** the page states both profiles, the standards each cites, the
  three indicators, and the measured-versus-estimated distinction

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

The site SHALL use a neutral visual language owned by PQC Grade and SHALL NOT
present itself as an IBM-branded product. Color SHALL be reserved for status
semantics — verdicts and Red/Yellow severities — with all other content
rendered neutrally. Status indications SHALL carry a text label, not rely on
color alone, and SHALL meet readable contrast between text and background.

#### Scenario: Status color carries meaning

- **WHEN** a visitor views a verdict or finding severity
- **THEN** its color communicates the status and no other content on the
  page uses status color

#### Scenario: Status is legible without relying on color alone

- **WHEN** a visitor views a verdict or finding severity
- **THEN** the status is shown as a labelled element, not color-only text,
  and its text meets readable contrast against its background

#### Scenario: Theme is not IBM-branded

- **WHEN** the site renders
- **THEN** its accent, typography, and identity reflect PQC Grade, not IBM
