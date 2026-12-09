# A/02 — Veri kaybı dayanıklılığı kanıtı

## Ne değişti

- **Atomik yazma + günlük**: `write_spec` önce `.{id}.journal` yazar, geçici
  dosyayı `sync_all` ile diske indirir, sonra `rename` eder. Günlük ancak
  başarılı yerleştirmeden sonra silinir.
- **Açılışta kurtarma**: `recover_pending_writes` açılışta ve proje yüklenirken
  çalışır. Geçerli geçici dosya hedeften yeniyse yerine konur; bozuk ya da
  başka projeye ait dosya terfi etmez, atılır. Her deneme
  `studio-projects/recovery.log` dosyasına yazılır.
- **Süreçler arası kilit**: `{id}.json.lock` ile iki pencere aynı projeye
  eşzamanlı yazamaz; 15 sn'den eski kilit (çökme kalıntısı) devralınır.
- **Sürüm geçmişi**: `list_project_versions` / `restore_project_version`
  komutları `.bak` ve `snapshot-*.json` dosyalarını listeler; Inspector'da
  "Sürüm geçmişi" bölümünden tek tıkla geri yüklenir.
- **Kapanış akışı** (mevcut, korunuyor): `flushProject` bekleyen düzenlemeleri
  boşaltır; kayıt başarısızsa kapanış iptal edilir ve Türkçe uyarı gösterilir.

## Senaryo matrisi ve kanıt

| Senaryo | Nasıl sınandı | Sonuç |
| --- | --- | --- |
| Çökme (kill -9) yazma ortasında | `cokme_sonrasi_yarim_yazma_kurtarilir` | yeni sürüm kurtarıldı |
| Bozuk geçici dosya | `bozuk_gecici_dosya_projeye_terfi_etmez` | eski sürüm korundu, günlüğe "atlandı" |
| Eşzamanlı iki pencere | `eszamanli_yazma_kilidi_diger_pencerede_beklemez_hata_verir` | ikinci yazma kilit alamadı |
| Salt okunur hedef | `son_kayit_salt_okunur_hedefte_korunur` | son kayıt bozulmadı, `.tmp` kalmadı |
| Sürüm listesi + geri yükleme | `surum_gecmisi_listelenir_ve_geri_yuklenir` | `.bak` + anlık görüntü listelendi |
| Disk dolu | Otomatik test yok; `io::Error` mesajı Türkçe yüzeye taşınıyor | **eksik: gerçek disk dolu ekran görüntüsü alınmadı** |

## Kalan adım (10/10 için)

Disk dolu ve fiziksel güç kesintisi yalnızca gerçek donanım/VM ile
kanıtlanabilir. Bu ortamda üretilemedi; `KARAR İSTEĞİ` değil, **ortam kısıtı**
olarak kaydedildi. 1.0.0 için ölçülebilir kalan tek boşluk budur.
