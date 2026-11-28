# Manifests ship with the validator and the MCP server

The roadmap puts the agent-ready front first (manifest, validator, MCP server) and moves the
remaining components, the website and the token editor to the end, because Pumba's value is now
being usable by agents. Component manifests are written and tested in the repository from
milestone 4 but are not published until milestone 6, when they ship together with the validator
and the MCP server as the agent-ready release. Publishing them earlier would freeze a format that
no consumer reads yet and turn every revision into a major change. `dev → main` keeps releasing
everything else in the meantime, and token meanings (`@pumba-ui/tokens/tokens.json`) ship in
milestone 4 because their format comes from DTCG and is not under review.

## Consequences

- `*.manifest.json` and `*.examples.tsx` count as unpublished in `scripts/check-release-type.mjs`.
- Until milestone 6, the MCP server reads manifests from the workspace copy of `@pumba-ui/ui`,
  excluded from `files`.
