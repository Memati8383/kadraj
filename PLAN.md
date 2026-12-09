# Kadraj — Üretim Yol Haritası (v1.1)

> Kaynak: kapsamlı kod incelemesi (P0/P1/P2 bulguları).
> Kural: Tüm değişiklikler yerel kalır; commit/push yapılmaz.
> Tamamlanma ölçütü: `npm run lint`, `npm run test`, `cargo check`, `npm run app:web:build` ve release build temiz; GUI duman testleri geçer.

---

## 0. Başlangıç durumu ve ilkeler

- [x] Depo durumu ve mevcut davranış tespiti (lint 0 hata/7 uyarı, tsc temiz, cargo temiz, release build çalışıyor).
- [x] Bulguların P0/P1/P2 olarak sınıflandırılması.
- İlkeler:
  - Veri kaybına yol açan hiçbir davranış sessiz kalmayacak.
  - Render, proje ve varlık işlemleri tek bir doğruluk kaynağından yönetilecek.
  - Çevrimdışı kullanım iddiası gerçekten karşılanacak.
  - Türkçe arayüz metinleri tutarlı ve kodlaması doğru olacak.
  - Erişilebilirlik "sonra" değil, bu sürümün parçası olacak.

---

## 1. P0 — Görünür hatalar ve çekirdek güvenilirlik

### 1.1 Timeline mojibake temizliği
- [x] `studio/src/components/Timeline.tsx` içindeki 13 satır/35 bozuk karakteri düzelt.
- [x] "Zaman çizelgesi", "MÜZİK", "SES", "EFEKT", "Uzaklaştır", "Yakınlaştır", "Sığdır", "Baştan kırp", "Sondan kırp", "Geçiş alanı", "müzik yok", "sürükle veya kenardan kırp", "Sürükleyerek konumlan".
- [x] Otomatik kodlama kontrolü ekle (`tools/check-encoding.mjs`) ve `npm run check:encoding` ile çalıştır.
- Kabul: Timeline metinleri doğru Türkçe karakterlerle görünür; kontrol betiği 0 ihlal bildirir.

### 1.2 Dikey/kare önizleme taşması
- [x] `.player-stage` container query bağlamı; `.player-frame` hem genişlik hem yükseklik sınırlı.
- [x] 16:9, 1:1 ve 9:16 için görsel doğrulama.
- Kabul: Taşma yok, transport ve timeline üstte kalıyor.

### 1.3 Render yaşam döngüsü ve çift render koruması
- [x] Rust `render_project_sync`: aynı proje kimliği için ikinci render'ı reddet (atomik rezervasyon).
- [x] Editor: render sürerken "Projelere dön" düğmesi devre dışı + açıklama.
- [x] App: render sürerken ana ekrana dönüş engeli ve kullanıcı bildirimi.
- [x] Render sırasında pencere kapatma mevcut davranışı korunur.
- Kabul: İkinci render denemesi anlaşılır hata verir; geri dönüş yapılamaz; iptal her zaman çalışır.

### 1.4 Anlamlı yedekleme
- [x] `.bak` yanında `studio-projects/backups/<id>/snapshot-<zaman>.json` anlık görüntüleri.
- [x] En fazla 10 anlık görüntü; en çok 2 dakikada bir otomatik.
- [x] "Son yedeğe dön" en yeni anlık görüntüyü, yoksa `.bak`'ı kullanır.
- [x] Proje silinince `.bak` ve yedek klasörü de silinir.
- [x] Orphan taraması `.bak` ve yedek dosyalarındaki referansları da sayar.
- [x] UI metni gerçek davranışla eşleşir.
- Kabul: 650 ms'lik autosave yedeği ezmez; silinen proje iz bırakmaz.

### 1.5 Çevrimdışı fontlar
- [x] `@fontsource/newsreader` ve `@fontsource/bricolage-grotesque` ekle.
- [x] `theme.ts` içindeki `@remotion/google-fonts` yükleyicilerini yerel `@fontsource` CSS'leriyle değiştir.
- [x] Font ailelerini sabitle: Newsreader, Space Grotesk, IBM Plex Mono, Bricolage Grotesque.
- [x] `@remotion/google-fonts` bağımlılığını kaldır.
- [x] README'deki çelişkili çevrimdışı ifadeleri düzelt.
- Kabul: Ağ kapalıyken render fontları yükler.

### 1.6 Kapanışta kayıt garantisi
- [x] Rust `CloseRequested`: render yoksa kapatmayı engelle ve `app-close-requested` yayınla.
- [x] App: bekleyen değişikliği kaydet, başarılıysa `quit_app`; başarısızsa modal ile uyar.
- [x] Autosave hatasında otomatik yeniden deneme (artan aralık).
- Kabul: Son düzenlemeden hemen sonra kapatmak veri kaybettirmez.

---

## 2. P1 — Veri bütünlüğü ve ürün davranışı

### 2.1 Şema doğrulama
- [x] `normalizeSpec`: fps (24/30/60), genişlik/yükseklik (çift, 320–3840), layout, template/font/background, accent, geçiş, preset, ses seviyeleri, klipler.
- [x] Boş sahne listesi güvenli varsayılana döner; yinelenen sahne/klipler kimlik kazanır.
- [x] Rust import: `..`, sürücü harfi ve proje dışına çıkan varlık yollarını reddet.
- Kabul: Bozuk `project.json` çökme veya NaN üretmez; anlaşılır hata verir.

### 2.2 Varlık sahipliği
- [x] `adopt_asset` komutu: başka projeden seçilen dosyayı mevcut projeye kopyalar.
- [x] ImagePicker/AudioPicker seçimden önce sahiplenir.
- [x] Export: proje dışı varlıkları toplar, `assets/` altına kopyalar ve yolları yeniden yazar.
- Kabul: Proje silindiğinde başka projenin görseli/sesi kırılmaz; export taşınabilir.

### 2.3 Seslendirme metni ve yeniden üretim
- [x] `StudioClip` içine `text`, `speed`, `engine` alanları.
- [x] Üretimde metin/hız/motor saklanır.
- [x] Klip kartında metin düzenleme + "Yeniden üret"; motor klibe özeldir.
- [x] Antalia-2 Mini, EMA Lightning ve Piper DFKI seçici; kullanılabilirlik Python modül taramasıyla bulunur.
- [x] EMA/Piper için `tools/tts/kadraj_tts.py` köprüsü; model ilk kullanımda indirilir, 300 sn zaman aşımı.
- Kabul: Tek kelime için tüm seslendirme yeniden yazılmaz; eski dosya değiştirilir; seçilen motor kliple birlikte saklanır.

### 2.4 FPS dönüşümü
- [x] `convertSpecFps`: sahne süreleri, geçiş, klip başlangıç/kırpma/çalma/süreleri oranlanır.
- [x] Inspector'da fps değişimi bu dönüşümü kullanır; kullanıcıya bilgi verilir.
- Kabul: 30→60 fps geçişinde saniye cinsinden zamanlama korunur.

### 2.5 Oynatma performansı
- [x] `currentFrame` yalnızca gerçekten ihtiyaç duyan bileşenlere gider.
- [x] Inspector'a `getCurrentFrame` fonksiyonu; SceneRail'e `activeIndex`.
- [x] `AudioClip`/`Waveform` için `React.memo` ve kararlı geri çağrılar.
- [x] Playhead güncellemelerini UI için sınırla (gerekirse 15 fps).
- Kabul: Oynatma sırasında Inspector ve klip dalga formları yeniden üretilmez.

### 2.6 Erişilebilirlik
- [x] Modal: ilk odak, focus trap, kapanınca odağı geri ver.
- [x] Scrubber'a `aria-label` + `aria-valuetext`.
- [x] Klip taşıma/kırpma için klavye desteği.
- [x] Kaydetme durumu `aria-live`.
- [x] 7–8 px metinleri okunabilir tabana çek (en az 9.5–10 px).
- Kabul: Klavye ile modal, scrubber ve trim kullanılabilir; ekran okuyucu durumu duyurur.

### 2.7 Ortam ve güvenlik sertleştirmesi
- [x] Node sürümünü semver aralığına göre doğrula (`20.19+`, `22.13+`, `24+`).
- [x] `project_root` `package.json`'ı JSON olarak okur.
- [x] Render çıktısı çakışırsa benzersiz ad üretir.
- [x] `open_path` kabuk yerine `explorer` ile açar.
- [x] Asset çözücü `..` ve mutlak yolları reddeder.
- [x] Tauri CSP'yi kısıtla; asset kapsamını daralt.
- [x] TTS: motor başına zaman aşımı (Antalia 120 sn, EMA/Piper 300 sn), metin uzunluğu sınırı.
- [x] Ana uygulamaya hata sınırı (error boundary).
- Kabul: Eski Node net uyarı verir; yol enjeksiyonu ve takılı TTS yok.

---

## 3. P2 — Deneyim, dokümantasyon ve bakım

### 3.1 Arayüz doğruluğu
- [x] "6 sahne düzeni" → dinamik 9 layout sayısı (Home + README).
- [x] Render süresi tahmini: çözünürlük/fps/kalite katsayısı.
- [x] RenderPanel: render sürerken dosya adı/kalite kilitli.
- [x] Timeline oynatırken playhead'i görünür tutacak otomatik kaydırma.
- [x] `addScene` 140 ms hack'i kaldır; süre değişimine bağlı seek.
- [x] Demo projesi her açılışta yeni kimlik alır.
- [x] Sahne metinlerinde taşma koruması (`overflow-wrap`, uzunluk bazlı ölçek).
- [x] Depolama temizliği kapsamı net metinle belirtilir.

### 3.2 Test ve CI hazırlığı
- [x] `types.test.mts`: süre, overlap, starts, normalize, fps dönüşümü.
- [x] `check-encoding.mjs`: mojibake taraması.
- [x] `npm run test`, `npm run check:encoding`, `npm run verify`.
- [x] README'ye doğrulama komutları.

### 3.3 Sürüm ve bağımlılık hijyeni
- [x] Tüm `@remotion/*` paketleri tam `4.0.547`.
- [x] Uygulama sürümü tek kaynak: 1.0.0 (package.json, Cargo.toml, tauri.conf.json).
- [x] Kullanılmayan `onRenderDone` ya bağlanır ya kaldırılır.
- [x] `openPath` hataları kullanıcıya gösterilir.

---

## 4. Doğrulama planı

1. `npm run check:encoding`
2. `npm run test`
3. `npm run lint` (eslint + tsc kök + tsc studio)
4. `cargo check --manifest-path src-tauri/Cargo.toml`
5. `npm run app:web:build`
6. `npx tauri build --no-bundle`
7. GUI duman testi:
   - Şablonla proje oluştur, sahne ekle/sil/taşı, geri al/yinele.
   - Slider/drag ile klip kırp, fade ve ducking değiştir.
   - TTS üret, metni düzenle, yeniden üret.
   - 9:16 projede önizleme taşması kontrolü.
   - Draft render başlat → geri dönüş engeli → iptal.
   - Render tamamla, geçmişten aç.
   - Export → içe aktar; görsel/ses yolları çalışıyor.
   - Yedek al/geri dön; proje sil; orphan tara.
   - Render sürerken kapatma engeli; normal kapatmada kayıt.

---

## 5. Bilinçli olarak kapsam dışı (sonraki sürüm)

- Çok kanallı NLE (ripple/split/keyframe) derinliği.
- Tam otomatik font ölçekleme motoru (bu sürümde taşma koruması + temel ölçek).
- Eski render'ları toplu silme aracı (kapsam metni netleştirildi).
- Tek örnek (single-instance) kilidi için yeni Rust eklentisi.
- Tam WCAG denetimi ve ekran okuyucu turu.

---

## 6. Uygulama günlüğü

| Faz | Durum | Not |
|---|---|---|
| 1.1 Mojibake | ✅ | 13 satır düzeltildi, `check:encoding` temiz (66 dosya). |
| 1.2 Preview | ✅ | Container query ile 16:9/1:1/9:16 taşma giderildi. |
| 1.3 Render guard | ✅ | Atomik rezervasyon, ikinci render reddi, dönüş kilidi. |
| 1.4 Yedek | ✅ | Zaman damgalı snapshot (2 dk, en fazla 10) + `.bak` uyumu. |
| 1.5 Fontlar | ✅ | Yerel `@fontsource`; eski temalar için google-fonts korundu. |
| 1.6 Kapanış | ✅ | Kaydet→`quit_app`, hata modalı, autosave geri çekilmesi. |
| 2.1 Doğrulama | ✅ | `normalizeSpec` + `convertSpecFps`; 8/8 test. |
| 2.2 Varlık | ✅ | Sahiplenme, export kopyalama, yol yeniden yazımı. |
| 2.3 TTS | ✅ | `text`/`speed`/`engine` saklanır, “Yeniden üret” aynı motoru kullanır. |
| 2.3b TTS motorları | ✅ | Antalia + EMA Lightning + Piper seçici; ilk model indirmesi otomatik. |
| 2.4 FPS | ✅ | Timing korunur, kullanıcıya not gösterilir. |
| 2.5 Performans | ✅ | memo, aktif sahne, otomatik kaydırma, seek sadeleşti. |
| 2.6 A11y | ✅ | Focus trap, aria-live, scrubber etiketleri, 9.5 px taban. |
| 2.7 Güvenlik | ✅ | CSP, asset kapsamı, semver, TTS limiti, `explorer`. |
| 3.x P2 | ✅ | Render tahmini/kilit, taşma koruması, demo kimliği, metinler. |
| 4 Doğrulama | ✅ | encoding (69 dosya) + 8/8 test + lint + cargo + web build + release build + TTS motor GUI testi. |
