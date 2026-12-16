# Spec Delta

## ADDED Requirements

### Requirement: Edition pins record the document checked

Each edition pin SHALL record a URL that addresses the specific document
relied on, a retrieval date, and a verification note stating what was read and
what remains unchecked. A site root or landing page SHALL NOT stand in for the
document itself.

#### Scenario: Pin addresses its document

- **WHEN** an edition pin is inspected
- **THEN** its recorded URL addresses that document rather than a site root,
  and its note states which part of the document was checked

#### Scenario: Verification route is stated

- **WHEN** a pin's edition was reached indirectly, for example through a text
  extraction of the primary file rather than a direct fetch
- **THEN** its note states that route and does not present the edition as
  confirmed by an uninterrupted primary retrieval

#### Scenario: Unchecked pin stays marked

- **WHEN** a pin has not been checked against its document
- **THEN** it is recorded as unverified and the release gate continues to fail
