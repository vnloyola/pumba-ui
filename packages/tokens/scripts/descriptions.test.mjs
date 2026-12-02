import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { test } from "node:test";

const semantic = Object.assign(
  {},
  ...readdirSync("src/semantic").map((file) =>
    JSON.parse(readFileSync(`src/semantic/${file}`, "utf8")),
  ),
);

const checkDescriptions = (node, path = [], inherited) => {
  const description = node.$description ?? inherited;

  if ("$value" in node) {
    const name = path.join(".");
    if (node.$type === "color") {
      assert.ok(node.$description?.trim(), `${name} needs its own $description`);
    } else {
      assert.ok(description?.trim(), `${name} needs an own or inherited $description`);
    }
    return;
  }

  for (const [key, child] of Object.entries(node)) {
    if (!key.startsWith("$")) checkDescriptions(child, [...path, key], description);
  }
};

test("every semantic token has a description, and colors describe their own use", () => {
  checkDescriptions(semantic);
});
