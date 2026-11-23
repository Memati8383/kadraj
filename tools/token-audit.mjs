#!/usr/bin/env node
/**
 * B/06 — marka token, ikon ve hareket kapısı.
 *
 * - Tema katmanlarında katı (opaque) renk literali yasaktır; renk yalnızca
 *   `01-tokens.css` içinde tanımlanır.
 * - `transition: all`, `scale(0)` ve ham `ease-in` yasaktır; geçiş süreleri
 *   120–320 ms aralığında kalır.
 * - Uygulama ikonları yalnızca lucide-react'ten gelir; satır içi SVG yalnızca
 *   belgelenmiş istisnada (dalga formu) ve dekoratif olarak kullanılır.
 * - Marka dosyaları ve azaltılmış hareket desteği doğrulanır.
 */
import { readFileSync, readdirSync, statSync, mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const THEME = path.join(ROOT, "studio", "src", "theme");
const OUT_DIR = path.join(ROOT, "docs", "kanit", "B06");
const findings = [];
const checks = [];

const rel = (file) => path.relative(ROOT, file).replace(/\\/g, "/");
const fail = (check, detail) => {
  findings.push({ check, detail });
};

const stripComments = (css) => css.replace(/\/\*[\s\S]*?\*\//g, "");

/* ---------- Token kaynağı ---------- */

const tokenFile = path.join(THEME, "01-tokens.css");
const tokenCss = stripComments(readFileSync(tokenFile, "utf8"));
const tokenNames = new Set(
  [...tokenCss.matchAll(/--([a-z0-9-]+)\s*:/gi)].map((match) => match[1]),
);
const requiredTokens = [
  "bg",
  "surface",
  "surface-2",
  "text",
  "text-2",
  "text-3",
  "accent",
  "accent-strong",
  "danger",
  "green",
  "line",
  "font-ui",
  "font-display",
  "font-mono",
  "dur-1",
  "dur-2",
  "dur-3",
  "ease",
  "ease-out",
];
const missingTokens = requiredTokens.filter((token) => !tokenNames.has(token));
checks.push({
  id: "token-source",
  status: missingTokens.length === 0 ? "pass" : "fail",
  detail:
    missingTokens.length === 0
      ? `${tokenNames.size} token, ${requiredTokens.length} zorunlu çekirdek token hazır`
      : `Eksik çekirdek token: ${missingTokens.join(", ")}`,
});
for (const token of missingTokens) {
  fail("token-source", `eksik token: --${token}`);
}

/* ---------- Katı renk literalleri ---------- */

const themeFiles = readdirSync(THEME)
  .filter((name) => name.endsWith(".css"))
  .sort()
  .map((name) => path.join(THEME, name));
const colorFindings = [];
const colorUsage = [];
for (const file of themeFiles) {
  if (file === tokenFile) {
    continue;
  }
  const css = stripComments(readFileSync(file, "utf8"));
  const vars = [...css.matchAll(/var\(--[a-z0-9-]+/gi)].length;
  const literals = [
    ...css.matchAll(/#[0-9a-fA-F]{3,8}\b|\brgba?\([^)]*\)|\bhsla?\([^)]*\)/g),
  ].map((match) => match[0]);
  const opaque = literals.filter(
    (value) => !/^rgba\(/i.test(value) && !/^hsla\(/i.test(value),
  );
  colorUsage.push({ file: rel(file), variables: vars, opaqueLiterals: opaque.length });
  for (const value of opaque) {
    colorFindings.push(`${rel(file)}: ${value}`);
  }
}
checks.push({
  id: "solid-colors",
  status: colorFindings.length === 0 ? "pass" : "fail",
  detail:
    colorFindings.length === 0
      ? `${themeFiles.length - 1} tema katmanında katı renk literali yok`
      : `${colorFindings.length} katı renk literali token dışında`,
});
for (const detail of colorFindings) {
  fail("solid-colors", detail);
}

/* ---------- Hareket ---------- */

const motionFiles = [
  ...themeFiles,
  path.join(ROOT, "studio", "src", "styles.css"),
  path.join(ROOT, "site", "styles.css"),
];
const motionFindings = [];
const transitionDurations = [];
for (const file of motionFiles) {
  const css = stripComments(readFileSync(file, "utf8"));
  if (/transition\s*:\s*all\b/i.test(css)) {
    motionFindings.push(`${rel(file)}: transition: all`);
  }
  if (/transform\s*:[^;]*scale\(\s*0\s*\)/i.test(css)) {
    motionFindings.push(`${rel(file)}: scale(0)`);
  }
  // `--ease-in-out` tokenı serbest; yalnızca çıplak `ease-in` yasak.
  if (/(?<![\w-])ease-in(?![\w-])/i.test(css)) {
    motionFindings.push(`${rel(file)}: ham ease-in`);
  }
  const isTheme = themeFiles.includes(file);
  for (const match of css.matchAll(/transition\s*:\s*([^;{}]+);/gis)) {
    const value = match[1];
    const durations = [...value.matchAll(/(\d+(?:\.\d+)?)(ms|s)\b/g)].map((item) =>
      item[2] === "s" ? Number(item[1]) * 1000 : Number(item[1]),
    );
    for (const duration of durations) {
      if (duration === 0) {
        continue;
      }
      transitionDurations.push({ file: rel(file), duration });
      if (isTheme && (duration < 120 || duration > 320)) {
        motionFindings.push(`${rel(file)}: ${duration}ms geçiş süresi`);
      }
    }
  }
  if (isTheme) {
    for (const match of css.matchAll(/animation\s*:\s*([^;{}]+);/gis)) {
      if (/infinite/i.test(match[1])) {
        continue;
      }
      for (const durationMatch of match[1].matchAll(/(\d+(?:\.\d+)?)(ms|s)\b/g)) {
        const duration =
          durationMatch[2] === "s"
            ? Number(durationMatch[1]) * 1000
            : Number(durationMatch[1]);
        if (duration > 0 && (duration < 120 || duration > 320)) {
          motionFindings.push(`${rel(file)}: ${duration}ms animasyon süresi`);
        }
      }
    }
  }
}
checks.push({
  id: "motion",
  status: motionFindings.length === 0 ? "pass" : "fail",
  detail:
    motionFindings.length === 0
      ? `${transitionDurations.length} geçiş 120–320 ms aralığında; yasaklı kalıp yok`
      : `${motionFindings.length} hareket ihlali`,
});
for (const detail of motionFindings) {
  fail("motion", detail);
}

const reducedMotion = [
  "studio/src/theme/02-home.css",
  "studio/src/theme/07-modals-motion.css",
  "studio/src/styles.css",
  "site/styles.css",
].filter((file) =>
  /prefers-reduced-motion\s*:\s*reduce/.test(readFileSync(path.join(ROOT, file), "utf8")),
);
checks.push({
  id: "reduced-motion",
  status: reducedMotion.length >= 3 ? "pass" : "fail",
  detail: `${reducedMotion.length} azaltılmış hareket bloğu: ${reducedMotion.join(", ")}`,
});
if (reducedMotion.length < 3) {
  fail("reduced-motion", "azaltılmış hareket desteği eksik");
}

/* ---------- İkon seti ---------- */

const walk = (dir) => {
  const entries = [];
  for (const name of readdirSync(dir)) {
    const file = path.join(dir, name);
    if (statSync(file).isDirectory()) {
      entries.push(...walk(file));
    } else if (/\.(tsx|jsx)$/.test(name)) {
      entries.push(file);
    }
  }
  return entries;
};

const lucide = await import("lucide-react");
const tsxFiles = walk(path.join(ROOT, "studio", "src"));
const iconUses = new Map();
const iconFindings = [];
const inlineSvgs = [];
for (const file of tsxFiles) {
  const source = readFileSync(file, "utf8");
  for (const match of source.matchAll(
    /import\s+(?!type\s)\{([^;]*?)\}\s+from\s+["']lucide-react["']/g,
  )) {
    const withoutImport = source.replace(match[0], "");
    for (const raw of match[1].split(",")) {
      const parts = raw.trim().replace(/^type\s+/, "").split(/\s+as\s+/);
      const name = parts[0].trim();
      const local = (parts[1] ?? parts[0]).trim();
      if (!name) {
        continue;
      }
      if (!(name in lucide)) {
        iconFindings.push(`${rel(file)}: lucide-react içinde yok: ${name}`);
        continue;
      }
      const used = [...withoutImport.matchAll(new RegExp(`\\b${local}\\b`, "g"))].length;
      iconUses.set(name, (iconUses.get(name) ?? 0) + used);
      if (used === 0) {
        iconFindings.push(`${rel(file)}: içe aktarılıp kullanılmayan ikon: ${name}`);
      }
    }
  }
  for (const match of source.matchAll(/<svg\b[\s\S]*?<\/svg>/g)) {
    inlineSvgs.push({ file: rel(file), ariaHidden: /aria-hidden="true"/.test(match[0]) });
  }
  if (/from\s+["'](?:@heroicons|react-icons|@fortawesome|phosphor-react|feather-icons)/.test(source)) {
    iconFindings.push(`${rel(file)}: ikinci ikon kitaplığı`);
  }
}
const allowedInline = new Set(["studio/src/components/Timeline.tsx"]);
for (const svg of inlineSvgs) {
  if (!allowedInline.has(svg.file)) {
    iconFindings.push(`${svg.file}: beklenmeyen satır içi SVG`);
  } else if (!svg.ariaHidden) {
    iconFindings.push(`${svg.file}: satır içi SVG dekoratif değil`);
  }
}
checks.push({
  id: "icons",
  status: iconFindings.length === 0 ? "pass" : "fail",
  detail:
    iconFindings.length === 0
      ? `${iconUses.size} benzersiz lucide ikonu, ${inlineSvgs.length} dekoratif satır içi SVG doğrulandı`
      : `${iconFindings.length} ikon bulgusu`,
});
for (const detail of iconFindings) {
  fail("icons", detail);
}

/* ---------- Marka dosyaları ve tipografi ---------- */

const brandFiles = [
  "src-tauri/icons/kadraj-source.svg",
  "src-tauri/icons/icon.ico",
  "src-tauri/icons/icon.png",
  "site/favicon.svg",
  "site/og.jpg",
];
const missingBrand = brandFiles.filter((file) => {
  try {
    return statSync(path.join(ROOT, file)).size === 0;
  } catch {
    return true;
  }
});
checks.push({
  id: "brand-assets",
  status: missingBrand.length === 0 ? "pass" : "fail",
  detail:
    missingBrand.length === 0
      ? `${brandFiles.length} marka dosyası mevcut ve boş değil`
      : `Eksik marka dosyası: ${missingBrand.join(", ")}`,
});
for (const file of missingBrand) {
  fail("brand-assets", `eksik veya boş: ${file}`);
}

const themeFontDeclarations = themeFiles
  .filter((file) => file !== tokenFile)
  .flatMap((file) =>
    [...stripComments(readFileSync(file, "utf8")).matchAll(/font-family\s*:\s*([^;]+);/g)]
      .map((match) => `${rel(file)}: ${match[1].trim()}`)
      .filter((declaration) => !/var\(--font-[a-z-]+\)/i.test(declaration)),
  );
checks.push({
  id: "typography",
  status: themeFontDeclarations.length === 0 ? "pass" : "fail",
  detail:
    themeFontDeclarations.length === 0
      ? "Tema katmanlarında font ailesi yalnızca tokenlardan gelir"
      : `${themeFontDeclarations.length} ham font-family bildirimi`,
});
for (const detail of themeFontDeclarations) {
  fail("typography", detail);
}

/* ---------- Yüzeyler arası palet çapaları ---------- */

const siteCss = stripComments(readFileSync(path.join(ROOT, "site", "styles.css"), "utf8"));
const siteRootMatch = siteCss.match(/:root\s*\{([\s\S]*?)\}/);
const siteRoot = siteRootMatch?.[1] ?? "";
const readRootVar = (css, name) =>
  css.match(new RegExp(`--${name}\\s*:\\s*([^;]+);`))?.[1].trim().toLowerCase();
const palettePairs = [
  ["bg", "bg"],
  ["text", "ink"],
  ["accent", "accent"],
  ["green", "ok"],
  ["ease", "ease"],
  ["ease-out", "ease-out"],
];
const paletteDrift = palettePairs
  .map(([studioName, siteName]) => ({
    studioName,
    siteName,
    studio: readRootVar(tokenCss, studioName),
    site: readRootVar(siteRoot, siteName),
  }))
  .filter((pair) => !pair.studio || !pair.site || pair.studio !== pair.site);
checks.push({
  id: "palette-anchors",
  status: paletteDrift.length === 0 ? "pass" : "fail",
  detail:
    paletteDrift.length === 0
      ? `${palettePairs.length} marka çapası uygulama ve site arasında aynı`
      : `${paletteDrift.length} palet sapması`,
});
for (const pair of paletteDrift) {
  fail("palette-anchors", `--${pair.studioName}=${pair.studio} ≠ --${pair.siteName}=${pair.site}`);
}

/* ---------- Rapor ---------- */

const report = {
  auditedAt: new Date().toISOString(),
  version: JSON.parse(readFileSync(path.join(ROOT, "package.json"), "utf8")).version,
  summary: {
    checks: checks.length,
    passed: checks.filter((check) => check.status === "pass").length,
    failed: checks.filter((check) => check.status !== "pass").length,
    findings: findings.length,
  },
  checks,
  colors: colorUsage,
  icons: [...iconUses.entries()]
    .sort((a, b) => b[1] - a[1])
    .map(([name, uses]) => ({ name, uses })),
  motion: { transitionDurations, reducedMotion },
  findings,
};

mkdirSync(OUT_DIR, { recursive: true });
writeFileSync(path.join(OUT_DIR, "token-audit.json"), JSON.stringify(report, null, 2));

for (const check of checks) {
  console.log(`${check.status === "pass" ? "PASS" : "FAIL"} ${check.id} · ${check.detail}`);
}
for (const finding of findings) {
  console.log(`  - ${finding.check}: ${finding.detail}`);
}
console.log(
  `\n${report.summary.passed}/${report.summary.checks} kontrol · ` +
    `${report.summary.findings} bulgu · rapor: docs/kanit/B06/token-audit.json`,
);
process.exit(report.summary.findings === 0 ? 0 : 1);
