# public/ — medya düzeni

Bu klasör Remotion'un `public/` köküdür; dosyalar `staticFile()` ile çağrılır.
Düzen ve adlandırma tek biçimdedir, böylece yeni bir sahne eklerken yolu tahmin
etmek gerekmez.

## Ağaç

```
public/
├── emoji/        animasyonlu emoji test medyası (<ad>-0.5x.mp4|.webm)
├── fonts/        yazı tipleri (git dışı; `npm run sync:fonts` eşitler)
├── sfx/          ses efektleri (düz dosya adı, kebab-case)
├── templates/    şablon kapakları (şablon kimliğiyle aynı ad)
└── projects/     istemci/kişisel projeler (git dışı, yalnız yerelde)
    └── <proje>/
        ├── shots/    ekran görüntüleri ve görseller
        ├── audio/    müzik ve efektler (music.wav, riser.wav, ...)
        ├── voice/    seslendirme (vo-01.wav, vo-01-intro.wav)
        ├── brand/    logo, simge, marka görselleri
        └── textures/ doku ve bindirme görselleri (grain.png)
```

## Adlandırma kuralları

- Klasör ve dosya adları **küçük harf, kebab-case**; Türkçe karakter yok.
  (`seslendirme-01.wav` değil `vo-01.wav`, `ErlikMark.png` değil `mark.png`.)
- Seslendirme her projede `voice/vo-<sıra>.wav`; sıra iki haneli (`vo-01`).
  Sahneye bağlıysa sonuna kısa bir etiket eklenir (`vo-03-theme.wav`).
- Müzik dosyası her projede `audio/music.wav`; efektler işleviyle adlandırılır
  (`riser.wav`, `whoosh.wav`, `click.wav`).
- Ekran görüntüleri `shots/` altında sahne sırasına göre numaralanır
  (`01-devices.webp`, `02-dashboard.webp`) ya da ekran adıyla
  (`login-dark.png`, `login-light.png`).
- Marka görselleri `brand/` altında (`mark.png`, `app-icon-256.png`).
- Yeni bir yol eklerken `src/videos/<proje>/` içindeki `staticFile()` çağrısını
  ve gerekirse `assets/media.json` kaydını birlikte güncelle.

## Depo politikası

- `emoji/`, `fonts/`, `sfx/`, `templates/` depoda izlenir (lisansı `REUSE.toml`
  ve `CREDITS.md` içinde).
- `projects/` **depoya ve GitHub'a girmez** (`.gitignore`); istemci projelerinin
  görselleri ve sesleri yalnız geliştiricinin diskinde kalır. Temiz bir klonda bu
  kompozisyonlar render edilemez — bilinçli sınır.
- `tools/private-media.mjs` özel medya öneklerinin tek kaynağıdır; varlık
  envanteri (`node tools/asset-inventory.mjs`) bu yolları "özel" sayar ve eksik
  dosya diye bildirmez.
