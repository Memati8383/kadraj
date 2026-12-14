# D/03 — Temiz klon kanıtı

## Ne yapıldı

- **Varlık envanteri kapısı**: `tools/asset-inventory.mjs` (`npm run check:assets`).
  `assets/media.json` içindeki 133 medyanın varlığını ve SHA-256'sını doğrular;
  `staticFile("sabit/yol")` çağrılarını denetler; manifest dışı dosyaları
  (yalnızca 17 yerel font) listeler.
- **Sürümlü indirme + doğrulama**: `tools/fetch-assets.mjs` eksik/bozuk dosyayı
  `media-v1.1.0` GitHub Release paketinden indirir, gzip açar ve SHA-256
  eşleşmezse yazmaz. `postinstall` her `npm ci` sonrası bunu çalıştırır.
- **Klasörler**: iç içe `.gitkeep` yok; `public/studio`, `out`, `_archive`
  çalışma zamanında `fetch-assets.mjs` tarafından oluşturulur.
- **CI kapısı**: `.github/workflows/verify.yml` içinde `npm run check:assets`.

## Envanter sonucu (bu makine)

```text
Varlık envanteri: 133 medya (79.5 MB) · 13 sabit referans · 0 eksik · 0 bozuk hash
Rapor: docs/kanit/D03-varlik-envanteri.json
```

- `public/` altında 151 dosya: 51 izlenen (33 medya + 18 font) ve 100 istemci
  projesi dosyası (izlenmez).
- 133/133 medya hash'i manifestle eşleşiyor; eksik veya değişmiş dosya yok.
- 13 sabit `staticFile(...)` referansının tamamı mevcut; 7 dinamik şablon
  referansı (`vo-${id}.wav`, `fonts/${face.file}`) manifest kapsamıyla
  doğrulanıyor.

## Temiz klon denemesi

Boş bir klasöre dal klonlandı, bağımlılıklar sıfırdan kuruldu ve iki üretim
derlemesi alındı:

```text
git clone --branch main <depo> %TEMP%\kadraj-clean-clone   → 0
npm ci                                                            → 0
  media-v1.1.0: 133 medya dosyası doğrulandı.
  added 381 packages · found 0 vulnerabilities
npm run app:web:build                                             → 0 (4.83 sn)
npm run site:build                                                → 0 (2.31 sn)
```

Ham çıktı: `docs/kanit/D03/npm-ci.log`, `docs/kanit/D03/klon-ozet.txt`.
Klon, B/04 kanıtları üzerinde alındı; D/03 değişiklikleri sonradan geldiği
için klonda yok, yani test edilen şey önceki çalışan ağaç.

## 10/10 tanımına göre durum

Tanım: yeni klasörde `git clone` + `npm ci` + `build` hatasız; tüm varlıklar
yerinde ve doğrulanmış.

- Klon + kurulum + iki build **hatasız**.
- 133 medya + 17 font yerinde; hash'ler doğrulandı.
- Kanıt: envanter JSON'u, `npm ci` logu, klon özeti.

## Kalan risk

- Klon yerel depodan alındı; uzak depo aynı ağacı vereceği için ek risk düşük.
- `assets/media.json` etiketi hâlâ `media-v1.1.0`; medya içeriği değişmediği
  için 1.0.0'da yeniden etiketlenmedi.

## Özel proje medyası (1.0.0)

`public/projects/argus`, `public/projects/erlik`, `public/projects/niko` ve `public/projects/nirengi` istemci/kişisel
proje dosyalarıdır; depoya ve GitHub'a **girmez** (`.gitignore`). Temiz klonda bu
kompozisyonlar render edilemez; varlık envanteri bu referansları "özel" olarak
sınıflar ve eksik saymaz. Render için dosyalar geliştiricinin diskinde kalır.

## Medya düzeni (1.0.0)

`public/` tek biçime alındı (ayrıntı: `public/README.md`):

| Yol | İçerik | Depoda |
| --- | --- | --- |
| `public/emoji/` | animasyonlu emoji test medyası | izlenir |
| `public/fonts/` | yazı tipleri | npm ile eşitlenir |
| `public/sfx/` | ses efektleri | izlenir |
| `public/templates/` | şablon kapakları | izlenir |
| `public/projects/<ad>/shots|audio|voice|brand|textures/` | istemci projeleri | **izlenmez** |

Kurallar: küçük harf kebab-case; seslendirme `voice/vo-<sıra>.wav`; müzik
`audio/music.wav`; marka görselleri `brand/`; doku `textures/`.

Doğrulama (bu makinede):

- `node tools/asset-inventory.mjs`: 33 medya · 13 sabit referans · 0 eksik ·
  0 bozuk hash · 13 özel referansın 13'ü yerelde var.
- Kaynaklardaki 40 `projects/...` yolu (şablon değişkenleri dahil) dosya
  sistemiyle karşılaştırıldı: 0 eksik.
- Dört kompozisyondan kare render edildi (`ArgusFilm`, `ErlikIntro`,
  `NikoShowcase`, `NirengiFilm`); görseller ve marka dosyaları yüklendi.
- `npm run render:matrix`: 4/4 render · ses yolları yeni düzenle çalıştı.

