# Tanılama ve günlük

Sürüm 1.0.0 · Son güncelleme: 15 Aralık 2026

Kadraj'ın tanılaması **yerel-first**'tir: günlük yalnızca kullanıcının
bilgisayarında, proje kökündeki `logs/` klasöründe tutulur. Telemetri,
uzak günlük toplama, otomatik çökme gönderimi yoktur. Destek için gereken
dosya, kullanıcı **kendisi** “Dosyaya kaydet” düğmesine bastığında üretilir.

Kapı: `npm run check:diagnostics` → `tools/check-diagnostics.mjs`.

## 1. Tek yazma kaynağı

Rust'ta günlük yazan tek yol `src-tauri/src/diagnostics.rs` →
`diagnostics::record(root, level, scope, message)` çağrısıdır. `println!`,
`eprintln!` ve `dbg!` yasaktır; kapı bunları bulgu sayar. Böylece:

- Her satır aynı NDJSON biçiminde (`{"ts":…,"level":…,"scope":…,"message":…}`),
- Aynı maskeleme kuralından geçer,
- Aynı döndürme politikasına tabidir.

Arayüzde `console.error` yalnızca `studio/src/components/ErrorBoundary.tsx`
içinde kullanılabilir; diğer tüm hata metinleri `toMessage()` ile kullanıcıya
gösterilir ve günlüğe Rust tarafında yazılır. Kullanıcıya gösterilen cümle ile
günlüğe yazılan teknik ayrıntı ayrı tutulur: kullanıcı “Render başlatılamadı”
görür, günlük aynı olayı kapsam + ayrıntı ile taşır.

## 2. Seviye ve kapsam sözleşmesi

| Seviye | Ne zaman |
| --- | --- |
| `info` | Açılış, tamamlanan işlem, kullanıcı eylemi |
| `warn` | Kurtarılan/yeniden denenen durum, isteğe bağlı araç eksik |
| `error` | İşlem başarısız; kullanıcıya dönen hata |

Kapsamlar sabittir ve `record` çağrısında **metin** olarak verilir:
`app`, `render`, `project`, `asset`, `tts`, `whisper`, `repair`.
Serbest metin kapsam kabul edilmez (kapı denetler).

## 3. Maskeleme

Satır yazılmadan önce `redact()` çalışır:

| Girdi | Çıktı |
| --- | --- |
| `C:\Users\ayse\...`, `/Users/ayse/...`, `/home/ayse/...` | `~` |
| `ayse@ornek.com` | `***@***` |
| 32+ karakterlik hex/anahtar dizisi | `<gizli>` |

Maskeleme “en iyi çaba”dır; kullanıcı dosyayı paylaşmadan önce gözden
geçirmelidir. Arayüz bunu modal alt metninde söyler.

## 4. Dosya, boyut ve döndürme

- Etkin dosya: `logs/kadraj.jsonl`
- Üst sınır: **512 KiB** (`MAX_LOG_BYTES`)
- Döndürme: sınır aşılınca `kadraj.1.jsonl` … `kadraj.3.jsonl` (3 yedek,
  `KEEP_LOGS`); en eski dosya düşer. Disk sınırsız büyümez.
- Yazma hatası (disk dolu, izin yok) uygulamayı **durdurmaz**; satır atlanır.
- Bozuk satır okuma sırasında sessizce atlanır; tek bozuk satır kuyruğu bozmaz.
- `logs/` sürüm kontrolüne girmez.

## 5. Arayüz

Ana ekran → **Tanılama** düğmesi:

- Sürüm, satır sayısı, dosya boyutu ve yedek sayısı,
- Son 40 satır (en yeni üstte), seviyeye göre renk,
- **Yenile** ve **Dosyaya kaydet** (klasör seçici; `export_diagnostics`).

Komutlar (`src-tauri/src/lib.rs`):

| Komut | Ne yapar |
| --- | --- |
| `diagnostics_summary` | `summary(root, sürüm)` → yol, boyut, son 200 satır |
| `export_diagnostics` | Seçilen klasöre `kadraj-tanilama-<ms>.json` yazar |

Dışa aktarma dosyası da aynı maskelenmiş satırları taşır; yeni bir veri
toplamaz.

## 6. Sınırlar

1. **Günlük düzeyi yapılandırılamaz.** `info` her zaman açık; 1.1.0'da
   ayar eklenebilir.
2. **Arayüz tarafı satır yazmaz.** React'ten gelen hatalar Rust komutundan
   geçmiyorsa yalnız hata sınırındaki `console.error` ile görünür.
3. **Döndürme yazma anında.** Uygulama kapalıyken büyüyen dosya yoktur;
   birden çok süreç aynı anda yazarsa yarış olabilir (tek pencere varsayımı).
4. **Çökme raporu yerel.** Otomatik gönderim yok; `docs/gizlilik.md` ile
   tutarlı.

## 7. İlgili belgeler

- `docs/kanit/C05-tanilama.md` — önce/sonra ve doğrulama çıktıları.
- `docs/guvenlik.md` — sır taraması ve ağ politikası.
- `docs/kod-sagligi.md` — hata ayıklama çıktısı kuralı.
