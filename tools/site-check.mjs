#!/usr/bin/env node
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

const html = await readFile(new URL("../site/index.html", import.meta.url), "utf8");
const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
assert.equal(new Set(ids).size, ids.length, "Kopya HTML id bulundu");
for (const [, id] of html.matchAll(/href="#([^"]+)"/g)) {
  assert.ok(ids.includes(id), `Kırık bağlantı: #${id}`);
}
for (const [, names] of html.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) {
  for (const id of names.split(/\s+/)) assert.ok(ids.includes(id), `Eksik ARIA hedefi: ${id}`);
}
for (const token of ['name="description"', 'rel="canonical"', 'property="og:url"',
  'property="og:site_name"', 'property="og:type"', 'name="twitter:card"']) {
  assert.ok(html.includes(token), `Eksik meta: ${token}`);
}
assert.ok(html.includes('property="og:image" content="https://memati8383.github.io/kadraj/og.jpg"'),
  "og:image eksik veya yanlış adreste");
assert.ok(html.includes('name="twitter:card" content="summary_large_image"'),
  "twitter:card summary_large_image olmalı");
const ogImage = await stat(new URL("../site/og.jpg", import.meta.url)).catch(() => null);
assert.ok(ogImage && ogImage.size > 0, "site/og.jpg bulunamadı");
assert.ok(ogImage.size < 1024 * 1024, "OG görseli 1 MB'ı aşmamalı");
// Site ikonu ve başlık işareti uygulama ikonuyla aynı çizimden gelmeli.
const iconSource = await readFile(new URL("../src-tauri/icons/kadraj-source.svg", import.meta.url), "utf8");
const favicon = await readFile(new URL("../site/favicon.svg", import.meta.url), "utf8");
assert.equal(favicon.trim(), iconSource.trim(), "site/favicon.svg uygulama ikonu kaynağıyla aynı değil");
for (const file of ["index.html", "lisans.html", "gizlilik.html"]) {
  const page = await readFile(new URL(`../site/${file}`, import.meta.url), "utf8");
  assert.ok(!/<span class="brand-mark"[^>]*>\s*K\s*<\/span>/.test(page), `${file}: eski K harfi işareti kaldı`);
  assert.ok(page.includes('class="brand-mark-strip"'), `${file}: şeritli işaret yok`);
}
const structured = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
assert.equal(structured.url, "https://memati8383.github.io/kadraj/");
const sitemap = await readFile(new URL("../site/sitemap.xml", import.meta.url), "utf8");
assert.ok(sitemap.includes("<loc>https://memati8383.github.io/kadraj/</loc>"));
const robots = await readFile(new URL("../site/robots.txt", import.meta.url), "utf8");
assert.ok(robots.includes("Sitemap: https://memati8383.github.io/kadraj/sitemap.xml"));
// Sürüm tek kaynaktan: package.json; site, masaüstü kabuğu ve Rust aynı olmalı.
const version = JSON.parse(await readFile(new URL("../package.json", import.meta.url), "utf8")).version;
const tauri = JSON.parse(await readFile(new URL("../src-tauri/tauri.conf.json", import.meta.url), "utf8"));
const cargo = await readFile(new URL("../src-tauri/Cargo.toml", import.meta.url), "utf8");
assert.equal(structured.softwareVersion, version, "site sürümü package.json ile aynı değil");
assert.equal(tauri.version, version, "tauri.conf.json sürümü package.json ile aynı değil");
assert.ok(cargo.includes(`version = "${version}"`), "Cargo.toml sürümü package.json ile aynı değil");
// Sürüm yayımlandığında indirme adresi gerçek asset'e işaret etmeli; adres
// sürüm numarasıyla uyuşmazsa site kırık paket sunar.
const downloadUrl = `https://github.com/Memati8383/kadraj/releases/download/v${version}/Kadraj_${version}_x64-setup.exe`;
assert.equal(structured.downloadUrl, downloadUrl, "structured data indirme adresi sürümle uyuşmuyor");
assert.ok(html.includes(`href="${downloadUrl}"`), "Sitede sürüm paketine indirme bağlantısı yok");
assert.ok(html.includes("checksums.txt"), "Sitede checksums.txt doğrulaması anlatılmıyor");
assert.ok(!html.includes("0.1.0") && !html.includes("1.1.0"), "Sitede eski sürüm numarası kaldı");
// Şablon oynatıcısı kurulabilir bir paket varmış gibi konuşmamalı; düğme
// gerçek kurulum bölümüne gitmeli ve düzenlemenin masaüstünde olduğunu söylemeli.
const panelFoot = html.slice(html.indexOf('class="tpl-panel-foot"'));
assert.ok(panelFoot.includes('href="#kurulum"'), "Şablon penceresi kurulum bölümüne bağlanmıyor");
assert.ok(panelFoot.includes("tarayıcıda oynar"), "Şablon oynatıcısı önizleme olduğunu söylemiyor");
assert.ok(panelFoot.includes("masaüstü uygulamasında düzenlenir"), "Düzenleme yerini söylemeyen şablon notu");
assert.ok(!/hemen kur|tek tıkla kurulum|indir/i.test(panelFoot), "Şablon penceresinde indirilebilir paket iddiası var");
// Site kurulum komutları README ile aynı olmalı; belge ile site birbirinden kopmasın.
const readme = await readFile(new URL("../README.md", import.meta.url), "utf8");
const siteCommands = [...html.matchAll(/<code class="cmd">([\s\S]*?)<\/code>/g)].map((match) => match[1].trim());
assert.ok(siteCommands.includes("npm install"), "Sitede npm install adımı yok");
assert.ok(readme.includes("npm install"), "README npm install adımını kaybetmiş");
assert.ok(siteCommands.includes("npm run app"), "Sitede npm run app adımı yok");
assert.ok(readme.includes("npm run app"), "README npm run app adımını kaybetmiş");

// Alt sayfalar: aynı yapısal kurallar, çalışan yerel bağlantılar ve site haritası.
for (const file of ["lisans.html", "gizlilik.html"]) {
  const page = await readFile(new URL(`../site/${file}`, import.meta.url), "utf8");
  const pageIds = [...page.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(new Set(pageIds).size, pageIds.length, `${file}: kopya HTML id`);
  for (const [, href] of page.matchAll(/href="([^"]+)"/g)) {
    if (href.startsWith("#")) {
      assert.ok(pageIds.includes(href.slice(1)), `${file}: kırık bağlantı ${href}`);
      continue;
    }
    if (/^[a-z0-9-]+\.html(?:#|$)/i.test(href)) {
      const target = new URL(`../site/${href.split("#")[0]}`, import.meta.url);
      await stat(target).catch(() => assert.fail(`${file}: eksik sayfa ${href}`));
    }
  }
  for (const [, names] of page.matchAll(/aria-(?:labelledby|describedby)="([^"]+)"/g)) {
    for (const id of names.split(/\s+/)) {
      assert.ok(pageIds.includes(id), `${file}: eksik ARIA hedefi ${id}`);
    }
  }
  assert.ok(page.includes('<html lang="tr">'), `${file}: lang="tr" yok`);
  assert.ok(/<h1[ >]/.test(page), `${file}: h1 yok`);
  assert.ok(
    page.includes(`rel="canonical" href="https://memati8383.github.io/kadraj/${file}"`),
    `${file}: canonical adresi yok`,
  );
  assert.ok(html.includes(`href="${file}"`), `Ana sayfa ${file} sayfasına bağlanmıyor`);
  assert.ok(sitemap.includes(`/kadraj/${file}</loc>`), `${file}: site haritasında yok`);
}

console.log(`Site yapısal kontrolü temiz (${ids.length} benzersiz id, sürüm ${version}, ${siteCommands.length} kurulum komutu, 2 belge sayfası).`);
