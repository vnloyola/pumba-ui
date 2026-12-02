# Pumba

Pumba is a design system that agents can build correct UI with, and whose UI agents can then
operate safely. This glossary fixes the words used for that; the public API contract is in
[`docs/api-conventions.md`](docs/api-conventions.md).

## Tokens

**Primitive token**:
A raw value of the palette or a scale, which only semantic tokens may reference.
_Avoid_: base token, core token

**Semantic token**:
A token named after its role (background, text, border, spacing role) and the only kind a
component or a consumer uses.
_Avoid_: alias token, design token (when the role matters)

**Token meaning**:
The sentence that says what a semantic token is for, inherited from its group when the token is a
step of a scale.
_Avoid_: token docs, token comment

## Components

**Part**:
A named piece of a compound component that the consumer places, such as `Dialog.Title`.
_Avoid_: subcomponent, slot, child

**Region**:
The nearest container that groups related actions (a card footer, a dialog, a form), within which
only one action is primary.
_Avoid_: zone, area, section

## Manifest

**Component manifest**:
The machine- and human-readable description of one component: what it is for, what its props mean,
its rules and its canonical examples.
_Avoid_: spec, metadata, component docs

**Intent**:
The one-sentence purpose of a component, which an agent matches against what it wants to build.
_Avoid_: description, purpose

**Rule**:
A statement about correct use of a component, identified by a stable id and a level (error or
warning).
_Avoid_: guideline, lint rule, constraint

**Check**:
The declarative predicate attached to a rule that lets a machine decide whether code follows it.
_Avoid_: assertion, test, condition

**Guidance rule**:
A rule without a check, which agents and people read but no machine enforces.
_Avoid_: soft rule, recommendation

**Unverifiable**:
The outcome of a check that cannot be decided from a single file, which is reported as such and
never as an error.
_Avoid_: unknown, skipped, pass

**A11y guarantee**:
Accessibility behavior the component provides by itself, such as its role, keyboard model or focus
handling.
_Avoid_: a11y requirement

**Consumer obligation**:
Accessibility the consumer must provide, such as a label, expressed as a rule.
_Avoid_: a11y requirement, a11y guarantee

**Canonical example**:
A small, self-contained usage of a component that follows all its rules and is the code an agent
should copy.
_Avoid_: demo, story, snippet

**Counterexample**:
A usage written to break exactly one rule, which proves that the rule's check detects it.
_Avoid_: negative example, bad example, fixture

## Tooling for agents

**Evaluator**:
The engine that runs the checks of the manifests against code.
_Avoid_: rule engine, checker

**Opaque**:
Said of what the evaluator cannot see into from one file: a consumer's own component, or an
expression that renders JSX.
_Avoid_: dynamic, unknown

**Validator**:
The tool a consumer runs on their own code, built on the evaluator, that reports rule violations in
a form an agent can fix.
_Avoid_: linter, evaluator

**Agent-ready release**:
The first published version that ships manifests, the validator and the MCP server together.
_Avoid_: v1, production release
