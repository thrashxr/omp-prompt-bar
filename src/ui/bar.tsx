/** @jsxImportSource @oh-my-pi/pi-tui */
import type { Accessor } from "@oh-my-pi/pi-tui";
import type { BarState } from "../core/controller.ts";
import type { Translator } from "../i18n/messages.ts";

export interface BarActions {
  run(): void;
  undo(): void;
}

export interface BarOptions {
  native?: boolean | Accessor<boolean>;
}

export const PROMPT_BAR_STYLESHEET_NAME = "omp-prompt-bar";

export const PROMPT_BAR_CSS = `
.pb-bar {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}
.pb-btn {
  display: inline-flex;
}
.pb-bar .pb-btn > * {
  border-radius: 999px;
  border: 1px solid color-mix(in srgb, currentColor 24%, transparent);
  background: color-mix(in srgb, currentColor 11%, transparent);
  color: color-mix(in srgb, currentColor 92%, transparent);
  transition: background 120ms ease, border-color 120ms ease, opacity 120ms ease;
}
.pb-bar .pb-improve > * {
  padding-inline: 11px;
  font-weight: 500;
  border-color: color-mix(in srgb, currentColor 28%, transparent);
  background: color-mix(in srgb, currentColor 14%, transparent);
}
.pb-bar .pb-btn[data-disabled="false"] > *:hover {
  background: color-mix(in srgb, currentColor 22%, transparent);
  border-color: color-mix(in srgb, currentColor 42%, transparent);
}
.pb-bar .pb-undo[data-disabled="true"] > * {
  opacity: 0.62;
  background: color-mix(in srgb, currentColor 8%, transparent);
  border-color: color-mix(in srgb, currentColor 20%, transparent);
}
.pb-bar .pb-improve[data-busy="true"] > * {
  opacity: 0.78;
}
`.trim();

export function promptBar(
  state: Accessor<BarState>,
  text: Translator,
  actions: BarActions,
  options: BarOptions = {},
) {
  const isNative = (): boolean => typeof options.native === "function" ? options.native() : Boolean(options.native);
  const undoButton = () => <button icon="rewind" size="sm" variant="default" aria={() => text("undo")} title={() => text("undo")}
    disabled={() => !state().canUndo} onAction={actions.undo} />;
  const improveButton = () => <button text={() => text("improve")} size="sm" variant="default" aria={() => text("improveAria")}
    title={() => text("improveAria")} busy={() => state().busy}
    disabled={() => state().busy} onAction={actions.run} />;

  return <col gap="none">
    <row justify="end" align="center" gap="sm">
      {() => isNative()
        ? <el tag="div" class="pb-bar" attrs={() => ({ role: "group", "aria-label": text("group") })}>
            <el tag="span" class="pb-btn pb-undo" attrs={() => ({ "data-disabled": String(!state().canUndo) })}>
              {undoButton()}
            </el>
            <el tag="span" class="pb-btn pb-improve" attrs={() => ({
              "data-disabled": String(state().busy),
              "data-busy": String(state().busy),
            })}>
              {improveButton()}
            </el>
          </el>
        : <row basis="content" grow={0} gap="sm" aria={() => text("group")}>
            {undoButton()}
            {improveButton()}
          </row>}
      <spacer size="none" />
    </row>
    <spacer size="md" />
  </col>;
}
