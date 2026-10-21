import assert from "node:assert/strict";
import test from "node:test";
import { createStudioSpec } from "../../../src/videos/studio/types.ts";
import {
  addBrandKit,
  importBrandKits,
  kitFromSpec,
  loadBrandKits,
  protectedBrandAssets,
  removeBrandKit,
  serializeBrandKits,
  type BrandKit,
} from "./brand.ts";

/**
 * `window.localStorage` sahte deposu. Testler gerçek tarayıcıya bağlı
 * olmadan aynı davranışı görür: `null` başlangıç, sınırlı kapasite,
 * isteğe bağlı hata.
 */
const withStorage = async <T,>(
  body: (store: { read: () => string | null; write: (value: string) => void; fail: (on: boolean) => void }) => T | Promise<T>,
  initial: string | null = null,
): Promise<T> => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  let raw = initial;
  let failing = false;
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      localStorage: {
        getItem: () => raw,
        setItem: (_key: string, value: string) => {
          if (failing) throw new Error("kotayı aştı");
          raw = value;
        },
      },
    },
  });
  try {
    return await body({ read: () => raw, write: (value) => { raw = value; }, fail: (on) => { failing = on; } });
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "window", descriptor);
    else Reflect.deleteProperty(globalThis, "window");
  }
};

const kit = (partial: Partial<BrandKit> = {}): BrandKit => ({
  id: "brand-1",
  name: "Gece",
  accent: "#f5f0e4",
  background: "dark",
  font: "modern",
  watermark: "@kadraj",
  logo: "studio/proje/logo.png",
  ...partial,
});

test("marka kayıt hataları başarı gibi sunulmaz; logo referansları korunur", () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  let raw: string | null = null;
  let fail = false;
  Object.defineProperty(globalThis, "window", { configurable: true, value: {
    localStorage: {
      getItem: () => raw,
      setItem: (_key: string, value: string) => {
        if (fail) throw new Error("disk dolu");
        raw = value;
      },
    },
  } });
  try {
    const saved: BrandKit = { id: "kit", name: "Marka", accent: "#ffffff", background: "dark",
      font: "modern", watermark: "", logo: "studio/proje/logo.png" };
    raw = JSON.stringify([saved]);
    assert.deepEqual(protectedBrandAssets(), [saved.logo]);
    fail = true;
    assert.throws(() => addBrandKit([], saved), /kaydedilemedi/);
    assert.throws(() => removeBrandKit([saved], saved.id), /kaydedilemedi/);
    assert.deepEqual(protectedBrandAssets(), [saved.logo]);
    raw = "bozuk JSON";
    assert.throws(() => protectedBrandAssets());
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "window", descriptor);
    else Reflect.deleteProperty(globalThis, "window");
  }
});

test("depolama yoksa marka kütüphanesi boş okunur, sessizce kaydedilmez", () => {
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, "window");
  Reflect.deleteProperty(globalThis, "window");
  try {
    assert.deepEqual(loadBrandKits(), []);
    const added = addBrandKit([], kit());
    assert.equal(added.length, 1);
    assert.equal(added[0].name, "Gece");
    assert.match(added[0].id, /^brand-/);
  } finally {
    if (descriptor) Object.defineProperty(globalThis, "window", descriptor);
  }
});

test("bozuk kayıtlar filtrelenir, geçerli olanlar en fazla 24 tanedir", async () => {
  const many = Array.from({ length: 30 }, (_, index) => kit({ id: `brand-${index}`, name: `Kit ${index}` }));
  const stored = JSON.stringify([...many, { id: 1 }, null, { id: "x", name: "Eksik" }]);
  await withStorage((store) => {
    const loaded = loadBrandKits();
    assert.equal(loaded.length, 24);
    assert.equal(loaded[0].id, "brand-0");
    assert.equal(store.read(), stored, "okuma yazmaz");
  }, stored);
});

test("okunamayan JSON boş kütüphane döndürür", async () => {
  await withStorage(() => {
    assert.deepEqual(loadBrandKits(), []);
  }, "{bozuk");
});

test("addBrandKit başa ekler, kimlik üretir ve kotayı sessizce silmez", async () => {
  await withStorage((store) => {
    const added = addBrandKit([], {
      name: "  Yeni  ",
      accent: "#abcdef",
      background: "light",
      font: "display",
      watermark: "",
      logo: "",
    });
    assert.equal(added.length, 1);
    assert.match(added[0].id, /^brand-/);
    assert.equal(added[0].name, "  Yeni  ", "addBrandKit doğrulamaz, girdiyi olduğu gibi saklar");
    assert.equal(JSON.parse(store.read() ?? "[]").length, 1);

    const full = Array.from({ length: 24 }, (_, index) => kit({ id: `brand-${index}` }));
    const before = store.read();
    assert.equal(addBrandKit(full, { ...added[0], name: "Taşan" }).length, 24, "kapasite aşılmaz");
    assert.equal(store.read(), before, "dolu kütüphane yeniden yazılmaz");
  });
});

test("removeBrandKit yalnız istenen kimliği siler", async () => {
  await withStorage((store) => {
    const kits = [kit({ id: "a" }), kit({ id: "b" }), kit({ id: "c" })];
    assert.deepEqual(removeBrandKit(kits, "b").map((item) => item.id), ["a", "c"]);
    assert.equal(JSON.parse(store.read() ?? "[]").length, 2);
  });
});

test("kitFromSpec proje ayarlarını taşır, boş adı varsayılana çeker", () => {
  const spec = createStudioSpec("editorial", "Marka testi");
  const input = kitFromSpec(spec, "   ");
  assert.equal(input.name, "Marka kiti");
  assert.equal(input.accent, spec.accent);
  assert.equal(input.background, spec.background);
  assert.equal(input.font, spec.font);
  assert.equal(input.watermark, spec.watermark ?? "");
  assert.equal(input.logo, spec.logo ?? "");
});

test("marka yedeği medya taşımaz, yalnız ayarları yazar", () => {
  const text = serializeBrandKits([kit()]);
  const parsed = JSON.parse(text) as { application: string; version: number; kits: unknown[] };
  assert.equal(parsed.application, "kadraj");
  assert.equal(parsed.version, 1);
  assert.deepEqual(Object.keys(parsed.kits[0] as object).sort(), [
    "accent",
    "background",
    "font",
    "logo",
    "name",
    "watermark",
  ]);
  assert.match(text, /\n {2}"application"/, "okunabilir JSON");
});

test("içe aktarma yinelenen kiti eklemez, geçerli olanı ekler", async () => {
  await withStorage((store) => {
    const current = [kit({ id: "mevcut" })];
    const backup = serializeBrandKits([current[0], kit({ id: "yeni", name: "Başka", accent: "#123456" })]);
    const result = importBrandKits(current, backup);
    assert.equal(result.added, 1);
    assert.equal(result.duplicates, 1);
    assert.equal(result.saved, true);
    assert.equal(result.kits.length, 2);
    assert.equal(JSON.parse(store.read() ?? "[]").length, 2);
  });
});

test("tamamı yinelenen yedek yazma yapmaz ve kaydedildi sayılmaz", async () => {
  await withStorage((store) => {
    const current = [kit()];
    const result = importBrandKits(current, serializeBrandKits(current));
    assert.equal(result.added, 0);
    assert.equal(result.duplicates, 1);
    assert.equal(result.saved, true);
    assert.equal(store.read(), null, "depolamaya dokunulmaz");
  });
});

test("bozuk yedek dosyaları açıklayıcı hata ile reddedilir", () => {
  const cases: Array<[string, RegExp]> = [
    ["1".repeat(1024 * 1024 + 1), /1 MB/],
    ["{bozuk", /JSON/],
    ["[]", /desteklenmiyor/],
    [JSON.stringify({ application: "başka", version: 1, kits: [kit()] }), /desteklenmiyor/],
    [JSON.stringify({ application: "kadraj", version: 2, kits: [kit()] }), /desteklenmiyor/],
    [JSON.stringify({ application: "kadraj", version: 1, kits: [] }), /1–24/],
    [JSON.stringify({ application: "kadraj", version: 1, kits: Array.from({ length: 25 }, () => kit()) }), /1–24/],
    [JSON.stringify({ application: "kadraj", version: 1, kits: [{ name: "Eksik" }] }), /1\. marka kitinin ayarları geçersiz/],
  ];
  for (const [text, expected] of cases) {
    assert.throws(() => importBrandKits([], text), expected);
  }
});

test("uzak adres, üst dizin ve denetim karakterli logo reddedilir", () => {
  const invalidLogo = [
    "https://ornek.com/logo.png",
    "//cdns/logo.png",
    "/kok/logo.png",
    "../logo.png",
    "studio/../logo.png",
    "studio//logo.png",
    "studio/./logo.png",
    "studio/logo.png?v=1",
    "C:/logo.png",
    "studio/\u0001logo.png",
  ];
  for (const logo of invalidLogo) {
    const text = JSON.stringify({ application: "kadraj", version: 1, kits: [kit({ logo })] });
    assert.throws(() => importBrandKits([], text), /ayarları geçersiz/, logo);
  }
});

test("ters bölü logo yolu eğik çizgiye çevrilir, renk küçük harfe iner", () => {
  const text = JSON.stringify({
    application: "kadraj",
    version: 1,
    kits: [kit({ logo: "studio\\proje\\logo.png", accent: "#ABCDEF" })],
  });
  const result = importBrandKits([], text);
  assert.equal(result.added, 1);
  assert.equal(result.kits[0].logo, "studio/proje/logo.png");
  assert.equal(result.kits[0].accent, "#abcdef");
});

test("kütüphane doluysa içe aktarma hiçbir kiti değiştirmez", () => {
  const current = Array.from({ length: 23 }, (_, index) => kit({ id: `brand-${index}`, name: `Kit ${index}` }));
  const backup = serializeBrandKits([kit({ id: "yeni", name: "Yeni", accent: "#00ff00" }), kit({ id: "yeni2", name: "İkinci", accent: "#0000ff" })]);
  assert.throws(() => importBrandKits(current, backup), /En fazla 24 kit/);
});

test("depolama yazamazsa içe aktarma sonucu saved=false olur", async () => {
  await withStorage((store) => {
    store.fail(true);
    const result = importBrandKits([], serializeBrandKits([kit({ id: "yeni", name: "Yeni" })]));
    assert.equal(result.added, 1);
    assert.equal(result.saved, false);
    assert.equal(store.read(), null);
  });
});
