# Rules carry declarative checks evaluated over static JSX

A manifest rule can carry a check: a predicate from a closed set of kinds (`requires_prop_when`,
`forbids_prop`, `part_count`, `part_order`, `first_focusable`, `max_in_scope`, `labelled`) that the
evaluator runs over the consumer's JSX, without rendering it. This lets the validator enforce rules
read from manifests instead of hardcoding one per component, and report a file, a line and a fix
an agent can act on. A closed set keeps every check valid against the schema and turnable into a
clear message; a new kind is a minor schema change. The price is that composition spread across
files cannot be seen, so such a check reports "unverifiable" rather than an error, and rules no
machine can decide, such as "destructive only when data is destroyed", stay as guidance rules
without a check.

## Considered options

- Free-text rules: the validator could not read them.
- A generic language (JSON Logic, CSS-like selectors): more expressive, harder to validate and to
  explain in an error.
- Checks over the rendered DOM: they see everything but need to run the app and lose the source
  location.

## Consequences

- The evaluator is built in milestone 4, ahead of the validator, so that canonical examples and
  counterexamples prove each check before anything depends on the format.
