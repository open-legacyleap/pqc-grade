# Spec Delta

## MODIFIED Requirements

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

### Requirement: Method route

The site SHALL provide a method route explaining the grading model: the
profiles and their verdict dependencies, the standards the profiles cite,
the exposure, strength and agility grade tables, verdict derivation order
and withholding rules, scoring conventions including weights, the
exposure-zero cap and high-readiness threshold, worked examples, the
measured-versus-estimated distinction, and the not-examined surfaces. It
SHALL disclose the unverified CNSA 2.0 advisory pin and link to the Rules
and Standards routes.

#### Scenario: Visitor reads the method

- **WHEN** a visitor loads the method route
- **THEN** the page states both profiles, the standards each cites, the
  three grade tables, verdict derivation, scoring conventions, the
  measured-versus-estimated distinction, the unexamined surfaces, and the
  unverified CNSA 2.0 advisory status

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

## ADDED Requirements

### Requirement: Grade indicators named by concept

The site SHALL label the three grade indicators as Quantum exposure, Primitive strength and Crypto agility on the home teaser, the method route and the sample detail views, and SHALL NOT display SEC-11, SEC-12 or SEC-13 labels anywhere.

#### Scenario: Home and sample tiles use concept labels

- **WHEN** a visitor views the home teaser or any sample view
- **THEN** the three grade tiles are labelled Quantum exposure, Primitive strength and Crypto agility

#### Scenario: Reference routes carry no rubric IDs

- **WHEN** a visitor loads the method or standards route
- **THEN** the rendered text names exposure, strength and agility by concept and contains no SEC-11, SEC-12 or SEC-13 identifier
