import ts from "typescript";

export const UNKNOWN = Symbol("unknown");

const isJsx = (node) =>
  ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node);

const containsJsx = (node) => isJsx(node) || Boolean(ts.forEachChild(node, containsJsx));

const collectImports = (sourceFile, filename, isPumbaModule) => {
  const named = new Map();
  const namespaces = new Set();
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !statement.importClause) continue;
    if (!isPumbaModule(statement.moduleSpecifier.text, filename)) continue;
    const bindings = statement.importClause.namedBindings;
    if (bindings && ts.isNamespaceImport(bindings)) namespaces.add(bindings.name.text);
    if (bindings && ts.isNamedImports(bindings)) {
      for (const element of bindings.elements) {
        named.set(element.name.text, (element.propertyName ?? element.name).text);
      }
    }
  }
  return { named, namespaces };
};

const segments = (tagName) => {
  if (ts.isIdentifier(tagName)) return [tagName.text];
  if (ts.isPropertyAccessExpression(tagName)) {
    const head = segments(tagName.expression);
    return head && [...head, tagName.name.text];
  }
  return null;
};

const resolveTag = (tagName, imports, sourceFile) => {
  const parts = segments(tagName);
  if (!parts) return { type: "opaque", name: tagName.getText(sourceFile) };
  const [head, ...rest] = parts;
  if (parts.length === 1 && /^[a-z]/.test(head)) return { type: "native", name: head };
  if (imports.namespaces.has(head) && rest.length > 0) {
    return { type: "pumba", name: rest.join(".") };
  }
  if (imports.named.has(head)) {
    return { type: "pumba", name: [imports.named.get(head), ...rest].join(".") };
  }
  return { type: "opaque", name: parts.join(".") };
};

const attributeValue = (initializer) => {
  if (!initializer) return { value: true };
  if (ts.isStringLiteral(initializer)) return { value: initializer.text };
  const expression = ts.isJsxExpression(initializer) ? initializer.expression : undefined;
  if (!expression) return { dynamic: true };
  if (ts.isStringLiteral(expression) || ts.isNoSubstitutionTemplateLiteral(expression)) {
    return { value: expression.text };
  }
  if (ts.isNumericLiteral(expression)) return { value: Number(expression.text) };
  if (expression.kind === ts.SyntaxKind.TrueKeyword) return { value: true };
  if (expression.kind === ts.SyntaxKind.FalseKeyword) return { value: false };
  if (
    ts.isPrefixUnaryExpression(expression) &&
    expression.operator === ts.SyntaxKind.MinusToken &&
    ts.isNumericLiteral(expression.operand)
  ) {
    return { value: -Number(expression.operand.text) };
  }
  return { dynamic: true };
};

const readAttributes = (attributes, sourceFile) => {
  const props = new Map();
  let spread = false;
  for (const attribute of attributes.properties) {
    if (ts.isJsxSpreadAttribute(attribute)) spread = true;
    else props.set(attribute.name.getText(sourceFile), attributeValue(attribute.initializer));
  }
  return { props, spread };
};

export function buildTree({ source, filename, isPumbaModule }) {
  const sourceFile = ts.createSourceFile(
    filename,
    source,
    ts.ScriptTarget.Latest,
    true,
    ts.ScriptKind.TSX,
  );
  const imports = collectImports(sourceFile, filename, isPumbaModule);
  const root = { kind: "root", children: [], parent: null };
  const elements = [];

  const position = (node) => {
    const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
    return { line: line + 1, column: character + 1 };
  };

  const addElement = (node, opening, parent) => {
    const element = {
      kind: "element",
      ...resolveTag(opening.tagName, imports, sourceFile),
      ...readAttributes(opening.attributes, sourceFile),
      ...position(node),
      children: [],
      parent,
    };
    parent.children.push(element);
    elements.push(element);
    return element;
  };

  const visitChild = (child, parent) => {
    if (ts.isJsxText(child)) return;
    if (ts.isJsxExpression(child)) {
      if (!child.expression || !containsJsx(child.expression)) return;
      const expression = { kind: "expression", children: [], parent, ...position(child) };
      parent.children.push(expression);
      visit(child.expression, expression);
      return;
    }
    visit(child, parent);
  };

  const visit = (node, parent) => {
    if (ts.isJsxElement(node)) {
      const element = addElement(node, node.openingElement, parent);
      for (const child of node.children) visitChild(child, element);
      return;
    }
    if (ts.isJsxSelfClosingElement(node)) {
      addElement(node, node, parent);
      return;
    }
    if (ts.isJsxFragment(node)) {
      for (const child of node.children) visitChild(child, parent);
      return;
    }
    ts.forEachChild(node, (child) => visit(child, parent));
  };

  visit(sourceFile, root);
  return { root, elements };
}
