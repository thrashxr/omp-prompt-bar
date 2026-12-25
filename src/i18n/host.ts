import { watchFile, unwatchFile } from "node:fs";
import { readFile } from "node:fs/promises";
import { posix, win32 } from "node:path";
import type { Language } from "./messages.ts";

export interface LanguageHost {
  insideTern: boolean;
  platform: NodeJS.Platform;
  env: Readonly<Record<string, string | undefined>>;
  home: string;
  systemLocale: string;
}

export interface LanguageSubscription {
  ready: Promise<void>;
  close(): void;
}

/** Tern's documented config directory, not its separate state directory. */
export function ternSettingsPath(host: LanguageHost): string {
  const { env, home, platform } = host;
  const path = platform === "win32" ? win32 : posix;
  let directory = env.TERN_CONFIG_DIR;
  if (!directory) {
    if (platform === "win32") directory = path.join(env.APPDATA || path.join(home, "AppData", "Roaming"), "Tern");
    else if (platform === "darwin") directory = path.join(home, "Library", "Application Support", "Tern");
    else directory = path.join(env.XDG_CONFIG_HOME || path.join(home, ".config"), "tern");
  }
  return path.join(directory, "settings.json");
}

export function languageFromSettings(settings: unknown, systemLocale: string): Language {
  const configured = settings !== null && typeof settings === "object" && "language" in settings
    ? settings.language : undefined;
  const preference = typeof configured === "string" ? configured.trim() : undefined;
  const tag = preference && preference !== "auto" ? preference : systemLocale;
  try {
    return new Intl.Locale(tag.replaceAll("_", "-")).language === "tr" ? "tr" : "en";
  } catch (error) {
    if (error instanceof RangeError) return "en";
    throw error;
  }
}

/** Local Tern settings are watched read-only. OMP 19.8.12's own UI is English. */
export function followHostLanguage(
  host: LanguageHost,
  changed: (language: Language) => void,
  failed: (error: unknown) => void,
): LanguageSubscription {
  if (!host.insideTern) {
    changed("en");
    return { ready: Promise.resolve(), close() {} };
  }
  const file = ternSettingsPath(host);
  let closed = false;
  let pending = false;
  let active: Promise<void> | undefined;
  let last: Language | undefined;

  function refresh(): Promise<void> {
    pending = true;
    if (active) return active;
    active = (async () => {
      while (pending && !closed) {
        pending = false;
        let settings: unknown;
        try {
          settings = JSON.parse(await readFile(file, "utf8"));
        } catch (error) {
          // A partial editor save must not switch the visible language back to English.
          if (error instanceof SyntaxError) continue;
          if (!(error instanceof Error) || !("code" in error) || (error.code !== "ENOENT" && error.code !== "ENOTDIR")) throw error;
        }
        if (closed || pending) continue;
        const next = languageFromSettings(settings, host.systemLocale);
        if (next !== last) {
          last = next;
          changed(next);
        }
      }
    })().finally(() => { active = undefined; });
    return active;
  }

  const listener = () => { void refresh().catch(failed); };
  // File polling survives atomic replacement and also notices a config file created later.
  watchFile(file, { persistent: false, interval: 1000 }, listener);
  return {
    ready: refresh(),
    close() {
      closed = true;
      unwatchFile(file, listener);
    },
  };
}
