# Spec Delta

## MODIFIED Requirements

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
