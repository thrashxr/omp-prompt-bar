import assert from "node:assert/strict";
import { test } from "node:test";
import type { ExtensionContext } from "@oh-my-pi/pi-coding-agent";
import { rewriteDraft } from "../src/omp/rewrite.ts";
import { PromptBarError } from "../src/i18n/messages.ts";

test("adapter requests a tool-free side turn and cleans up its timeout", async () => {
  let options: Parameters<NonNullable<ExtensionContext["runEphemeralTurn"]>>[0] | undefined;
  const timer = {};
  let cleared: unknown;
  const ctx = {
    setTimeout: () => timer,
    clearTimer: (handle: unknown) => { cleared = handle; },
    runEphemeralTurn: async (value: typeof options) => { options = value; return { replyText: "Düzeltilmiş taslak." }; },
  } as unknown as ExtensionContext;
  const abort = new AbortController();
  assert.equal(await rewriteDraft(ctx, "bunu duzelt", abort.signal), "Düzeltilmiş taslak.");
  assert.equal(options?.tools, false);
  assert.equal(options?.purpose, "prompt-bar-improve");
  assert.equal(options?.dedupeReply, false);
  assert.equal(options?.replyMaxBytes, 65_536);
  abort.abort();
  assert.equal(options?.signal?.aborted, true);
  assert.equal(cleared, timer);
});

test("timeout aborts inference and is reported without changing the editor", async () => {
  let expire!: () => void;
  let cleared = false;
  const ctx = {
    setTimeout: (callback: () => void) => { expire = callback; return {}; },
    clearTimer: () => { cleared = true; },
    runEphemeralTurn: async (options: { signal: AbortSignal }) => {
      expire();
      assert.equal(options.signal.aborted, true);
      throw new Error("aborted");
    },
  } as unknown as ExtensionContext;
  await assert.rejects(rewriteDraft(ctx, "taslak", new AbortController().signal),
    (error: unknown) => error instanceof PromptBarError && error.key === "timeout");
  assert.equal(cleared, true);
});

test("unavailable side-turn API fails before creating timers or touching the editor", async () => {
  await assert.rejects(rewriteDraft({} as ExtensionContext, "taslak", new AbortController().signal),
    (error: unknown) => error instanceof PromptBarError && error.key === "unsupported");
});
