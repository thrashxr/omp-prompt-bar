import type { ExtensionContext } from "@oh-my-pi/pi-coding-agent";
import { PromptBarError } from "../i18n/messages.ts";
import { buildRewritePrompt } from "../rewrite/prompts.ts";

export async function rewriteDraft(
  ctx: ExtensionContext,
  draft: string,
  signal: AbortSignal,
): Promise<string> {
  if (!ctx.runEphemeralTurn) throw new PromptBarError("unsupported");
  const timeout = new AbortController();
  const timer = ctx.setTimeout(() => timeout.abort(), 120_000);
  try {
    const result = await ctx.runEphemeralTurn({
      promptText: buildRewritePrompt(draft),
      tools: false,
      minimizeEffort: true,
      signal: AbortSignal.any([signal, timeout.signal]),
      purpose: "prompt-bar-improve",
      replyMaxBytes: 64 * 1024,
      dedupeReply: false,
    });
    return result.replyText;
  } catch (error) {
    if (timeout.signal.aborted && !signal.aborted) throw new PromptBarError("timeout");
    throw error;
  } finally {
    ctx.clearTimer(timer);
  }
}
