# e2e-target

A deliberately mixed fixture repository used by the end-to-end test
(`test/e2e.test.ts`). It contains classical cryptography across several
languages, one PQC usage, configuration files, infrastructure code, a
non-crypto document, and one file in a language with no rules (C++), so
the coverage section must report it as an uncovered language.

Nothing here is a real security problem; the fixture exists to exercise
the whole pipeline: walk → extractors → inventory → verdict → renderers.