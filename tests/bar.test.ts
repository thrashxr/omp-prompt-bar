import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import ts from "typescript";
import type { Accessor } from "@oh-my-pi/pi-tui";
import type { BarState } from "../src/core/controller.ts";
import { catalogs, type Translator } from "../src/i18n/messages.ts";
import type { BarActions, BarOptions } from "../src/ui/bar.tsx";

interface RenderedNode {
  kind: unknown;
  props: Record<string, unknown>;
  children: unknown[];
}

interface BarModule {
  promptBar: (state: Accessor<BarState>, text: Translator, actions: BarActions, options?: BarOptions) => RenderedNode;
  PROMPT_BAR_STYLESHEET_NAME: string;
  PROMPT_BAR_CSS: string;
}

function createElement(kind: unknown, props: Record<string, unknown> = {}): RenderedNode {
  const { children, ...rest } = props;
  const list = Array.isArray(children) ? children : children === undefined ? [] : [children];
  return { kind, props: rest, children: list };
}

function loadBarModule(): BarModule {
  const source = readFileSync(new URL("../src/ui/bar.tsx", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    fileName: "bar.tsx",
    compilerOptions: {
      target: ts.ScriptTarget.ES2024,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      jsxImportSource: "@oh-my-pi/pi-tui",
    },
  });
  const exports: Partial<BarModule> = {};
  const requireFn = (specifier: string): unknown => {
    if (specifier === "@oh-my-pi/pi-tui/jsx-runtime") {
      return { jsx: createElement, jsxs: createElement, Fragment: "fragment" };
    }
    throw new Error(`Unexpected import in bar.tsx: ${specifier}`);
  };
  new Function("exports", "require", outputText)(exports, requireFn);
  assert.ok(exports.promptBar, "promptBar export should be defined");
  assert.ok(exports.PROMPT_BAR_STYLESHEET_NAME, "stylesheet name should be exported");
  assert.ok(exports.PROMPT_BAR_CSS, "stylesheet CSS should be exported");
  return exports as BarModule;
}

function walk(value: unknown, kind: string): RenderedNode[] {
  if (typeof value === "function") return walk((value as () => unknown)(), kind);
  if (Array.isArray(value)) return value.flatMap(item => walk(item, kind));
  if (typeof value !== "object" || value === null || !("kind" in value)) return [];
  const node = value as RenderedNode;
  const result = node.kind === kind ? [node] : [];
  for (const child of node.children) result.push(...walk(child, kind));
  return result;
}

function resolveProp(node: RenderedNode, name: string): unknown {
  const value = node.props[name];
  return typeof value === "function" ? (value as () => unknown)() : value;
}

test("promptBar renders terminal fallback buttons with default variant and reactive states", () => {
  const { promptBar } = loadBarModule();
  let currentState: BarState = { busy: false, canUndo: false };
  const text: Translator = key => catalogs.tr[key];
  let ran = 0;
  let undone = 0;

  const root = promptBar(() => currentState, text, {
    run: () => { ran++; },
    undo: () => { undone++; },
  });
  assert.equal(walk(root, "el").length, 0);

  const buttons = walk(root, "button");
  assert.equal(buttons.length, 2);

  const [undoButton, improveButton] = buttons;
  assert.equal(resolveProp(undoButton, "variant"), "default");
  assert.equal(resolveProp(undoButton, "size"), "sm");
  assert.equal(resolveProp(undoButton, "icon"), "rewind");
  assert.equal(resolveProp(undoButton, "disabled"), true);
  assert.equal(resolveProp(undoButton, "aria"), catalogs.tr.undo);

  assert.equal(resolveProp(improveButton, "variant"), "default");
  assert.equal(resolveProp(improveButton, "size"), "sm");
  assert.equal(resolveProp(improveButton, "text"), catalogs.tr.improve);
  assert.equal(resolveProp(improveButton, "disabled"), false);
  assert.equal(resolveProp(improveButton, "busy"), false);

  currentState = { busy: false, canUndo: true };
  assert.equal(resolveProp(undoButton, "disabled"), false);

  currentState = { busy: true, canUndo: false };
  assert.equal(resolveProp(undoButton, "disabled"), true);
  assert.equal(resolveProp(improveButton, "disabled"), true);
  assert.equal(resolveProp(improveButton, "busy"), true);

  (undoButton.props.onAction as () => void)();
  (improveButton.props.onAction as () => void)();
  assert.equal(undone, 1);
  assert.equal(ran, 1);
});

test("promptBar wraps native Tern controls with theme-adaptive stylesheet classes", () => {
  const { promptBar, PROMPT_BAR_STYLESHEET_NAME, PROMPT_BAR_CSS } = loadBarModule();
  let currentState: BarState = { busy: false, canUndo: false };
  const text: Translator = key => catalogs.en[key];

  assert.match(PROMPT_BAR_STYLESHEET_NAME, /^[A-Za-z0-9_-]{1,64}$/);
  assert.match(PROMPT_BAR_CSS, /\.pb-bar/);
  assert.match(PROMPT_BAR_CSS, /color-mix/);

  const root = promptBar(() => currentState, text, { run: () => {}, undo: () => {} }, { native: () => true });
  const wrappers = walk(root, "el");
  assert.equal(wrappers.length, 3);
  assert.equal(resolveProp(wrappers[0], "class"), "pb-bar");
  assert.equal(resolveProp(wrappers[1], "class"), "pb-btn pb-undo");
  assert.equal(resolveProp(wrappers[2], "class"), "pb-btn pb-improve");
  assert.deepEqual(resolveProp(wrappers[1], "attrs"), { "data-disabled": "true" });
  assert.deepEqual(resolveProp(wrappers[2], "attrs"), { "data-disabled": "false", "data-busy": "false" });

  currentState = { busy: true, canUndo: false };
  assert.deepEqual(resolveProp(wrappers[2], "attrs"), { "data-disabled": "true", "data-busy": "true" });
  assert.equal(walk(root, "button").length, 2);
});
