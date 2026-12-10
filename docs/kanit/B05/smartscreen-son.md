# B/05 — indirme uyarısı (SmartScreen / MotW) otomatik gözlemi

Tarih: 2026-12-15 09:15 UTC · Uyarı: **görüldü** · Süre: 0 dk 24 sn

Komut: `npm run sandbox:smartscreen` — Windows Sandbox içinde sürüm URL'sinden
gerçek HTTPS indirme yapar, SHA-256 özetini `checksums.txt` ile karşılaştırır,
indirme işaretini (Mark of the Web) doğrular ve kurulumu etkileşimli başlatıp
SmartScreen uyarısını arar. Sonuç bu dosyaya yazılır.

| Bilgi | Değer |
| --- | --- |
| Sürüm etiketi | `v1.0.0` |
| İndirme adresi | https://github.com/Memati8383/kadraj/releases/download/v1.0.0/Kadraj_1.0.0_x64-setup.exe |
| Paket | `Kadraj_1.0.0_x64-setup.exe` |
| Boyut | 61.4 MB |
| SHA-256 | `e2bfbe2b32f06a0e00743a79f6d35ce9999d9167fede195202e2d0f82b599702` |
| checksums.txt satırı | `e2bfbe2b32f06a0e00743a79f6d35ce9999d9167fede195202e2d0f82b599702  Kadraj_1.0.0_x64-setup.exe` |
| İndirme işareti | açıkça yazıldı (ZoneId=3) |
| Explorer SmartScreenEnabled | ? |
| SmartScreen ilke (politika) | ? |
| Misafir işletim sistemi | Microsoft Windows 11 Enterprise · build 10.0.26100.0 · ui tr-TR |
| Uyarı penceresi | explorer · "" |
| "Ek bilgi" tıklaması | invoke |
| Uyarı sonrası "Çalıştır" tıklaması | runanyway: invoke=invoke |
| Kurulum penceresi | görülmedi |

| Adım | Sonuç | Ayrıntı | Süre |
| --- | --- | --- | --- |
| Paket surum URL'sinden indirildi | ✅ | 61,4 MB, 12 sn | 11866 ms |
| SHA-256 ozeti checksums.txt ile ayni | ✅ | eslesti: e2bfbe2b32f06a0e00743a79f6d35ce9999d9167fede195202e2d0f82b599702 | 623 ms |
| Indirme isareti (Zone.Identifier) mevcut | ✅ | [12:14:59] motw (explicit): [ZoneTransfer]; ZoneId=3; HostUrl=https://github.com/Memati8383/kadraj/releases/download/v1.0.0/Kadraj_1.0.0_x64-setup.exe; ReferrerUrl=https://github.com/Memati8383/kadraj/releases/download/v1.0.0/Kadraj_1.0.0_x64-setup.exe explicit / [ZoneTransfer]; ZoneId=3; HostUrl=https://github.com/Memati8383/kadraj/releases/download/v1.0.0/Kadraj_1.0.0_x64-setup.exe; ReferrerUrl=https://github.com/Memati8383/kadraj/releases/download/v1.0.0/Kadraj_1.0.0_x64-setup.exe | 57 ms |
| Guvenlik uyarisi ayarlari okundu | ✅ | AppHost= Explorer= Policy= SaveZoneInformation= | 41 ms |
| Kurulum etkilesimli baslatildi | ✅ | kabuk uzerinden: Kadraj_1.0.0_x64-setup.exe | 60 ms |
| Indirme guvenlik uyarisi gozlemlendi | ✅ | [12:15:02] uyari penceresi: explorer / ApplicationFrameWindow /  [12:15:02]   metin:  uygulamasını kapat [12:15:02]   metin: Windows kişisel bilgisayarınızı korudu [12:15:02]   metin: Microsoft Defender SmartScreen tanınmayan bir uygulamanın başlamasını engelledi. Bu uygulamayı çalıştırmak bilgisayarınızın güvenliğini tehlikeye sokabilir. [12:15:02]   metin: Ek bilgi [12:15:02]   metin: Çalıştırma [12:15:02]   metin: Close gorundu: explorer /  | 3510 ms |
| Ek bilgi baglantisi arandi | ✅ | tiklandi: invoke | 1704 ms |
| Calistir ile kurulum devam etti | ✅ | [12:15:05] calistir: runanyway: invoke=invoke [12:15:07] kurulum penceresi: Kadraj_1.0.0_x64-setup / Kadraj Kurulumu tiklandi: runanyway: invoke=invoke, kurulum penceresi: Kadraj Kurulumu | 4405 ms |

## Ekran görüntüleri

![01-uyari.png](smartscreen/01-uyari.png)

![02-ek-bilgi.png](smartscreen/02-ek-bilgi.png)

![03-kurulum-basladi.png](smartscreen/03-kurulum-basladi.png)

## Sınırlar

- Gözlem Windows Sandbox misafirinde yapılır; kullanıcının kendi makinesindeki
  itibar verisi ve kurumsal politikalar farklı sonuç verebilir.
- Sandbox tek kullanımlıktır; kurulum tamamlanmaz, süreç kanıt alındıktan
  sonra kapatılır. Kurulum/kaldırma kanıtı `npm run sandbox:test` testindedir.

