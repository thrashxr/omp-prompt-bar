const en = {
  undo: "Undo",
  improve: "Improve",
  improveAria: "Improve the draft's spelling and clarity",
  group: "Draft editing",
  commandDescription: "Prompt Bar help",
  help: "Write a plain-text draft and choose Improve. The result replaces the draft; no message is sent. Undo is available while the applied text is unchanged. Shortcuts: Ctrl+Alt+Shift+I (improve), Ctrl+Alt+Shift+U (undo).",
  consent: "Editing uses your current model and conversation context and may consume your account's quota. This version is for plain text only: do not use drafts containing attachments, file/person/model chips, or secret chips. The result replaces the draft; no message is sent. Continue?",
  sessionUnavailable: "No active Prompt Bar session.",
  unsupported: "This OMP host does not support temporary model calls.",
  emptyDraft: "Write a draft first.",
  commandDraft: "Command or side-chat drafts are not changed.",
  richDraft: "An attachment/chip reference was found. This version only edits plain-text drafts.",
  draftChanged: "The draft changed during editing and was not overwritten. Choose Improve again.",
  unchanged: "The draft is already identical; nothing changed.",
  rewriteFailed: "Editing failed; your draft is unchanged.",
  undoChanged: "Your later edits are preserved; undo was not applied.",
  emptyReply: "The model returned an empty response; your draft is unchanged.",
  commandReply: "The response became a command; your draft is unchanged.",
  protectedChanged: "The response changed a number, code, link, or path; your draft is unchanged.",
  timeout: "Editing timed out; your draft is unchanged.",
  languageReadFailed: "Prompt Bar could not read Tern's language setting.",
} as const;

export type MessageKey = keyof typeof en;
export type Language = "en" | "tr";
export type Catalog = Readonly<Record<MessageKey, string>>;
export type Translator = (key: MessageKey) => string;

const tr: Catalog = {
  undo: "Geri al",
  improve: "Geliştir",
  improveAria: "Taslağın yazımını ve anlatımını iyileştir",
  group: "Taslak düzenleme",
  commandDescription: "Prompt Bar kullanımı",
  help: "Düz metin taslağınızı yazıp Geliştir seçin. Sonuç doğrudan taslağa uygulanır; mesaj gönderilmez. Geri al, uygulanmış metin hâlâ duruyorsa kullanılabilir. Kısayollar: Ctrl+Alt+Shift+I (geliştir), Ctrl+Alt+Shift+U (geri al).",
  consent: "Düzenleme mevcut model ve konuşma bağlamıyla çalışır; hesabınızın kotasını kullanır. Bu sürüm yalnızca düz metin içindir: ek, dosya/kişi/model çipi veya gizli bilgi çipi içeren taslaklarda kullanmayın. Sonuç doğrudan taslağa uygulanır; mesaj gönderilmez. Devam edilsin mi?",
  sessionUnavailable: "Prompt Bar oturumu açık değil.",
  unsupported: "Bu OMP sunucusu geçici model çağrısını desteklemiyor.",
  emptyDraft: "Önce bir taslak yazın.",
  commandDraft: "Komut veya yan sohbet taslağı değiştirilmedi.",
  richDraft: "Ek/çip işareti bulundu. Bu sürüm yalnızca düz metin taslaklarını düzenler.",
  draftChanged: "İşlem sırasında taslak değişti; üzerine yazılmadı. Yeniden Geliştir seçin.",
  unchanged: "Taslak zaten aynı; değişiklik yapılmadı.",
  rewriteFailed: "Düzenleme başarısız; taslak korunuyor.",
  undoChanged: "Sonradan yazdığınız metin korunuyor; geri alma uygulanmadı.",
  emptyReply: "Model boş yanıt verdi; taslak korunuyor.",
  commandReply: "Yanıt bir komuta dönüştü; taslak korunuyor.",
  protectedChanged: "Yanıt bir sayı, kod, bağlantı veya yolu değiştirdi; taslak korunuyor.",
  timeout: "Düzenleme zaman aşımına uğradı; taslak korunuyor.",
  languageReadFailed: "Prompt Bar, Tern dil ayarını okuyamadı.",
};

export const catalogs: Readonly<Record<Language, Catalog>> = { en, tr };

/** Keep error identity independent of whichever UI language is active when it is shown. */
export class PromptBarError extends Error {
  readonly key: MessageKey;

  constructor(key: MessageKey) {
    super(en[key]);
    this.name = "PromptBarError";
    this.key = key;
  }
}

export function errorMessage(error: unknown, text: Translator): string {
  if (error instanceof PromptBarError) return text(error.key);
  return error instanceof Error ? error.message : text("rewriteFailed");
}
