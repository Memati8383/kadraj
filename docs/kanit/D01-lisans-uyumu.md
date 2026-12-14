# D/01 — Lisans ve uyum kanıtı

Tarih: 14 Aralık 2026 · Sürüm 1.0.0 · Dal `main`

## Ürün kararları (14 Aralık 2026)

| Konu | Karar |
| --- | --- |
| Lisans modeli | Açık kaynak — **MIT OR Apache-2.0** (çift lisans, kullanıcı seçer) |
| Dağıtım kanalı | Hibrit: GitHub Releases + tanıtım sitesi indirme bağlantıları |
| Otomatik güncelleme | Kullanıcı onaylı |
| Çökme raporu | Yalnız yerel dosya |
| Model paketleri | Yalnız isteğe bağlı indirme (hash doğrulamalı) |

## Önce

- Kök `LICENSE` "Kaynağı Görülebilir Özel Lisans" idi; açık kaynak değildi.
- `package.json` lisansı `SEE LICENSE IN LICENSE`, `Cargo.toml` lisans alanı yoktu.
- `README.md` ve `CREDITS.md` özel lisansı tarif ediyordu.
- REUSE lint: 430 dosyanın yalnızca 1'inde telif, 0'ında lisans bilgisi vardı;
  sürüm 3.3 uyumu sağlanmıyordu.

## Sonra

- Kök `LICENSE` çift lisans özetine dönüştü; tam metinler `LICENSES/`
  altında: `MIT.txt`, `Apache-2.0.txt`, `OFL-1.1.txt`, `CC-BY-4.0.txt`,
  `CC0-1.0.txt`.
- `REUSE.toml` tüm izlenen dosyaları kapsar:
  - depo kodu, belge, site, araç ve demo medya: `MIT OR Apache-2.0`
  - fontlar (`assets/fonts`, `site/fonts`): `OFL-1.1`
  - animasyonlu emoji (`public/emoji/*-0.5x.*`): `CC-BY-4.0` (Google Noto Emoji)
  - Remotion SFX ve sentezlenmiş CC0 sesler: `CC0-1.0`
- `package.json`, `package-lock.json` ve `src-tauri/Cargo.toml` lisansı
  `MIT OR Apache-2.0`.
- `README.md` ve `CREDITS.md` yeni lisansı ve üçüncü taraf sınırını açıklar.
- `npm run check:reuse` (`python -m reuse lint`) ve CI `verify.yml` içinde
  `pipx run reuse lint` adımı eklendi.
- Remotion License, üçüncü taraf bileşen lisansları ve medya atıfları
  değişmedi; `CREDITS.md` bu sınırı korur.

## Kanıt

```text
$ reuse lint
# SUMMARY

* Bad licenses: 0
* Deprecated licenses: 0
* Licenses without file extension: 0
* Missing licenses: 0
* Unused licenses: 0
* Used licenses: Apache-2.0, CC-BY-4.0, CC0-1.0, MIT, OFL-1.1
* Read errors: 0
* Invalid SPDX License Expressions: 0
* Files with copyright information: 430 / 430
* Files with license information: 430 / 430

Congratulations! Your project is compliant with version 3.3 of the REUSE Specification :-)
```

Araç: `reuse` 6.3.0 (PyPI).

## Doğrulama

- `npm run check:encoding` — temiz.
- `npm run verify` — 77 test, lint ve iki typecheck temiz.
- `python -m reuse lint` — 430/430 dosya, REUSE 3.3 uyumlu.
- `npm run check:site` — site yapısal kontrolü temiz.
- `cargo check` / `cargo test` — `Cargo.toml` lisans alanı değişikliği
  derlemeyi etkilemez; ayrıntılı sonuç son doğrulama turunda.

## Kalan risk

- Lisans metni seçimi kullanıcı kararıdır; MIT ile Apache-2.0 arasındaki
  seçim kullanıcıya bırakılmıştır (çift lisans). Tek lisans istenirse
  `REUSE.toml` ve `package.json` tek ifadeye daraltılmalıdır.
- Remotion, şirket kullanımında ayrı lisans gerektirir; MIT/Apache-2.0
  yalnızca Kadraj kaynak kodunu kapsar, Remotion kullanım hakkı vermez.
- Hibrit dağıtımın yayın adımları (GitHub Releases + site sürüm notu) kuruldu;
  `v1.0.0` yayımlandı ve indirme uyarısı yayımlanmış paketle gözlendi
  (`docs/kanit/B05/smartscreen.md`). Kurulum/kaldırma Windows Sandbox'ta
  otomatik sınanır (`npm run sandbox:test`). Paketler kod imzasız yayımlanır.
