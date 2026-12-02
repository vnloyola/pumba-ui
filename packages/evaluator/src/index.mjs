import { dirname, relative, resolve } from "node:path";
import { CHECKS } from "./checks.mjs";
import { buildTree } from "./tree.mjs";

export const fromPackage = (specifier) => specifier === "@pumba-ui/ui";

export const fromPackageOrSource = (sourceDir) => (specifier, filename) => {
  if (fromPackage(specifier)) return true;
  if (!specifier.startsWith(".")) return false;
  const target = relative(sourceDir, resolve(dirname(filename), specifier));
  return target !== "" && !target.startsWith("..");
};

const indexManifests = (manifests) => {
  const index = new Map();
  for (const manifest of manifests) {
    index.set(manifest.component, {
      props: manifest.props ?? {},
      focusable: manifest.focusable === true,
    });
    for (const [part, definition] of Object.entries(manifest.parts ?? {})) {
      index.set(`${manifest.component}.${part}`, {
        props: definition.props ?? {},
        focusable: definition.focusable === true,
      });
    }
  }
  return index;
};

export function evaluate({ source, filename, manifests, isPumbaModule = fromPackage }) {
  const tree = buildTree({ source, filename, isPumbaModule });
  const context = { ...tree, index: indexManifests(manifests) };
  const results = [];
  for (const manifest of manifests) {
    for (const rule of manifest.rules) {
      if (!rule.check) continue;
      const run = CHECKS[rule.check.kind];
      if (!run) {
        throw new Error(`Rule "${rule.id}" uses the unknown check kind "${rule.check.kind}".`);
      }
      for (const { status, node, message } of run(rule.check, context)) {
        results.push({
          ruleId: rule.id,
          status,
          component: node.name,
          line: node.line,
          column: node.column,
          message:
            status === "violation"
              ? `${rule.description} ${message}`
              : `Could not verify "${rule.id}" in this file: ${message}.`,
        });
      }
    }
  }
  return results.sort((a, b) => a.line - b.line || a.column - b.column);
}
