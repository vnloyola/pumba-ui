import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";

const here = dirname(fileURLToPath(import.meta.url));
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const schema = readJson(join(here, "component-manifest.v1.json"));
const example = readJson(join(here, "component-manifest.v1.example.json"));
const validate = new Ajv2020({ allErrors: true }).compile(schema);

const withRules = (rules) => ({ ...example, rules });
const errorRule = (check) => ({ id: "some-rule", level: "error", description: "A rule.", check });

describe("component manifest schema v1", () => {
  it("accepts the complete example, which uses every field and kind of check", () => {
    expect(validate(example), JSON.stringify(validate.errors, null, 2)).toBe(true);
    const kinds = example.rules.flatMap((rule) => (rule.check ? [rule.check.kind] : []));
    expect(new Set(kinds)).toEqual(new Set(schema.$defs.check.properties.kind.enum));
  });

  it("rejects the manifest the generator creates until it is filled in", () => {
    const template = readFileSync(
      join(here, "..", "scripts", "templates", "component.manifest.json.tpl"),
      "utf8",
    );
    const generated = JSON.parse(template.replaceAll("__Name__", "Example"));
    expect(validate(generated)).toBe(false);
    expect(validate.errors.map((error) => error.instancePath)).toEqual(
      expect.arrayContaining(["/intent", "/use_when"]),
    );
  });

  it("requires a check on a rule with level error", () => {
    const { check: _check, ...withoutCheck } = errorRule({});
    expect(validate(withRules([withoutCheck]))).toBe(false);
    expect(validate(withRules([{ ...withoutCheck, level: "warning" }]))).toBe(true);
  });

  it("rejects an unknown kind of check", () => {
    expect(validate(withRules([errorRule({ kind: "max_per_page", target: "Button" })]))).toBe(
      false,
    );
  });

  it("rejects a check with the parameters of another kind", () => {
    const check = { kind: "forbids_prop", target: "Badge", require_any: ["aria-label"] };
    expect(validate(withRules([errorRule(check)]))).toBe(false);
  });

  it("requires min or max in part_count", () => {
    const check = { kind: "part_count", parent: "Card.Root", part: "Card.Header" };
    expect(validate(withRules([errorRule(check)]))).toBe(false);
    expect(validate(withRules([errorRule({ ...check, max: 1 })]))).toBe(true);
  });

  it("rejects prop types, which come from TypeScript", () => {
    const props = { size: { meaning: "How large it is.", type: "string" } };
    expect(validate({ ...example, props })).toBe(false);
  });

  it("rejects rule ids that are not kebab-case", () => {
    expect(validate(withRules([{ ...errorRule(example.rules[1].check), id: "OnePrimary" }]))).toBe(
      false,
    );
  });
});
