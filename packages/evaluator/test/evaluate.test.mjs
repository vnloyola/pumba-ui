import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import Ajv2020 from "ajv/dist/2020.js";
import { describe, expect, it } from "vitest";
import { evaluate, fromPackageOrSource } from "../src/index.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const schemas = join(here, "..", "..", "ui", "schemas");
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

const example = readJson(join(schemas, "component-manifest.v1.example.json"));
const button = readJson(join(here, "manifests", "button.manifest.json"));
const dialog = readJson(join(here, "manifests", "dialog.manifest.json"));
const manifests = [example, button, dialog];

const run = (source) => evaluate({ source, filename: "screen.tsx", manifests });
const summary = (source) => run(source).map(({ ruleId, status }) => `${ruleId}: ${status}`);

const IMPORTS = 'import { Button, Dialog, Example } from "@pumba-ui/ui";\n';

const screen = ({ title, content, actions, root = "" }) => `${IMPORTS}
export function Screen() {
  return (
    <Example.Root${root}>
      ${title ?? "<Example.Title>Delete project</Example.Title>"}
      ${
        content ??
        `<Example.Content>
        <label htmlFor="name">Name</label>
        <Example.Field id="name" />
      </Example.Content>`
      }
      ${
        actions ??
        `<Example.Actions>
        <Button variant="secondary">Cancel</Button>
        <Button>Save</Button>
      </Example.Actions>`
      }
    </Example.Root>
  );
}
`;

const counterexamples = {
  "example-icon-only-field-needs-label": screen({
    content: `<Example.Content>
        <label htmlFor="name">Name</label>
        <Example.Field id="name" iconOnly />
      </Example.Content>`,
  }),
  "example-root-not-clickable": screen({ root: " onClick={open}" }),
  "example-requires-title": screen({ title: "" }),
  "example-part-order": `${IMPORTS}
export function Screen() {
  return (
    <Example.Root>
      <Example.Title>Delete project</Example.Title>
      <Example.Actions>
        <Button>Save</Button>
      </Example.Actions>
      <Example.Content>
        <Example.Field aria-label="Name" />
      </Example.Content>
    </Example.Root>
  );
}
`,
  "example-destructive-not-first-focus": screen({
    actions: `<Example.Actions>
        <Button variant="destructive">Delete</Button>
        <Button variant="secondary">Cancel</Button>
      </Example.Actions>`,
  }),
  "example-one-primary-action": screen({
    actions: `<Example.Actions>
        <Button>Save</Button>
        <Button>Publish</Button>
      </Example.Actions>`,
  }),
  "example-field-labelled": screen({
    content: `<Example.Content>
        <Example.Field placeholder="Name" />
      </Example.Content>`,
  }),
};

describe("fixtures", () => {
  it("are valid manifests", () => {
    const validate = new Ajv2020({ allErrors: true }).compile(
      readJson(join(schemas, "component-manifest.v1.json")),
    );
    for (const manifest of [button, dialog]) {
      expect(validate(manifest), JSON.stringify(validate.errors)).toBe(true);
    }
  });
});

describe("canonical example and counterexamples", () => {
  it("passes every rule on the canonical example", () => {
    expect(run(screen({}))).toEqual([]);
  });

  it("has one counterexample per rule with a check", () => {
    const withCheck = example.rules.filter((rule) => rule.check).map((rule) => rule.id);
    expect(Object.keys(counterexamples).sort()).toEqual(withCheck.sort());
  });

  for (const [ruleId, source] of Object.entries(counterexamples)) {
    it(`breaks only ${ruleId}`, () => {
      expect(summary(source)).toEqual([`${ruleId}: violation`]);
    });
  }
});

describe("resolving components", () => {
  it("follows aliased imports", () => {
    const source = counterexamples["example-root-not-clickable"].replace(
      IMPORTS,
      'import { Button, Example as E } from "@pumba-ui/ui";\n',
    );
    expect(summary(source.replaceAll("Example.", "E."))).toEqual([
      "example-root-not-clickable: violation",
    ]);
  });

  it("follows namespace imports", () => {
    const source = counterexamples["example-one-primary-action"]
      .replace(IMPORTS, 'import * as P from "@pumba-ui/ui";\n')
      .replaceAll("<Example.", "<P.Example.")
      .replaceAll("</Example.", "</P.Example.")
      .replaceAll("<Button", "<P.Button")
      .replaceAll("</Button", "</P.Button");
    expect(summary(source)).toEqual(["example-one-primary-action: violation"]);
  });

  it("ignores components imported from other modules", () => {
    const source = counterexamples["example-root-not-clickable"].replace(
      IMPORTS,
      'import { Button, Example } from "./my-components";\n',
    );
    expect(run(source)).toEqual([]);
  });

  it("accepts relative imports inside the source folder", () => {
    const isPumbaModule = fromPackageOrSource("/repo/packages/ui/src");
    const filename = "/repo/packages/ui/src/button/button.examples.tsx";
    expect(isPumbaModule("./button.js", filename)).toBe(true);
    expect(isPumbaModule("../dialog/index.js", filename)).toBe(true);
    expect(isPumbaModule("@pumba-ui/ui", filename)).toBe(true);
    expect(isPumbaModule("../../../apps/x.js", filename)).toBe(false);
    expect(isPumbaModule("react", filename)).toBe(false);
  });
});

describe("unverifiable", () => {
  it("does not decide a dynamic prop", () => {
    const source = screen({
      actions: `<Example.Actions>
        <Button variant={kind}>Save</Button>
        <Button variant={kind}>Publish</Button>
      </Example.Actions>`,
    });
    expect(summary(source)).toEqual([
      "example-one-primary-action: unverifiable",
      "example-destructive-not-first-focus: unverifiable",
    ]);
  });

  it("does not count parts inside a consumer's own component", () => {
    expect(summary(screen({ title: "<Header />" }))).toEqual([
      "example-requires-title: unverifiable",
      "example-part-order: unverifiable",
    ]);
  });

  it("still reports what the visible parts already break", () => {
    const title = "<Example.Title>One</Example.Title><Example.Title>Two</Example.Title><Header />";
    expect(summary(screen({ title }))).toEqual([
      "example-requires-title: violation",
      "example-part-order: unverifiable",
    ]);
  });

  it("does not count elements rendered by an expression", () => {
    const source = screen({
      actions: `<Example.Actions>
        {items.map((item) => <Button key={item}>{item}</Button>)}
      </Example.Actions>`,
    });
    expect(summary(source)).toEqual([
      "example-destructive-not-first-focus: unverifiable",
      "example-one-primary-action: unverifiable",
    ]);
  });

  it("skips an expression that renders nothing focusable", () => {
    const source = screen({
      actions: `<Example.Actions>
        {error && <p>{error}</p>}
        <Button variant="secondary">Cancel</Button>
        <Button>Save</Button>
      </Example.Actions>`,
    });
    expect(run(source)).toEqual([]);
  });

  it("does not match a dynamic id with a label", () => {
    const source = screen({
      content: `<Example.Content>
        <label htmlFor={id}>Name</label>
        <Example.Field id={id} />
      </Example.Content>`,
    });
    expect(summary(source)).toEqual(["example-field-labelled: unverifiable"]);
  });

  it("does not decide forbidden props behind a spread", () => {
    expect(summary(screen({ root: " {...props}" }))).toEqual([
      "example-root-not-clickable: unverifiable",
    ]);
  });
});

describe("checks", () => {
  it("accepts a label that wraps the field", () => {
    const source = screen({
      content: `<Example.Content>
        <label>Name <Example.Field /></label>
      </Example.Content>`,
    });
    expect(run(source)).toEqual([]);
  });

  it("checks elements inside an expression one by one", () => {
    const source = screen({
      content: `<Example.Content>
        <label htmlFor="name">Name</label>
        {open && <Example.Field id="name" iconOnly />}
      </Example.Content>`,
    });
    expect(summary(source)).toEqual(["example-icon-only-field-needs-label: violation"]);
  });

  it("treats a focusable part and its only focusable child as one element", () => {
    const content = (first, second) => `${IMPORTS}
export function Confirm() {
  return (
    <Dialog.Content>
      <Dialog.Close>${first}</Dialog.Close>
      <Dialog.Close>${second}</Dialog.Close>
    </Dialog.Content>
  );
}
`;
    const cancel = '<Button variant="secondary">Cancel</Button>';
    const remove = '<Button variant="destructive">Delete</Button>';
    expect(summary(content(remove, cancel))).toEqual([
      "dialog-destructive-not-first-focus: violation",
    ]);
    expect(run(content(cancel, remove))).toEqual([]);
  });

  it("reports the rule, the element and where it is", () => {
    const [result] = run(counterexamples["example-one-primary-action"]);
    expect(result).toEqual({
      ruleId: "example-one-primary-action",
      status: "violation",
      component: "Button",
      line: 13,
      column: 9,
      message:
        "The actions hold at most one primary button. Example.Actions has 2 matching Button; at most 1 allowed.",
    });
  });

  it("rejects an unknown kind of check", () => {
    const broken = {
      ...button,
      rules: [{ id: "x", level: "error", description: "X.", check: { kind: "max_per_page" } }],
    };
    expect(() => evaluate({ source: IMPORTS, filename: "a.tsx", manifests: [broken] })).toThrow(
      'unknown check kind "max_per_page"',
    );
  });
});
