import { PromptBarError, type MessageKey } from "../i18n/messages.ts";

// A text getter cannot prove that a draft contains no rich atoms. These catch known
// reference forms; the UI also requires explicit plain-text consent before use.
export function draftProblem(draft: string): MessageKey | undefined {
  if (!draft.trim()) return "emptyDraft";
  if (/^\s*[\/!$?]/u.test(draft)) return "commandDraft";
  if (/\$\$(?:IMG|VID|AUD|ATT|MDL|SEC)\d+\$\$|\[(?:Image|Pasted text|Video|Audio)\s*#|[\p{Co}]|(?:^|\s)\S*\s+#\d+(?=\s|$)/u.test(draft)) {
    return "richDraft";
  }
  return undefined;
}

const PROTECTED = /```[^]*?```|`[^`\n]+`|https?:\/\/[^\s<>"\]]+|(?:[A-Za-z]:[\\/]|\.{1,2}[\\/]|~\/|\/)[^\s<>"`]+|@[\p{L}\p{N}_./:@-]+|\b\d+(?:[.,]\d+)*\b/gu;

function occurrences(text: string, token: string): number {
  let count = 0;
  for (let at = 0; (at = text.indexOf(token, at)) !== -1; at += token.length) count++;
  return count;
}

export function validateRewrite(draft: string, reply: string): string {
  const text = reply.trim();
  if (!text) throw new PromptBarError("emptyReply");
  if (/^\s*[\/!$?]/u.test(text)) throw new PromptBarError("commandReply");
  for (const match of draft.matchAll(PROTECTED)) {
    const token = match[0].replace(/[.,;!?]+$/u, "");
    if (occurrences(text, token) < occurrences(draft, token)) {
      throw new PromptBarError("protectedChanged");
    }
  }
  return text;
}
