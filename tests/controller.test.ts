import assert from "node:assert/strict";
import { test } from "node:test";
import { DraftController, type DraftPort } from "../src/core/controller.ts";
import { catalogs, type Language } from "../src/i18n/messages.ts";

function fixture(initial = "bunu duzelt", language: Language = "en") {
  let draft = initial;
  let calls = 0;
  let activeSignal: AbortSignal | undefined;
  let response = Promise.withResolvers<string>();
  const notices: string[] = [];
  const writes: string[] = [];
  const port: DraftPort = {
    read: () => draft,
    write: text => { draft = text; writes.push(text); },
    rewrite: async (_draft, signal) => { calls++; activeSignal = signal; return response.promise; },
    notify: text => { notices.push(text); },
    text: key => catalogs[language][key],
    changed: () => {},
  };
  const controller = new DraftController(port);
  return {
    controller, notices, writes,
    get draft() { return draft; },
    set draft(text: string) { draft = text; },
    set language(value: Language) { language = value; },
    get calls() { return calls; },
    get signal() { return activeSignal; },
    get response() { return response; },
    next() { response = Promise.withResolvers<string>(); },
    async complete(text = "Bunu düzelt.") {
      const run = controller.run();
      response.resolve(text);
      await run;
    },
  };
}

test("undo is disabled before any improvement and cannot change the draft", () => {
  const f = fixture();
  assert.equal(f.controller.state.canUndo, false);
  f.controller.undo();
  assert.equal(f.draft, "bunu duzelt");
  assert.deepEqual(f.writes, []);
});

test("improvement applies directly; undo restores exact original whitespace and disables again", async () => {
  const f = fixture("  bunu duzelt\n");
  await f.complete();
  assert.equal(f.draft, "Bunu düzelt.");
  assert.deepEqual(f.writes, ["Bunu düzelt."]);
  assert.equal(f.controller.state.canUndo, true);
  f.controller.undo();
  assert.equal(f.draft, "  bunu duzelt\n");
  assert.equal(f.controller.state.canUndo, false);
});

for (const changed of ["Başka bir görev yazıyorum.", ""]) {
  test(`draft changed during inference is not overwritten: ${JSON.stringify(changed)}`, async () => {
    const f = fixture();
    const run = f.controller.run();
    f.draft = changed;
    f.response.resolve("Bunu daha açık hâle getir.");
    await run;
    assert.equal(f.draft, changed);
    assert.equal(f.controller.state.canUndo, false);
    assert.deepEqual(f.writes, []);
    assert.ok(f.notices.some(text => text.includes("not overwritten")));
    if (changed) {
      f.next();
      await f.complete("Başka bir görev yazıyorum, lütfen.");
      assert.equal(f.draft, "Başka bir görev yazıyorum, lütfen.");
    }
  });
}

test("undo is disabled after manual typing and never erases it; undo chain remains usable", async () => {
  const f = fixture();
  await f.complete();
  f.next();
  await f.complete("Bunu düzelt, lütfen.");
  f.draft += " Ek not.";
  assert.equal(f.controller.state.canUndo, false);
  f.controller.undo();
  assert.equal(f.draft, "Bunu düzelt, lütfen. Ek not.");
  f.draft = "Bunu düzelt, lütfen.";
  assert.equal(f.controller.state.canUndo, true);
  f.controller.undo();
  assert.equal(f.draft, "Bunu düzelt.");
  f.controller.undo();
  assert.equal(f.draft, "bunu duzelt");
  assert.equal(f.controller.state.canUndo, false);
});

for (const draft of ["", "  \n ", "/model", "!git status", "!!echo hi", "$echo hi", "?yardım", "$$IMG1$$ anlat", "\uE000 #1 anlat"]) {
  test(`unsupported draft makes no model request: ${JSON.stringify(draft)}`, async () => {
    const f = fixture(draft);
    await f.controller.run();
    assert.equal(f.calls, 0);
    assert.equal(f.draft, draft);
    assert.equal(f.controller.state.canUndo, false);
    assert.deepEqual(f.writes, []);
  });
}

test("double click makes one request; undo is disabled during an improvement", async () => {
  const f = fixture();
  await f.complete();
  f.next();
  const run = f.controller.run();
  await f.controller.run();
  assert.equal(f.calls, 2);
  assert.equal(f.controller.state.busy, true);
  assert.equal(f.controller.state.canUndo, false);
  f.controller.undo();
  assert.equal(f.draft, "Bunu düzelt.");
  f.response.resolve("Bunu düzelt, lütfen.");
  await run;
  assert.equal(f.draft, "Bunu düzelt, lütfen.");
  assert.equal(f.controller.state.canUndo, true);
});

test("cancel aborts provider and ignores late output without disturbing a newer request", async () => {
  const f = fixture();
  const oldResponse = f.response;
  const oldRun = f.controller.run();
  const oldSignal = f.signal;
  f.controller.cancel();
  assert.equal(oldSignal?.aborted, true);
  f.next();
  const newRun = f.controller.run();
  oldResponse.resolve("Eski sonuç.");
  await oldRun;
  assert.equal(f.controller.state.busy, true);
  assert.equal(f.draft, "bunu duzelt");
  f.response.resolve("Yeni sonuç.");
  await newRun;
  assert.equal(f.draft, "Yeni sonuç.");
  f.controller.undo();
  assert.equal(f.draft, "bunu duzelt");
});

test("session reset clears undo and invalidates late provider failures", async () => {
  const f = fixture();
  await f.complete();
  f.controller.reset();
  assert.equal(f.controller.state.canUndo, false);
  f.next();
  const run = f.controller.run();
  f.controller.reset();
  const count = f.notices.length;
  f.response.reject(new Error("old session failure"));
  await run;
  assert.equal(f.notices.length, count);
  assert.equal(f.controller.state.busy, false);
  assert.equal(f.controller.state.canUndo, false);
  assert.equal(f.draft, "Bunu düzelt.");
});

test("session reset prevents late output from changing a new draft", async () => {
  const f = fixture();
  const run = f.controller.run();
  f.controller.reset();
  f.draft = "Yeni oturum taslağı.";
  f.response.resolve("Eski sonuç.");
  await run;
  assert.equal(f.draft, "Yeni oturum taslağı.");
  assert.equal(f.controller.state.canUndo, false);
});

for (const reply of ["", "  \n", "/delete", "!rm file"]) {
  test(`invalid reply preserves draft: ${JSON.stringify(reply)}`, async () => {
    const f = fixture();
    await f.complete(reply);
    assert.equal(f.draft, "bunu duzelt");
    assert.equal(f.controller.state.canUndo, false);
    assert.equal(f.controller.state.busy, false);
    assert.ok(f.notices.length > 0);
  });
}

test("provider failure leaves editor untouched and allows retry", async () => {
  const f = fixture();
  const run = f.controller.run();
  f.response.reject(new Error("provider unavailable"));
  await run;
  assert.equal(f.draft, "bunu duzelt");
  assert.equal(f.controller.state.busy, false);
  assert.equal(f.controller.state.canUndo, false);
  f.next();
  await f.complete();
  assert.equal(f.calls, 2);
  assert.equal(f.draft, "Bunu düzelt.");
});

test("unchanged output creates no undo entry", async () => {
  const f = fixture();
  await f.complete(f.draft);
  assert.equal(f.controller.state.canUndo, false);
  assert.deepEqual(f.writes, []);
});

test("failed improvement preserves the earlier successful undo entry", async () => {
  const f = fixture();
  await f.complete();
  f.next();
  await f.complete("");
  assert.equal(f.controller.state.canUndo, true);
  f.controller.undo();
  assert.equal(f.draft, "bunu duzelt");
});

for (const [language, empty, failed] of [
  ["en", "Write a draft first.", "The model returned an empty response; your draft is unchanged."],
  ["tr", "Önce bir taslak yazın.", "Model boş yanıt verdi; taslak korunuyor."],
] as const) {
  test(`validation and rewrite failures use the selected UI language: ${language}`, async () => {
    const blank = fixture("", language);
    await blank.controller.run();
    assert.deepEqual(blank.notices, [empty]);
    const f = fixture("bunu duzelt", language);
    await f.complete("");
    assert.deepEqual(f.notices, [failed]);
    assert.equal(f.draft, "bunu duzelt");
  });
}

test("changing UI language during inference localizes the eventual error without translating the draft", async () => {
  const f = fixture();
  const run = f.controller.run();
  f.language = "tr";
  f.response.resolve("");
  await run;
  assert.deepEqual(f.notices, ["Model boş yanıt verdi; taslak korunuyor."]);
  assert.equal(f.draft, "bunu duzelt");
  assert.deepEqual(f.writes, []);
});
