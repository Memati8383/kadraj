//! Yerel tanılama günlüğü (C/05).
//!
//! Kullanıcı verisi hiçbir yere gönderilmez: günlük proje kökünün altındaki
//! `logs/` klasöründe kalır. Satırlar NDJSON'dur (kare başına bir JSON
//! nesnesi) ve yazılmadan önce [`redact`] ile temizlenir; ev dizini, e-posta
//! ve uzun token benzeri diziler maskelenir.
//!
//! Döndürme: dosya [`MAX_LOG_BYTES`] sınırını aşacaksa önceki dosyalar
//! `kadraj.1.jsonl`…`kadraj.3.jsonl` adlarına kaydırılır; disk sınırsız
//! büyümez.

use serde_json::{json, Value};
use std::fs;
use std::io::Write;
use std::path::{Path, PathBuf};

/// Tek günlük dosyasının üst sınırı (512 KiB).
pub const MAX_LOG_BYTES: u64 = 512 * 1024;
/// Tutulan döndürülmüş dosya sayısı.
pub const KEEP_LOGS: usize = 3;
/// Özet ve dışa aktarmada döndürülen son satır sayısı.
pub const TAIL_LINES: usize = 200;

/// Günlük yazımında kabul edilen kapsamlar; serbest metin kapsam yoktur.
pub const SCOPES: [&str; 7] = [
    "app", "render", "project", "asset", "tts", "whisper", "repair",
];

/// Günlük klasörü.
pub fn log_dir(root: &Path) -> PathBuf {
    root.join("logs")
}

/// Etkin günlük dosyası.
pub fn log_path(root: &Path) -> PathBuf {
    log_dir(root).join("kadraj.jsonl")
}

fn now_millis() -> u128 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0)
}

/// Kullanıcıya ait yolları ve kimlik benzeri dizileri maskeler.
///
/// Kurallar:
/// - `C:\Users\<ad>` / `/Users/<ad>` / `/home/<ad>` → `~`
/// - `ad@alan` → `***@***`
/// - 32+ karakterlik hex/anahtar dizileri → `<gizli>`
pub fn redact(text: &str) -> String {
    let mut output = String::with_capacity(text.len());
    let mut rest = text;

    while !rest.is_empty() {
        if let Some((index, prefix)) = ["C:\\Users\\", "c:\\Users\\", "/Users/", "/home/"]
            .iter()
            .filter_map(|prefix| rest.find(prefix).map(|index| (index, *prefix)))
            .min_by_key(|(index, _)| *index)
        {
            output.push_str(&rest[..index]);
            output.push('~');
            let after = &rest[index + prefix.len()..];
            let end = after
                .find(|character: char| {
                    character == '\\' || character == '/' || character.is_whitespace()
                })
                .unwrap_or(after.len());
            rest = &after[end..];
            continue;
        }
        output.push_str(rest);
        break;
    }

    mask_emails(&output)
}

fn mask_emails(text: &str) -> String {
    let mut output = String::with_capacity(text.len());
    let mut token = String::new();
    let flush = |token: &mut String, output: &mut String| {
        if token.contains('@') && !token.starts_with("***@") {
            output.push_str("***@***");
        } else {
            output.push_str(token);
        }
        token.clear();
    };
    for character in text.chars() {
        if character.is_whitespace()
            || matches!(character, '"' | '\'' | ',' | ';' | '(' | ')' | '[' | ']')
        {
            flush(&mut token, &mut output);
            output.push(character);
        } else {
            token.push(character);
        }
    }
    flush(&mut token, &mut output);
    mask_tokens(&output)
}

fn mask_tokens(text: &str) -> String {
    let mut output = String::with_capacity(text.len());
    let mut token = String::new();
    let flush = |token: &mut String, output: &mut String| {
        if token.len() >= 32 && token.chars().all(|character| character.is_ascii_hexdigit()) {
            output.push_str("<gizli>");
        } else {
            output.push_str(token);
        }
        token.clear();
    };
    for character in text.chars() {
        if character.is_whitespace()
            || matches!(character, '"' | '\'' | ',' | ';' | '(' | ')' | '[' | ']')
        {
            flush(&mut token, &mut output);
            output.push(character);
        } else {
            token.push(character);
        }
    }
    flush(&mut token, &mut output);
    output
}

/// Döndürme: etkin dosya sınırı aşacaksa eskiler kaydırılır.
fn rotate(root: &Path) {
    let active = log_path(root);
    let size = fs::metadata(&active).map(|meta| meta.len()).unwrap_or(0);
    if size < MAX_LOG_BYTES {
        return;
    }
    let base = active.with_file_name("kadraj.jsonl");
    for index in (1..=KEEP_LOGS).rev() {
        let from = if index == 1 {
            base.clone()
        } else {
            active.with_file_name(format!("kadraj.{}.jsonl", index - 1))
        };
        let to = active.with_file_name(format!("kadraj.{index}.jsonl"));
        if from.exists() {
            let _ = fs::rename(&from, &to);
        }
    }
}

/// Tek satır yazar; yazma başarısız olursa çağıran akışı bozmaz.
pub fn record(root: &Path, level: &str, scope: &str, message: &str) {
    if !SCOPES.contains(&scope) {
        return;
    }
    let dir = log_dir(root);
    if fs::create_dir_all(&dir).is_err() {
        return;
    }
    rotate(root);
    let line = json!({
        "ts": now_millis(),
        "level": level,
        "scope": scope,
        "message": redact(message),
    });
    let Ok(mut file) = fs::OpenOptions::new()
        .create(true)
        .append(true)
        .open(log_path(root))
    else {
        return;
    };
    let _ = writeln!(file, "{line}");
}

/// Son `limit` satırı ayrıştırarak döndürür; bozuk satır atlanır.
pub fn tail(root: &Path, limit: usize) -> Vec<Value> {
    let Ok(text) = fs::read_to_string(log_path(root)) else {
        return Vec::new();
    };
    let mut lines: Vec<Value> = text
        .lines()
        .filter_map(|line| serde_json::from_str(line).ok())
        .collect();
    if lines.len() > limit {
        lines.drain(0..lines.len() - limit);
    }
    lines
}

/// Arayüzün gösterdiği özet: sürüm, yol, boyut ve son satırlar.
pub fn summary(root: &Path, version: &str) -> Value {
    let path = log_path(root);
    let bytes = fs::metadata(&path).map(|meta| meta.len()).unwrap_or(0);
    let rotated = (1..=KEEP_LOGS)
        .filter(|index| {
            path.with_file_name(format!("kadraj.{index}.jsonl"))
                .exists()
        })
        .count();
    json!({
        "version": version,
        "logPath": path.to_string_lossy(),
        "logBytes": bytes,
        "rotated": rotated,
        "maxBytes": MAX_LOG_BYTES,
        "lines": tail(root, TAIL_LINES),
    })
}

/// Tanılama dosyasını hedef klasöre yazar; yolu döndürür.
pub fn export(root: &Path, target_dir: &Path, version: &str) -> Result<String, String> {
    if !target_dir.is_dir() {
        return Err("Tanılama için geçerli bir klasör seçilmeli.".to_string());
    }
    let destination = target_dir.join(format!("kadraj-tanilama-{}.json", now_millis()));
    let bundle = summary(root, version);
    let text = serde_json::to_string_pretty(&bundle)
        .map_err(|error| format!("Tanılama paketi yazılamadı: {error}"))?;
    fs::write(&destination, text)
        .map_err(|error| format!("Tanılama dosyası yazılamadı: {error}"))?;
    record(root, "info", "app", "Tanılama paketi dışa aktarıldı");
    Ok(destination.to_string_lossy().to_string())
}

/// Yerel tanılama özeti: sürüm, günlük yolu/boyutu ve son satırlar.
#[tauri::command]
pub fn diagnostics_summary() -> Result<Value, String> {
    let root = super::project_root()?;
    Ok(summary(&root, env!("CARGO_PKG_VERSION")))
}

/// Tanılama özetini seçilen klasöre JSON olarak yazar.
#[tauri::command]
pub fn export_diagnostics(target_dir: String) -> Result<String, String> {
    let root = super::project_root()?;
    export(&root, Path::new(&target_dir), env!("CARGO_PKG_VERSION"))
}

#[cfg(test)]
mod tests {
    use super::*;

    fn temp_root(name: &str) -> PathBuf {
        let root = std::env::temp_dir().join(format!(
            "kadraj-diag-{name}-{}-{}",
            std::process::id(),
            now_millis()
        ));
        fs::create_dir_all(&root).unwrap();
        root
    }

    #[test]
    fn redact_ev_dizinini_ve_epostayi_maskeler() {
        let masked = redact("C:\\Users\\ayse\\Desktop\\proje.json");
        assert_eq!(masked, "~\\Desktop\\proje.json");
        assert_eq!(redact("/home/ayse/video.mp4"), "~/video.mp4");
        assert_eq!(redact("/Users/ayse/Movies/a.mp4"), "~/Movies/a.mp4");
        assert_eq!(redact("iletisim: ayse@ornek.com"), "iletisim: ***@***");
        assert_eq!(redact("temiz metin"), "temiz metin");
    }

    #[test]
    fn redact_uzun_tokenlari_gizler() {
        let token = "a".repeat(40);
        assert_eq!(redact(&format!("anahtar {token}")), "anahtar <gizli>");
        assert_eq!(redact("kisa abc123"), "kisa abc123");
    }

    #[test]
    fn kayit_yazilir_ve_kuyruk_doner() {
        let root = temp_root("tail");
        record(&root, "info", "render", "render başladı");
        record(
            &root,
            "error",
            "render",
            "render başarısız: C:\\Users\\ayse\\out.mp4",
        );
        let lines = tail(&root, 10);
        assert_eq!(lines.len(), 2);
        assert_eq!(lines[1]["level"], "error");
        assert!(lines[1]["message"]
            .as_str()
            .unwrap()
            .starts_with("render başarısız: ~"));
        assert!(lines[0].get("ts").is_some());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn bilinmeyen_kapsam_yazilmaz() {
        let root = temp_root("scope");
        record(&root, "info", "serbest-metin", "yazılmamalı");
        assert!(tail(&root, 10).is_empty());
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn sinir_asilinca_dosya_dondurulur() {
        let root = temp_root("rotate");
        fs::create_dir_all(log_dir(&root)).unwrap();
        let filler = "x".repeat(MAX_LOG_BYTES as usize);
        fs::write(log_path(&root), filler).unwrap();
        record(&root, "info", "app", "yeni satır");
        assert!(log_path(&root).exists());
        assert!(log_path(&root).with_file_name("kadraj.1.jsonl").exists());
        let lines = tail(&root, 10);
        assert_eq!(lines.len(), 1);
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn ozet_ve_disa_aktarma_calisir() {
        let root = temp_root("export");
        record(&root, "info", "app", "açılış");
        let summary = summary(&root, "1.0.0");
        assert_eq!(summary["version"], "1.0.0");
        assert_eq!(summary["lines"].as_array().unwrap().len(), 1);
        assert_eq!(summary["maxBytes"], MAX_LOG_BYTES);

        let target = root.join("hedef");
        fs::create_dir_all(&target).unwrap();
        let path = export(&root, &target, "1.0.0").unwrap();
        let text = fs::read_to_string(&path).unwrap();
        assert!(text.contains("\"version\": \"1.0.0\""));
        assert!(export(&root, &root.join("yok"), "1.0.0").is_err());
        fs::remove_dir_all(root).unwrap();
    }
}
