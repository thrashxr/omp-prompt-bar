import { errorMessage, type Translator } from "../i18n/messages.ts";
import { draftProblem, validateRewrite } from "../rewrite/safety.ts";

export interface DraftPort {
  read(): string;
  write(text: string): void;
  rewrite(draft: string, signal: AbortSignal): Promise<string>;
  notify(message: string, level: "info" | "warning" | "error"): void;
  text: Translator;
  changed(): void;
}

export interface BarState {
  readonly busy: boolean;
  readonly canUndo: boolean;
}

interface UndoEntry { before: string; after: string }

export class DraftController {
  #active: AbortController | undefined;
  #undo: UndoEntry[] = [];
  private readonly port: DraftPort;

  constructor(port: DraftPort) { this.port = port; }

  get state(): BarState {
    const last = this.#undo.at(-1);
    return {
      busy: this.#active !== undefined,
      canUndo: !this.#active && last !== undefined && this.port.read() === last.after,
    };
  }

  async run(): Promise<void> {
    if (this.#active) return;
    const original = this.port.read();
    const problem = draftProblem(original);
    if (problem) { this.port.notify(this.port.text(problem), "warning"); return; }
    const active = new AbortController();
    this.#active = active;
    this.port.changed();
    try {
      const reply = await this.port.rewrite(original, active.signal);
      if (this.#active !== active || active.signal.aborted) return;
      if (this.port.read() !== original) {
        this.port.notify(this.port.text("draftChanged"), "warning");
        return;
      }
      const text = validateRewrite(original, reply);
      if (text === original) {
        this.port.notify(this.port.text("unchanged"), "info");
        return;
      }
      this.port.write(text);
      this.#undo.push({ before: original, after: text });
    } catch (error) {
      if (this.#active !== active || active.signal.aborted) return;
      this.port.notify(errorMessage(error, this.port.text), "error");
    } finally {
      if (this.#active === active) {
        this.#active = undefined;
        this.port.changed();
      }
    }
  }

  undo(): void {
    const last = this.#undo.at(-1);
    if (!last || this.#active) return;
    if (this.port.read() !== last.after) {
      this.port.notify(this.port.text("undoChanged"), "warning");
      return;
    }
    this.port.write(last.before);
    this.#undo.pop();
    this.port.changed();
  }

  cancel(): void {
    const active = this.#active;
    this.#active = undefined;
    active?.abort();
    this.port.changed();
  }

  reset(): void {
    this.#undo = [];
    this.cancel();
  }
}
