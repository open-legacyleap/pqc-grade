# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: Carbon visual language with reserved status color`
- TO: `### Requirement: Neutral visual language with reserved status color`

## MODIFIED Requirements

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
