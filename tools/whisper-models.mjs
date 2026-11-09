/**
 * Whisper model kataloğu, bütünlük doğrulaması ve devam edebilen indirme.
 *
 * Tek doğruluk kaynağı: model adı, bayt boyutu, SHA-256 ve dil kapsamı burada
 * tanımlanır. `tools/whisper.mjs` (masaüstü köprüsü) ve testler bu modülü
 * kullanır; aynı bilgi ikinci kez yazılmaz.
 *
 * Hash'ler ggml resmî dağıtımından (huggingface.co/ggerganov/whisper.cpp)
 * alınmıştır; dosya indirildikten sonra yeniden hesaplanır ve eşleşmezse model
 * kurulmuş sayılmaz.
 */
import { createHash } from "node:crypto";
import {
  createReadStream,
  createWriteStream,
  existsSync,
  mkdirSync,
  renameSync,
  rmSync,
  statSync,
} from "node:fs";
import { stat, unlink } from "node:fs/promises";
import path from "node:path";

export const WHISPER_CPP_VERSION = "1.7.6";

/** Çok dilli modeller; `.en` varyantları Türkçe için bilinçli olarak yok. */
export const MODEL_CATALOG = {
  tiny: {
    label: "Tiny",
    bytes: 77691713,
    sha256: "be07e048e1e599ad46341c8d2a135645097a538221678b7acdd1b1919c6e1b21",
    languages: "çok dilli (99 dil, düşük doğruluk)",
    ramMb: 400,
    quality: "hızlı önizleme",
  },
  base: {
    label: "Base",
    bytes: 147951465,
    sha256: "60ed5bc3dd14eea856493d334349b405782ddcaf0028d4b5df4088345fba2efe",
    languages: "çok dilli (99 dil)",
    ramMb: 600,
    quality: "taslak",
  },
  small: {
    label: "Small",
    bytes: 487601967,
    sha256: "1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b",
    languages: "çok dilli (99 dil)",
    ramMb: 1200,
    quality: "varsayılan",
  },
  medium: {
    label: "Medium",
    bytes: 1533763059,
    sha256: "6c14d5adee5f86394037b4e4e8b59f1673b6cee10e3cf0b11bbdbee79c156208",
    languages: "çok dilli (99 dil)",
    ramMb: 2600,
    quality: "yüksek",
  },
  "large-v3-turbo": {
    label: "Large v3 Turbo",
    bytes: 1624555275,
    sha256: "1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69",
    languages: "çok dilli (99 dil, hız/doğruluk dengesi)",
    ramMb: 3200,
    quality: "en iyi",
  },
};

export const MODEL_NAMES = Object.keys(MODEL_CATALOG);
export const DEFAULT_MODEL = "small";

export const normalizeModel = (value) => {
  const model = String(value ?? "").trim();
  return MODEL_NAMES.includes(model) ? model : DEFAULT_MODEL;
};

export const modelFile = (dir, model) => path.join(dir, `ggml-${normalizeModel(model)}.bin`);

export const modelPartFile = (dir, model) => `${modelFile(dir, model)}.part`;

export const modelUrl = (model) =>
  `https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-${normalizeModel(model)}.bin`;

const fileSize = (file) => {
  try {
    return statSync(file).size;
  } catch {
    return 0;
  }
};

export const catalogEntry = (model) => MODEL_CATALOG[normalizeModel(model)];

/** SHA-256'yı akış halinde hesaplar; 1,5 GB model belleğe alınmaz. */
export const hashFile = (file) =>
  new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    const stream = createReadStream(file);
    stream.on("error", reject);
    stream.on("data", (chunk) => hash.update(chunk));
    stream.on("end", () => resolve(hash.digest("hex")));
  });

/**
 * Model dosyasını boyut + SHA-256 ile doğrular.
 * `ok: false` iken `reason` kullanıcıya gösterilebilir Türkçe metindir.
 */
export const verifyModelFile = async (file, model) => {
  const entry = catalogEntry(model);
  return verifyFile(file, { bytes: entry.bytes, sha256: entry.sha256 });
};

/** Genel amaçlı bütünlük kontrolü; model kataloğundan bağımsız test edilebilir. */
export const verifyFile = async (file, { bytes, sha256 }) => {
  const expected = sha256;
  const size = fileSize(file);
  if (size === 0) {
    return { ok: false, reason: "Dosya yok.", size: 0, expected };
  }
  if (size !== bytes) {
    return {
      ok: false,
      reason: `Dosya eksik indirilmiş: ${size} / ${bytes} bayt.`,
      size,
      expected,
    };
  }
  const actual = await hashFile(file);
  if (actual !== expected) {
    return {
      ok: false,
      reason: "Dosya özeti eşleşmedi; dosya bozuk veya değiştirilmiş.",
      size,
      expected,
      actual,
    };
  }
  return { ok: true, size, expected, actual };
};

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
let lastReport = 0;

/**
 * Devam edebilen indirme.
 *
 * - Hedef `.part` dosyasıdır; yalnızca doğrulama geçince asıl ada taşınır.
 * - `Range` ile kaldığı yerden devam eder; sunucu aralığı yok sayarsa baştan
 *   yazar (sessiz bozulma olmaz).
 * - `signal` iptal edilirse `.part` korunur ve bir sonraki denemede devam eder.
 * - `cancelFile` varsa indirme 250 ms'de bir kontrol edilir; dosya görülünce
 *   iptal edilir (masaüstü “İptal” düğmesi bunu kullanır).
 */
export const downloadModel = async (options) => {
  const name = normalizeModel(options.model);
  const entry = MODEL_CATALOG[name];
  mkdirSync(options.dir, { recursive: true });
  return downloadSource({
    ...options,
    url: modelUrl(name),
    bytes: entry.bytes,
    sha256: entry.sha256,
    target: modelFile(options.dir, name),
    part: modelPartFile(options.dir, name),
    model: name,
  });
};

/**
 * Doğrulanmış, devam edebilen indirme çekirdeği.
 * Model kataloğundan bağımsızdır; testler küçük bir yerel HTTP sunucusuyla
 * gerçek Range/iptal/özet davranışını çalıştırır.
 */
export const downloadSource = async ({
  model,
  url,
  bytes,
  sha256,
  target,
  part,
  fetchImpl = fetch,
  onProgress = () => {},
  signal,
  cancelFile,
  retries = 2,
}) => {
  const entry = { bytes };
  let lastReport = 0;
  let receivedTotal = 0;
  mkdirSync(path.dirname(target), { recursive: true });

  if (existsSync(target)) {
    const verified = await verifyFile(target, { bytes, sha256 });
    if (verified.ok) return { model, path: target, downloaded: 0, reused: true };
    rmSync(target, { force: true });
  }

  let attempt = 0;
  for (;;) {
    attempt += 1;
    const started = fileSize(part);
    if (started > entry.bytes) {
      rmSync(part, { force: true });
    }
    const offset = started > entry.bytes ? 0 : started;
    if (offset === entry.bytes && entry.bytes > 0) {
      const verified = await verifyFile(part, { bytes, sha256 });
      if (verified.ok) {
        renameSync(part, target);
        return { model, path: target, downloaded: 0, reused: true };
      }
      rmSync(part, { force: true });
      if (attempt > retries) throw new Error(verified.reason);
      continue;
    }

    const controller = new AbortController();
    const abort = () => controller.abort();
    signal?.addEventListener("abort", abort, { once: true });
    let cancelled = false;
    const cancelledBy = () =>
      signal?.aborted ? "Kullanıcı indirmeyi iptal etti." : "İndirme iptal edildi.";
    const timer = cancelFile
      ? setInterval(() => {
          if (existsSync(cancelFile)) {
            cancelled = true;
            controller.abort();
          }
        }, 250)
      : null;

    let out = null;
    let received = 0;
    try {
      const response = await fetchImpl(url, {
        headers: offset > 0 ? { Range: `bytes=${offset}-` } : {},
        signal: controller.signal,
      });
      if (!response.ok && response.status !== 206) {
        throw new Error(`Model indirilemedi (HTTP ${response.status}).`);
      }
      const resuming = offset > 0 && response.status === 206;
      if (offset > 0 && !resuming) {
        await unlink(part).catch(() => undefined);
      }
      const already = resuming ? offset : 0;
      const total = entry.bytes;
      out = createWriteStream(part, { flags: resuming ? "a" : "w" });
      const reader = response.body?.getReader();
      if (!reader) throw new Error("Model akışı okunamadı.");
      received = already;
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          received += value.byteLength;
          if (!out.write(Buffer.from(value))) {
            await new Promise((resolve) => out.once("drain", resolve));
          }
          const now = Date.now();
          if (now - lastReport > 150) {
            lastReport = now;
            onProgress(received, total, resuming);
          }
        }
      }
      await new Promise((resolve, reject) => {
        out.end((error) => (error ? reject(error) : resolve()));
      });
      out = null;
      onProgress(received, total, resuming);
      receivedTotal = received;
    } catch (error) {
      // Yarım kalan baytlar diske yazılır; sonraki deneme Range ile devam eder.
      if (out && !out.writableEnded) {
        await new Promise((resolve) => out.end(resolve)).catch(() => undefined);
      }
      out = null;
      if (cancelled || signal?.aborted) {
        throw new Error(cancelledBy());
      }
      if (attempt > retries) throw error;
      await sleep(300 * attempt);
      continue;
    } finally {
      if (out && !out.writableEnded) out.destroy();
      if (timer) clearInterval(timer);
      signal?.removeEventListener("abort", abort);
    }

    const verified = await verifyFile(part, { bytes, sha256 });
    if (verified.ok) {
      renameSync(part, target);
      if (cancelFile && existsSync(cancelFile)) rmSync(cancelFile, { force: true });
      return { model, path: target, downloaded: receivedTotal, reused: false };
    }
    rmSync(part, { force: true });
    if (attempt > retries) throw new Error(verified.reason);
  }
};

/** Modeli siler; `.part` artığı da temizlenir. */
export const removeModel = (dir, model) => {
  const name = normalizeModel(model);
  let removed = false;
  for (const file of [modelFile(dir, name), modelPartFile(dir, name)]) {
    if (existsSync(file)) {
      rmSync(file, { force: true });
      removed = true;
    }
  }
  return { model: name, removed };
};

/** Kurulu ve doğrulanmış modellerin listesi (indirme yapmaz). */
export const installedModels = (dir) =>
  MODEL_NAMES.filter((name) => {
    const file = modelFile(dir, name);
    try {
      const stats = statSync(file);
      return stats.size === MODEL_CATALOG[name].bytes;
    } catch {
      return false;
    }
  });

/** Testler ve `verify` komutu için tek satırlık özet. */
export const describeModel = async (dir, model) => {
  const name = normalizeModel(model);
  const entry = MODEL_CATALOG[name];
  const file = modelFile(dir, name);
  const exists = await stat(file).then(() => true).catch(() => false);
  const verified = exists ? await verifyModelFile(file, name) : { ok: false, reason: "Model dosyası yok." };
  return {
    model: name,
    label: entry.label,
    bytes: entry.bytes,
    sha256: entry.sha256,
    languages: entry.languages,
    ramMb: entry.ramMb,
    quality: entry.quality,
    installed: verified.ok,
    reason: verified.ok ? null : verified.reason,
  };
};
