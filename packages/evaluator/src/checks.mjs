import { UNKNOWN } from "./tree.mjs";

const NATIVE_FOCUSABLE = new Set(["button", "input", "select", "textarea"]);

const isOpaque = (node) => node.kind === "element" && node.type === "opaque";
const isBoundary = (node) => node.kind === "expression" || isOpaque(node);

export const isRef = (node, ref) =>
  node.kind === "element" &&
  node.name === ref &&
  node.type === (/^[a-z]/.test(ref) ? "native" : "pumba");

const propValue = (node, prop, index) => {
  const written = node.props.get(prop);
  if (written) return written.dynamic ? UNKNOWN : written.value;
  if (node.spread) return UNKNOWN;
  return index.get(node.name)?.props[prop]?.default;
};

export const match = (node, { component, props = {} }, index) => {
  if (!isRef(node, component)) return false;
  let result = true;
  for (const [prop, expected] of Object.entries(props)) {
    const actual = propValue(node, prop, index);
    if (actual === UNKNOWN) result = UNKNOWN;
    else if (actual !== expected) return false;
  }
  return result;
};

const isFocusable = (node, index) => {
  if (node.kind !== "element" || node.type === "opaque") return false;
  if (node.props.get("disabled")?.value === true) return false;
  const tabIndex = node.props.get("tabIndex");
  if (typeof tabIndex?.value === "number") return tabIndex.value >= 0;
  if (node.type === "pumba") return index.get(node.name)?.focusable === true;
  if (node.name === "a") return node.props.has("href");
  if (node.name === "input" && node.props.get("type")?.value === "hidden") return false;
  return NATIVE_FOCUSABLE.has(node.name);
};

function* descendants(scope, stopName) {
  function* walk(children, uncertain) {
    for (const child of children) {
      yield { node: child, uncertain };
      if (stopName && isRef(child, stopName)) continue;
      yield* walk(child.children, uncertain || isBoundary(child));
    }
  }
  yield* walk(scope.children, false);
}

const nearest = (node, refs) => {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (refs.some((ref) => isRef(parent, ref))) return parent;
  }
  return null;
};

const crossesBoundary = (node, ancestor) => {
  for (let parent = node.parent; parent && parent !== ancestor; parent = parent.parent) {
    if (isBoundary(parent)) return true;
  }
  return false;
};

const insideOpaque = (node) => {
  for (let parent = node.parent; parent; parent = parent.parent) {
    if (isOpaque(parent)) return true;
  }
  return false;
};

const violation = (node, message) => ({ status: "violation", node, message });
const unverifiable = (node, reason) => ({ status: "unverifiable", node, message: reason });

const requiresPropWhen = (check, { elements, index }) =>
  elements.flatMap((node) => {
    const applies = match(node, { component: check.target, props: check.when }, index);
    if (applies === false || check.require_any.some((prop) => node.props.has(prop))) return [];
    const missing = `${node.name} needs ${check.require_any.join(" or ")}`;
    if (applies === UNKNOWN) return [unverifiable(node, `${missing} when a prop is dynamic`)];
    if (node.spread) return [unverifiable(node, `${missing}, which a spread may provide`)];
    return [violation(node, `${missing}.`)];
  });

const forbidsProp = (check, { elements }) =>
  elements.flatMap((node) => {
    if (!isRef(node, check.target)) return [];
    const present = check.props.filter((prop) => node.props.has(prop));
    if (present.length > 0) return [violation(node, `${node.name} takes ${present.join(", ")}.`)];
    if (node.spread) return [unverifiable(node, `a spread may pass ${check.props.join(" or ")}`)];
    return [];
  });

const partCount = (check, { elements }) =>
  elements.flatMap((parent) => {
    if (!isRef(parent, check.parent)) return [];
    let certain = 0;
    let maybeMore = false;
    for (const { node, uncertain } of descendants(parent, check.parent)) {
      if (isOpaque(node)) maybeMore = true;
      else if (isRef(node, check.part)) {
        if (uncertain) maybeMore = true;
        else certain += 1;
      }
    }
    const counted = `${parent.name} has ${certain} ${check.part}`;
    if (check.max !== undefined && certain > check.max) {
      return [violation(parent, `${counted}; at most ${check.max} allowed.`)];
    }
    if (check.min !== undefined && certain < check.min) {
      if (maybeMore)
        return [unverifiable(parent, `${counted} here; the rest is rendered elsewhere`)];
      return [violation(parent, `${counted}; at least ${check.min} required.`)];
    }
    if (check.max !== undefined && maybeMore) {
      return [unverifiable(parent, `content rendered elsewhere may add ${check.part}`)];
    }
    return [];
  });

const partOrder = (check, { elements }) =>
  elements.flatMap((parent) => {
    if (!isRef(parent, check.parent)) return [];
    let opaque = false;
    let latest = -1;
    for (const { node } of descendants(parent, check.parent)) {
      if (isOpaque(node)) opaque = true;
      const position = check.order.findIndex((ref) => isRef(node, ref));
      if (position < 0) continue;
      if (position < latest) {
        return [violation(node, `${node.name} comes after ${check.order[latest]}.`)];
      }
      latest = position;
    }
    return opaque ? [unverifiable(parent, "content rendered elsewhere may change the order")] : [];
  });

const findFirstFocusable = (children, index) => {
  for (const child of children) {
    if (isOpaque(child)) return UNKNOWN;
    if (child.kind === "expression") {
      const hidden = [...descendants(child)].some(
        ({ node }) => isOpaque(node) || isFocusable(node, index),
      );
      if (hidden) return UNKNOWN;
      continue;
    }
    if (isFocusable(child, index)) {
      const group = [child];
      for (let last = child; ; ) {
        const [only, ...others] = last.children;
        if (!only || others.length > 0 || !isFocusable(only, index)) break;
        group.push(only);
        last = only;
      }
      return group;
    }
    const found = findFirstFocusable(child.children, index);
    if (found) return found;
  }
  return null;
};

const firstFocusable = (check, { elements, index }) =>
  elements.flatMap((scope) => {
    if (!isRef(scope, check.scope)) return [];
    const group = findFirstFocusable(scope.children, index);
    if (group === UNKNOWN) {
      return [unverifiable(scope, "the first focusable element is rendered conditionally")];
    }
    for (const node of group ?? []) {
      const result = match(node, check.must_not_match, index);
      if (result === true) {
        return [violation(node, `${node.name} is the first focusable element in ${scope.name}.`)];
      }
      if (result === UNKNOWN) {
        return [unverifiable(node, `${node.name} has a dynamic prop the check needs`)];
      }
    }
    return [];
  });

const maxInScope = (check, { elements, index }) => {
  const regions = new Map();
  for (const node of elements) {
    const result = match(node, check.target, index);
    if (result === false) continue;
    const region = nearest(node, check.scope);
    if (!region) continue;
    const entry = regions.get(region) ?? { certain: [], maybeMore: false };
    if (result === true && !crossesBoundary(node, region)) entry.certain.push(node);
    else entry.maybeMore = true;
    regions.set(region, entry);
  }
  return [...regions].flatMap(([region, { certain, maybeMore }]) => {
    const target = check.target.component;
    if (certain.length > check.max) {
      return [
        violation(
          certain[check.max],
          `${region.name} has ${certain.length} matching ${target}; at most ${check.max} allowed.`,
        ),
      ];
    }
    const opaque = [...descendants(region)].some(
      ({ node }) => isOpaque(node) && nearest(node, check.scope) === region,
    );
    if (maybeMore || opaque) {
      return [unverifiable(region, `${region.name} may render more ${target} than it shows`)];
    }
    return [];
  });
};

const labelled = (check, { elements }) => {
  const labels = elements.filter((node) => isRef(node, "label") && node.props.has("htmlFor"));
  return elements.flatMap((node) => {
    if (!isRef(node, check.target)) return [];
    let unknown = false;
    for (const source of check.require_any) {
      if (source === "aria-label" || source === "aria-labelledby") {
        if (node.props.has(source)) return [];
      } else if (source === "label-for") {
        const id = node.props.get("id");
        if (id?.dynamic) unknown = true;
        else if (id) {
          for (const label of labels) {
            const htmlFor = label.props.get("htmlFor");
            if (htmlFor.dynamic) unknown = true;
            else if (htmlFor.value === id.value) return [];
          }
        }
      } else if (source === "wrapping-label") {
        if (nearest(node, ["label"])) return [];
        if (insideOpaque(node)) unknown = true;
      }
    }
    if (unknown || node.spread) {
      return [unverifiable(node, `${node.name} may be labelled by a dynamic id or another file`)];
    }
    return [violation(node, `${node.name} has no accessible name.`)];
  });
};

export const CHECKS = {
  requires_prop_when: requiresPropWhen,
  forbids_prop: forbidsProp,
  part_count: partCount,
  part_order: partOrder,
  first_focusable: firstFocusable,
  max_in_scope: maxInScope,
  labelled,
};
