# OMP Prompt Bar

Tern-native prompt editing controls (**Undo** + **Improve**) right above the OMP composer. Supports OMP **19.8.x**, starting at **19.8.12**.

[Türkçe açıklama aşağıdadır](#türkçe)

![OMP Prompt Bar in Tern: improve a draft, then undo the change.](./assets/omp-prompt-bar.gif)

## Install from GitHub

The first release is being prepared for `thrashxr/omp-prompt-bar`. Once the repository and `v0.1.0` tag are published, install it with:

```sh
omp plugin install "github:thrashxr/omp-prompt-bar#v0.1.0"
```

Restart OMP after installation. npm publication and a marketplace catalog are not required. `private: true` prevents accidental npm publication; it does not prevent GitHub installation.

### Compatibility and limitations

- Supports OMP **19.8.x**, minimum **19.8.12** (`>=19.8.12 <19.9.0`). Development dependencies remain pinned to **19.8.12**; a terminal smoke check was also performed on **19.8.14**. This support range does not mean every patch has been individually tested. New patch releases do not require a plugin release unless an incompatibility needs fixing; **19.9+** support is assessed separately.
- Tern provides the native button group. Outside Tern, OMP uses the terminal fallback.
- Uses your current model/provider and conversation context, potentially consuming paid usage. It requests no tools and never sends the draft as a chat message automatically.
- **Plain-text drafts only:** attachments and rich chips cannot be round-tripped safely. Known reference formats are rejected, but detection is not exhaustive.
- The model is instructed to retain meaning and language. Protected code, paths, URLs and numbers are checked, but semantic fidelity and prompt-injection resistance are not guaranteed. Review the result before sending.
- Remote Tern language settings are not forwarded by the current protocol; language detection reads the local Tern configuration.

## Try it

Start OMP in Tern with the path to `src/index.ts` (does not change your working directory):

```sh
omp --no-extensions -e "/path/to/omp-prompt-bar/src/index.ts"
```

Remove `--no-extensions` to run it alongside your existing extensions. Restart OMP after source changes.

To enable it permanently, run `omp plugin link .` inside the repository folder and restart OMP.

## Usage

A compact, right-aligned button group appears above the composer: **Undo** (rewind icon) and **Improve**.

1. Write a **plain-text** draft and click **Improve** to polish spelling, grammar, and clarity. The extension checks protected code blocks, inline code, file paths, URLs, and numbers before applying a result.
2. On first use, a confirmation prompt explains data sharing and plain-text limits. The improved result is applied directly to the composer if your draft has not changed in the meantime.
3. **Undo** stays disabled until an improvement is applied, then restores the exact previous draft in one click.
4. Review the result and send it yourself—the extension never auto-sends messages or runs tools.

Shortcuts: `Ctrl+Alt+Shift+I` to improve, `Ctrl+Alt+Shift+U` to undo. Run `/prompt-bar` for inline help.

## UI Language

- Inside Tern, the bar follows the `language` setting in `<Tern config dir>/settings.json` live (no restart needed). `TERN_CONFIG_DIR` takes precedence; otherwise platform defaults apply.
- Outside Tern, it defaults to English to match OMP **19.8.12**.
- Built-in catalogs include English and Turkish (`en`, `tr`, plus regional tags like `en-US`, `tr-TR`). UI language selection does not translate the draft; the model is instructed to preserve its original language.

## Development

Requires Node.js 22.18+ and npm.

```sh
npm ci --ignore-scripts
npm run check
npm test
```

## Releases

GitHub Actions checks pull requests and pushes to `main` on Windows and Linux with Node.js 22 and 24. Pushing a `v*` tag runs the same checks, verifies that the tag matches `package.json`, and creates a GitHub **prerelease** using [CHANGELOG.md](./CHANGELOG.md). It does not publish to npm.

Before tagging, complete a visual smoke check in Tern: spacing and right alignment, initially disabled Undo, Improve then Undo, and live English/Turkish language switching. The native Tern surface has not yet been visually verified in the release preparation checks.

For the first release, publish the repository as `thrashxr/omp-prompt-bar`, commit the release files, and push `main`. After CI and the Tern smoke check pass, push the `v0.1.0` tag. The installation command above only becomes usable after publication.

The existing license is **source-available, not OSI-approved open source**. GitHub publication does not change its terms.

## License

Licensed under the [MIT + No Capture License (MITNC-1.1)](./LICENSE) (`LicenseRef-MITNC-1.1`).

---

## Türkçe

Tern + OMP için yerel taslak düzenleme çubuğu. OMP **19.8.x**, minimum **19.8.12** desteklenir.

### GitHub üzerinden kurulum

İlk sürüm `thrashxr/omp-prompt-bar` için hazırlanıyor. Depo ve `v0.1.0` etiketi yayımlandıktan sonra:

```sh
omp plugin install "github:thrashxr/omp-prompt-bar#v0.1.0"
```

Kurulumdan sonra OMP'yi yeniden başlatın. npm yayını veya marketplace kataloğu gerekmez. `private: true` yalnızca yanlışlıkla npm'e yayınlamayı engeller; GitHub kurulumunu engellemez.

Destek aralığı `>=19.8.12 <19.9.0` olarak tanımlıdır. Geliştirme bağımlılıkları **19.8.12** sürümüne sabittir; **19.8.14** üzerinde terminal açılış kontrolü de yapılmıştır. Bu destek kapsamı, her patch sürümünün ayrı ayrı test edildiği anlamına gelmez. Uyumsuzluk olmadıkça yeni OMP patch sürümleri için eklenti güncellemesi gerekmez; **19.9 ve sonrası** ayrıca değerlendirilir. Tern dışında terminal görünümü kullanılır.

### Deneme

Tern'de OMP'yi uzantının tam yoluyla başlatın (çalışma klasörünüzü değiştirmez):

```sh
omp --no-extensions -e "/path/to/omp-prompt-bar/src/index.ts"
```

Bu komut diğer uzantıları yalnızca o çalıştırmada kapatır; mevcut ayarlarınızı değiştirmez. Normal uzantılarınızla birlikte denemek için `--no-extensions` seçeneğini kaldırın. Kaynak değişikliklerinden sonra OMP'yi yeniden başlatın.

Kalıcı olarak etkinleştirmek isterseniz proje klasöründe `omp plugin link .` çalıştırın ve OMP'yi yeniden başlatın.

### Kullanım

Mesaj kutusunun hemen üstünde, sağa hizalı küçük bir düğme grubu bulunur: **Geri al ikonu** ve **Geliştir**. Geri al ikonunun üzerine gelindiğinde işlev adı görünür; erişilebilir adı da arayüz dilini izler.

1. **Düz metin** taslağınızı yazıp **Geliştir** seçin. Yazım, dil bilgisi ve anlatım birlikte iyileştirilir.
2. İlk kullanımda veri paylaşımı ve düz metin sınırı için onay istenir. Sonuç, taslak hâlâ aynıysa doğrudan mesaj kutusuna uygulanır; ayrı inceleme ekranı açılmaz.
3. **Geri al**, uygulanmış değişiklik yokken pasif ve tıklanamazdır. Başarılı değişiklikten sonra etkinleşir; önceki metni geri getirir. İşlem sürerken veya sonradan elle yazdığınız metin duruyorken pasiftir.
4. Sonucu kontrol edip kendiniz gönderin. Eklenti mesaj göndermez.

Kısayollar: `Ctrl+Alt+Shift+I` geliştir, `Ctrl+Alt+Shift+U` geri al. `/prompt-bar` kullanım bilgisini gösterir.

### Arayüz dili

- Tern içinde çubuk, `<Tern yapılandırma klasörü>/settings.json` dosyasındaki `language` ayarını izler. Dil değişimi yeniden başlatmadan düğmelere, yardım metnine, onaya ve eklentinin hata/bildirimlerine uygulanır. Dosya salt okunur kullanılır; ayarlarınız değiştirilmez.
- `TERN_CONFIG_DIR` önceliklidir; aksi hâlde Tern'in Windows/macOS/Linux yapılandırma yolu kullanılır. Dil otomatikse veya belirtilmemişse sistem dili esas alınır.
- Tern dışında OMP **19.8.12** arayüzü gibi İngilizce kullanılır; bu sürüm ayrı bir OMP arayüz dili ayarı sunmuyor.
- Kataloglar Türkçe ve İngilizce içerir. Bölgesel etiketler (`tr-TR`, `en-US`) desteklenir; diğer dillerde İngilizceye dönülür. Arayüz dili seçimi taslağı çevirmez; modele taslağın dilini koruması talimatı verilir.
- Tern dili mevcut protokolde OMP'ye iletilmediği için bu sürüm yerel Tern ayarını okur. SSH/uzak istemcinin ayrı dil ayarı bu bağlantıyla alınamaz.

### Sınırlar ve güvenlik

- Mevcut model/sağlayıcı ve **konuşma bağlamı** kullanılır; yalnızca taslağı gönderen bağımsız bir servis değildir. Ücret/kota tüketebilir. Ayrı API anahtarı eklenmez. Cursor gibi araçsız çağrıyı desteklemeyen taşıyıcılarda hata gösterilir; başka sağlayıcıya geçilmez.
- Bu sürüm **ek veya çip içeren taslaklar için değildir**. OMP'nin metin API'si görüntü, dosya/kişi/model ve gizli bilgi çiplerini kayıpsız okuyup yazmıyor. Bilinen referans biçimleri engellenir; algılama eksiksiz değildir. İlk onayı yalnızca düz metin taslaklarıyla kullanacaksanız verin.
- Araç çalıştırılmaz ve otomatik mesaj gönderilmez. Geçerli sonuç doğrudan taslağa uygulanır. Taslak işlem sırasında değişirse sonuç uygulanmaz; yeni metinle yeniden Geliştir seçebilirsiniz.
- Kod blokları, satır içi kod, sayılar, bağlantılar ve yollar için koruma denetimi vardır; anlamı koruma veya prompt injection'a mutlak direnç garantisi değildir. Model çıktısını inceleyin.
- 120 saniyelik zaman aşımı, mesaj gönderme ve oturum değişimi eski sonuçları geçersiz kılar. İşlem sürerken Geliştir pasiftir. Sonuçlar oturum dosyasına eklenti tarafından kaydedilmez; OMP kullanım kaydını tutabilir.
- Çubuk yalnızca iki düğmeden oluşur; bağlam/kota göstergesi yoktur. Düğmeler OMP'nin `aboveEditor` alanındadır; Tern'in gönder/mikrofon kontrolleri değiştirilmez.

### Modüller

- `src/index.ts`: OMP yaşam döngüsü ve kullanıcı işlemleri.
- `src/core/controller.ts`: doğrudan taslak güncelleme, iptal ve güvenli geri alma.
- `src/rewrite/`: düzenleme talimatları ve çıktı denetimleri.
- `src/omp/rewrite.ts`: araçsız, iptal edilebilir model çağrısı.
- `src/ui/bar.tsx`: Tern'in yerel olarak çizdiği reaktif düğmeler ve tema uyumlu stil.
- `src/i18n/`: ana uygulamaya göre dil seçimi, canlı ayar takibi ve tip güvenli çeviri katalogları.

### Geliştirme

Node.js 22.18+ ve npm gerekir. Çalıştırmak için OMP yeterlidir; geliştirme bağımlılıkları OMP'nin kendi kopyası yerine yüklenmez.

```sh
npm ci --ignore-scripts
npm run check
npm test
```

### Lisans

[MIT + No Capture License (MITNC-1.1)](./LICENSE) (`LicenseRef-MITNC-1.1`) ile lisanslanmıştır.
