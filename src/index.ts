import { homedir } from "node:os";
import type { ExtensionAPI, ExtensionContext } from "@oh-my-pi/pi-coding-agent";
import { createRoot, effect, nativeFeature, nativeRendering, onCleanup, signal, untrack } from "@oh-my-pi/pi-tui";
import { installNativeStylesheet } from "@oh-my-pi/pi-tui/native/stylesheets";
import { DraftController, type BarState } from "./core/controller.ts";
import { followHostLanguage } from "./i18n/host.ts";
import { catalogs, errorMessage, type Catalog, type Translator } from "./i18n/messages.ts";
import { rewriteDraft } from "./omp/rewrite.ts";
import { draftProblem } from "./rewrite/safety.ts";
import { PROMPT_BAR_CSS, PROMPT_BAR_STYLESHEET_NAME, promptBar } from "./ui/bar.tsx";

const WIDGET = "omp-prompt-bar";

export default function promptBarExtension(pi: ExtensionAPI): void {
  let context: ExtensionContext | undefined;
  let consent = false;
  let dialog: AbortController | undefined;
  let removeDecorator: (() => void) | undefined;
  let stopLanguage: (() => void) | undefined;
  const state = signal<BarState>({ busy: false, canUndo: false });
  const messages = signal<Catalog>(catalogs.en);
  const text: Translator = key => messages()[key];
  const current = (): ExtensionContext => {
    if (!context) throw new Error(text("sessionUnavailable"));
    return context;
  };
  const controller = new DraftController({
    read: () => current().ui.getEditorText(),
    write: value => current().ui.setEditorText(value),
    rewrite: (draft, signal) => rewriteDraft(current(), draft, signal),
    notify: (message, level) => current().ui.notify(message, level),
    text,
    changed: () => state.set(controller.state),
  });

  async function run(): Promise<void> {
    const ctx = context;
    if (!ctx || ctx.mode !== "tui" || dialog || controller.state.busy) return;
    const problem = draftProblem(ctx.ui.getEditorText());
    if (problem) { ctx.ui.notify(text(problem), "warning"); return; }
    if (!ctx.runEphemeralTurn) { ctx.ui.notify(text("unsupported"), "error"); return; }
    if (!consent) {
      const request = new AbortController();
      dialog = request;
      try {
        const accepted = await ctx.ui.confirm("Prompt Bar", text("consent"), { signal: request.signal });
        if (!accepted || request.signal.aborted || context !== ctx) return;
        consent = true;
      } catch (error) {
        if (!request.signal.aborted) throw error;
        return;
      } finally {
        if (dialog === request) dialog = undefined;
      }
    }
    await controller.run();
  }

  function registerActions(): void {
    pi.registerCommand("prompt-bar", {
      description: text("commandDescription"),
      handler: async (_args, ctx) => { ctx.ui.notify(text("help"), "info"); },
    });
    pi.registerShortcut("ctrl+alt+shift+i", { description: `Prompt Bar: ${text("improve")}`, handler: run });
    pi.registerShortcut("ctrl+alt+shift+u", {
      description: `Prompt Bar: ${text("undo")}`,
      handler: () => { controller.undo(); },
    });
  }

  function detach(): void {
    dialog?.abort();
    dialog = undefined;
    stopLanguage?.();
    stopLanguage = undefined;
    removeDecorator?.();
    removeDecorator = undefined;
    controller.reset();
    context?.ui.setWidget(WIDGET, undefined);
    context = undefined;
    consent = false;
  }

  function mount(ctx: ExtensionContext): void {
    detach();
    if (ctx.mode !== "tui" || !ctx.hasUI) return;
    context = ctx;
    stopLanguage = createRoot(dispose => {
      effect(() => {
        const insideTern = nativeRendering() || process.env.TERM_PROGRAM?.toLowerCase() === "tern";
        const subscription = untrack(() => followHostLanguage({
          insideTern,
          env: process.env,
          platform: process.platform,
          home: homedir(),
          systemLocale: Intl.DateTimeFormat().resolvedOptions().locale,
        }, language => {
          messages.set(catalogs[language]);
          registerActions();
        }, failed));
        function failed(): void {
          if (context === ctx) ctx.ui.notify(text("languageReadFailed"), "warning");
        }
        void subscription.ready.catch(failed);
        onCleanup(() => subscription.close());
      });
      return dispose;
    });
    installNativeStylesheet(PROMPT_BAR_STYLESHEET_NAME, PROMPT_BAR_CSS);
    ctx.ui.setWidget(WIDGET, () => promptBar(state, text, {
      run: () => { void run().catch(error => ctx.ui.notify(errorMessage(error, text), "error")); },
      undo: () => controller.undo(),
    }, { native: () => nativeFeature("styles") }), { placement: "aboveEditor" });
    // Observe edits without replacing another extension's submit transform.
    removeDecorator = ctx.ui.composer?.addDecorator(() => {
      state.set(controller.state);
      return [];
    });
  }

  pi.on("session_start", (_event, ctx) => mount(ctx));
  pi.on("session_switch", (_event, ctx) => mount(ctx));
  pi.on("session_clear", (_event, ctx) => mount(ctx));
  pi.on("session_branch", (_event, ctx) => mount(ctx));
  pi.on("session_tree", (_event, ctx) => mount(ctx));
  pi.on("session_shutdown", () => detach());
  pi.on("input", () => { dialog?.abort(); controller.reset(); });
  registerActions();
}
