import assert from "node:assert/strict";
import { mkdtemp, readFile, rename, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { followHostLanguage, languageFromSettings, ternSettingsPath, type LanguageHost } from "../src/i18n/host.ts";
import { catalogs, errorMessage, PromptBarError, type Language } from "../src/i18n/messages.ts";

function host(directory: string, insideTern = true): LanguageHost {
  return { insideTern, platform: process.platform, env: { TERN_CONFIG_DIR: directory }, home: tmpdir(), systemLocale: "tr-TR" };
}

function waitForLanguageChange(update: Promise<void>): Promise<void> {
  const expired = Promise.withResolvers<void>();
  // The production watcher is intentionally unreferenced; keep this wait alive on Node 22.
  const timeout = setTimeout(() => expired.reject(new Error("Timed out waiting for a language change")), 4000);
  return Promise.race([update, expired.promise]).finally(() => clearTimeout(timeout));
}

test("Tern's explicit language overrides the system; regional tags and automatic language resolve", () => {
  assert.equal(languageFromSettings({ language: "en-US" }, "tr-TR"), "en");
  assert.equal(languageFromSettings({ language: "tr-TR" }, "en-US"), "tr");
  assert.equal(languageFromSettings({ language: "tr_TR" }, "en-US"), "tr");
  assert.equal(languageFromSettings({ language: "auto" }, "tr-TR"), "tr");
  assert.equal(languageFromSettings({ language: " auto " }, "tr-TR"), "tr");
  assert.equal(languageFromSettings({}, "tr-TR"), "tr");
  assert.equal(languageFromSettings(undefined, "tr-TR"), "tr");
  assert.equal(languageFromSettings({ language: 42 }, "tr-TR"), "tr");
  assert.equal(languageFromSettings({ language: "de-DE" }, "tr-TR"), "en");
  assert.equal(languageFromSettings({ language: "bad tag!" }, "tr-TR"), "en");
});

test("Tern config override wins over the documented Windows, macOS and Linux directories", () => {
  const base: LanguageHost = { insideTern: true, platform: "linux", env: {}, home: "/home/user", systemLocale: "en" };
  assert.equal(ternSettingsPath(base), "/home/user/.config/tern/settings.json");
  assert.equal(ternSettingsPath({ ...base, env: { XDG_CONFIG_HOME: "/config" } }), "/config/tern/settings.json");
  assert.equal(ternSettingsPath({ ...base, platform: "darwin", home: "/Users/user" }), "/Users/user/Library/Application Support/Tern/settings.json");
  assert.equal(ternSettingsPath({ ...base, platform: "win32", home: "C:\\Users\\user", env: { APPDATA: "C:\\Roaming" } }), "C:\\Roaming\\Tern\\settings.json");
  assert.equal(ternSettingsPath({ ...base, platform: "win32", home: "C:\\Users\\user" }), "C:\\Users\\user\\AppData\\Roaming\\Tern\\settings.json");
  assert.equal(ternSettingsPath({ ...base, env: { TERN_CONFIG_DIR: "/custom", XDG_CONFIG_HOME: "/ignored" } }), "/custom/settings.json");
});

test("outside Tern, OMP English wins even over Turkish Tern and system settings", async () => {
  const directory = await mkdtemp(join(tmpdir(), "prompt-bar-language-"));
  const changes: Language[] = [];
  try {
    const config = host(directory, false);
    await writeFile(ternSettingsPath(config), JSON.stringify({ language: "tr" }));
    const subscription = followHostLanguage(config, language => changes.push(language), error => assert.fail(String(error)));
    try {
      await subscription.ready;
      assert.deepEqual(changes, ["en"]);
    } finally { subscription.close(); }
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("local Tern language follows atomic settings replacement without changing the file", { timeout: 5000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), "prompt-bar-language-"));
  const config = host(directory);
  const changes: Language[] = [];
  let update = Promise.withResolvers<void>();
  const errors: unknown[] = [];
  await writeFile(ternSettingsPath(config), JSON.stringify({ language: "tr-TR" }));
  const subscription = followHostLanguage(config, language => { changes.push(language); update.resolve(); }, error => errors.push(error));
  try {
    await subscription.ready;
    assert.deepEqual(changes, ["tr"]);
    update = Promise.withResolvers<void>();
    const replacement = join(directory, "replacement.json");
    const contents = JSON.stringify({ language: "en-US", theme: "untouched" });
    await writeFile(replacement, contents);
    await rename(replacement, ternSettingsPath(config));
    await waitForLanguageChange(update.promise);
    assert.deepEqual(changes, ["tr", "en"]);
    assert.equal(await readFile(ternSettingsPath(config), "utf8"), contents);
    assert.deepEqual(errors, []);
  } finally {
    subscription.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("missing Tern settings use automatic language and a later file is detected", { timeout: 5000 }, async () => {
  const directory = await mkdtemp(join(tmpdir(), "prompt-bar-language-"));
  const config = host(directory);
  const changes: Language[] = [];
  let update = Promise.withResolvers<void>();
  const subscription = followHostLanguage(config, language => { changes.push(language); update.resolve(); }, error => assert.fail(String(error)));
  try {
    await subscription.ready;
    assert.deepEqual(changes, ["tr"]);
    update = Promise.withResolvers<void>();
    await writeFile(ternSettingsPath(config), JSON.stringify({ language: "en" }));
    await waitForLanguageChange(update.promise);
    assert.deepEqual(changes, ["tr", "en"]);
  } finally {
    subscription.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("a partially written settings file is ignored rather than changing the UI language", async () => {
  const directory = await mkdtemp(join(tmpdir(), "prompt-bar-language-"));
  const config = host(directory);
  const changes: Language[] = [];
  await writeFile(ternSettingsPath(config), '{"language":');
  const subscription = followHostLanguage(config, language => changes.push(language), error => assert.fail(String(error)));
  try {
    await subscription.ready;
    assert.deepEqual(changes, []);
  } finally {
    subscription.close();
    await rm(directory, { recursive: true, force: true });
  }
});

test("disposing a session suppresses a pending language read", async () => {
  const directory = await mkdtemp(join(tmpdir(), "prompt-bar-language-"));
  const config = host(directory);
  const changes: Language[] = [];
  await writeFile(ternSettingsPath(config), JSON.stringify({ language: "tr" }));
  const subscription = followHostLanguage(config, language => changes.push(language), error => assert.fail(String(error)));
  subscription.close();
  try {
    await subscription.ready;
    assert.deepEqual(changes, []);
  } finally { await rm(directory, { recursive: true, force: true }); }
});

test("owned errors use the display language; provider errors keep their original diagnostic", () => {
  const error = new PromptBarError("timeout");
  assert.equal(errorMessage(error, key => catalogs.en[key]), "Editing timed out; your draft is unchanged.");
  assert.equal(errorMessage(error, key => catalogs.tr[key]), "Düzenleme zaman aşımına uğradı; taslak korunuyor.");
  assert.equal(errorMessage(new Error("provider diagnostic"), key => catalogs.tr[key]), "provider diagnostic");
  assert.equal(errorMessage(undefined, key => catalogs.en[key]), "Editing failed; your draft is unchanged.");
});
