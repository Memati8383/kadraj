import assert from "node:assert/strict";
import test from "node:test";
import { cleanErrorText, describeError, toMessage } from "./errors.ts";

test("bilinen hata kullanıcı diline çevrilir", () => {
  const info = describeError("Erişim engellendi. (os error 5)");
  assert.equal(
    info.message,
    "Dosya başka bir program tarafından kullanılıyor veya yazma izni yok.",
  );
  assert.equal(info.action, "Dosyayı açan programı kapat, sonra tekrar dene.");
});

test("ham teknik metin detail alanında korunur", () => {
  const info = describeError(new Error("os error 112"));
  assert.match(info.detail, /os error 112/);
  assert.equal(info.message, "Diskte yeterli boş yer yok.");
});

test("tanınmayan hata gizlenmez, kendi metni gösterilir", () => {
  const info = describeError(new Error("Beklenmeyen sahne kimliği: 42"));
  assert.equal(info.message, "Beklenmeyen sahne kimliği: 42");
  assert.match(info.action, /tekrar dene/);
});

test("boş hata yedek metne düşer ve yine adım verir", () => {
  const info = describeError(undefined, "Ses dosyası eklenemedi.");
  assert.equal(info.message, "Ses dosyası eklenemedi.");
  assert.match(info.action, /uygulamayı yeniden başlat/);
});

test("teknik önekler temizlenir", () => {
  assert.equal(cleanErrorText("Error: modeli kurulu değil."), "modeli kurulu değil.");
  assert.equal(
    cleanErrorText("Error invoking remote method 'whisper_verify': Error: bozuk"),
    "bozuk",
  );
  assert.equal(cleanErrorText("IPC:   ağ   hatası"), "ağ hatası");
});

test("uzun ham metin kırpılır ama detail tam kalır", () => {
  const long = `özel durum ${"x".repeat(400)}`;
  const info = describeError(long);
  assert.ok(info.message.length <= 241);
  assert.equal(info.detail, long);
});

test("toMessage nedeni ve adımı birleştirir", () => {
  assert.equal(
    toMessage("os error 2"),
    "Aranan dosya diskte yok. Dosyayı yeniden seç; taşındıysa yerine kopyala.",
  );
  assert.equal(
    toMessage(new Error("network timeout")),
    "Ağ bağlantısı kurulamadı. Bağlantını kontrol edip tekrar dene.",
  );
});

test("kural sırası: model hatası genel 'bulunamadı' kuralından önce gelir", () => {
  assert.equal(
    describeError("small modeli kurulu değil.").message,
    "Seçili Whisper modeli kurulu değil.",
  );
});

test("her kural kendi metnini ve adımını taşır", () => {
  const samples = [
    "no space left on device",
    "permission denied",
    "ffmpeg not found",
    "Geçersiz dil kodu. Örnek: tr, en, de.",
    "sha256 uyuşmazlığı",
    "failed to fetch",
    "invalid args `model` for command `whisper_verify`",
  ];
  const seen = new Set<string>();
  for (const sample of samples) {
    const info = describeError(sample);
    assert.ok(info.message.length > 3, sample);
    assert.ok(info.action.length > 3, sample);
    seen.add(info.message);
  }
  assert.equal(seen.size, samples.length);
});
