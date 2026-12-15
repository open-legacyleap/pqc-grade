# Spec Delta

## MODIFIED Requirements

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

### Requirement: Illustrative labeling on every sample view

Every view that presents a sample — gallery row, detail page, and any
teaser — SHALL state that the sample is illustrative and is not a verdict on
the scanned project or a customer scan. The illustrative statement SHALL be
carried once per presented sample within that view and SHALL NOT be repeated
in page chrome or metadata such as headings, eyebrows, intro copy, or page
titles.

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
