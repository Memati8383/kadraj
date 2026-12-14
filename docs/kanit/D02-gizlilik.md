# D/02 — Gizlilik ve veri politikası

Tarih: 15 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

Durum: **10/10.** Politika yazılı, ürün kararlarıyla uyumlu ve **koddan
doğrulanıyor**: telemetri bağımlılığı, ağ uçları, güncelleme yüzeyi ve belge
ifadeleri `npm run check:privacy` kapısından geçiyor.

## Önce

- “Yerel-first” bir pazarlama cümlesiydi; **hangi verinin nerede tutulduğu,
  ne zaman silindiği ve hangi konağa çıkıldığı** yazılı değildi.
- Kodda yeni bir analitik SDK'sı veya uzak bir uç eklemek hiçbir kapıyı
  kırmıyordu.
- Çökme davranışı belgelenmemişti; kullanıcı rapor gönderilip
  gönderilmediğini bilmiyordu.
- Model indirmenin isteğe bağlı ve hash doğrulamalı olduğu yalnız kodda
  görünüyordu.

## Sonra

### 1. Politika belgesi — `docs/gizlilik.md`

On bölüm: toplama ilkesi (veri türü × toplanır mı × nerede), veri konumları
tablosu, saklama süresi, **verini silme** adımları, ağ kullanımı tablosu
(konak · ne zaman · doğrulama), çökme raporu politikası, üçüncü taraflar ve
lisans, hassas veri, değişiklik süreci.

Ürün kararlarıyla birebir uyumlu:

| Karar (14 Aralık 2026) | Belgedeki karşılığı |
| --- | --- |
| Lisans MIT OR Apache-2.0 | §7 |
| Hibrit dağıtım (GitHub Releases + site) | §5, §7 |
| Güncelleme kullanıcı onaylı | §5, §1 |
| Çökme raporu **yalnız yerel** | §1, §6 |
| Whisper/TTS **isteğe bağlı indirme, hash doğrulamalı** | §1, §5 |

### 2. Kodla doğrulama — `tools/check-privacy.mjs`

| Kural | Bugünkü sonuç |
| --- | --- |
| Telemetri/analitik SDK'sı yok | 34 bağımlılık tarandı · 0 eşleşme |
| Ağ uçları allowlist'te | 2 konak: `nodejs.org` (bağlantı), `www.w3.org` (SVG xmlns) |
| `updater` eklentisi ve `withGlobalTauri` yok | temiz |
| CSP `connect-src` uzak kaynak içermiyor | temiz (yerel IPC/varlık hariç) |
| Politika belgesinin zorunlu ifadeleri | 7/7 |

Allowlist gerekçelidir: `huggingface.co` model indirme, `github.com` yayın
varlıkları, `nodejs.org` tarayıcıda açılan bağlantı, `www.w3.org` yalnız SVG
ad alanı. Test dosyalarındaki sahte adresler ürün yüzeyi sayılmaz.

`tools/check-privacy.test.mjs` **11 test**: yasak paket eşleşmesi (kapsamlı
paket dahil), yanlış pozitif, konak çıkarımı, allowlist, alt alan adı
davranışı, test dosyası istisnası, güncelleme/geniş IPC reddi, yerel IPC
CSP'si, politika ifadeleri, birleşik rapor, gerçek depo + CLI.

### 3. Zincire bağlama

- `npm run verify`: … → güvenlik → tanılama → **gizlilik** → test → kapsam → lint.
- `verify.yml`: `npm run check:privacy` (web işi).
- `check:workflows` → `REQUIRED_GATES`: 21 → **22** kapı.

## Nasıl doğrulandı

```text
node tools/check-privacy.mjs        34 bağımlılık · 2 izinli konak · 0 bulgu
node --test tools/check-privacy.test.mjs        11/11 geçti
node tools/check-workflows.mjs      3 dosya · 13 SHA sabitli action · 0 bulgu
node tools/coverage.mjs             yeni araç %97,42 satır
npm run verify                      yeşil
```

Kanıt: `docs/kanit/D02/privacy.json` (`--json` çıktısı).

## Dürüst sınırlar

1. **Ağ gözlemi yapılmadı.** Kapı statik kaynak taramasıdır; çalışma anında
   paketlenmiş WebView'in tüm isteklerini izlemez. Ağ katmanı izleme 1.1.0
   önerisi.
2. **`npm audit` ve model indirme ağa çıkar.** Bunlar ürün değil, geliştirme
   ve isteğe bağlı indirme akışlarıdır; belgede ayrı satırlarda yazılı.
3. **Güncelleme altyapısı yok** — uygulama bu sürümde güncelleme indirmiyor;
   politika kullanıcı onaylıdır ve bütünlük SHA-256 ile doğrulanır.
4. **Politika hukuki inceleme değildir.** KVKK/GDPR uygunluk iddiası
   taşımıyor; veri sorumlusu kullanıcıdır (yerel uygulama).
