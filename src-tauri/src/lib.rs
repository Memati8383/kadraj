use serde::Serialize;
use serde_json::{json, Value};
use std::collections::{HashMap, HashSet};
use std::fs;
use std::io::{BufRead, BufReader, Read};
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};

#[cfg(target_os = "windows")]
use std::os::windows::process::CommandExt;

#[cfg(target_os = "windows")]
const CREATE_NO_WINDOW: u32 = 0x0800_0000;
#[cfg(target_os = "windows")]
const CREATE_NEW_PROCESS_GROUP: u32 = 0x0000_0200;

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct TtsEngineStatus {
    id: String,
    label: String,
    ready: bool,
    detail: String,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct Environment {
    project_root: String,
    out_dir: String,
    node_version: Option<String>,
    node_supported: bool,
    antalia_ready: bool,
    tts_engines: Vec<TtsEngineStatus>,
    version: String,
}

#[derive(Serialize)]
struct AssetItem {
    path: String,
    label: String,
    group: String,
}

#[derive(Serialize)]
struct AssetLibrary {
    images: Vec<AssetItem>,
    audio: Vec<AssetItem>,
}

fn now_millis() -> u128 {
    SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map(|duration| duration.as_millis())
        .unwrap_or(0)
}

fn active_renders() -> &'static Mutex<HashMap<String, u32>> {
    static ACTIVE: OnceLock<Mutex<HashMap<String, u32>>> = OnceLock::new();
    ACTIVE.get_or_init(|| Mutex::new(HashMap::new()))
}

fn cancelled_renders() -> &'static Mutex<HashSet<String>> {
    static CANCELLED: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();
    CANCELLED.get_or_init(|| Mutex::new(HashSet::new()))
}

/// Aynı proje için eşzamanlı render başlatılmasını atomik olarak engeller.
/// Rezervasyon, render fonksiyonu dönerken (hata dahil) otomatik bırakılır.
fn render_claims() -> &'static Mutex<HashSet<String>> {
    static CLAIMS: OnceLock<Mutex<HashSet<String>>> = OnceLock::new();
    CLAIMS.get_or_init(|| Mutex::new(HashSet::new()))
}

struct RenderClaim {
    id: String,
}

impl Drop for RenderClaim {
    fn drop(&mut self) {
        if let Ok(mut claims) = render_claims().lock() {
            claims.remove(&self.id);
        }
    }
}

fn claim_render(id: &str) -> Result<RenderClaim, String> {
    let mut claims = render_claims()
        .lock()
        .map_err(|_| "Render kilidi alınamadı.".to_string())?;
    if !claims.insert(id.to_string()) {
        return Err(
            "Bu proje için zaten bir render sürüyor. Bitmesini bekle ya da önce iptal et.".into(),
        );
    }
    Ok(RenderClaim { id: id.to_string() })
}

fn node_version_supported(version: &str) -> bool {
    let clean = version.trim().trim_start_matches('v');
    let mut parts = clean.split('.');
    let major = parts.next().and_then(|value| value.parse::<u32>().ok());
    let minor = parts
        .next()
        .and_then(|value| value.parse::<u32>().ok())
        .unwrap_or(0);
    match major {
        Some(20) => minor >= 19,
        Some(22) => minor >= 13,
        Some(24..) => true,
        _ => false,
    }
}

fn kill_process_tree(pid: u32) {
    let _ = Command::new("taskkill")
        .args(["/PID", &pid.to_string(), "/T", "/F"])
        .output();
}

/// Render bitince kaydı otomatik temizler (hata ve erken çıkışlar dahil).
struct RenderRegistration {
    id: String,
}

impl Drop for RenderRegistration {
    fn drop(&mut self) {
        if let Ok(mut map) = active_renders().lock() {
            map.remove(&self.id);
        }
    }
}

fn project_root() -> Result<PathBuf, String> {
    if let Ok(value) = std::env::var("MY_VIDEO_ROOT") {
        let path = PathBuf::from(value);
        if path.join("package.json").is_file() {
            return Ok(path);
        }
    }

    let mut starts: Vec<PathBuf> = Vec::new();
    if let Ok(cwd) = std::env::current_dir() {
        starts.push(cwd);
    }
    if let Ok(exe) = std::env::current_exe() {
        if let Some(parent) = exe.parent() {
            starts.push(parent.to_path_buf());
        }
    }
    starts.push(PathBuf::from(env!("CARGO_MANIFEST_DIR")));

    for start in starts {
        let mut dir = start;
        loop {
            let package = dir.join("package.json");
            if package.is_file() {
                if let Ok(text) = fs::read_to_string(&package) {
                    let matches = serde_json::from_str::<Value>(&text)
                        .ok()
                        .and_then(|value| {
                            value
                                .get("name")
                                .and_then(Value::as_str)
                                .map(|name| name == "my-video")
                        })
                        .unwrap_or(false);
                    if matches {
                        return Ok(dir);
                    }
                }
            }
            if !dir.pop() {
                break;
            }
        }
    }

    Err("my-video proje kökü bulunamadı. Uygulamayı proje klasöründen çalıştır.".into())
}

fn validate_id(id: &str) -> Result<(), String> {
    if id.is_empty()
        || id.len() > 90
        || !id.chars().all(|character| {
            character.is_ascii_lowercase() || character.is_ascii_digit() || character == '-'
        })
    {
        return Err("Geçersiz proje kimliği.".into());
    }
    Ok(())
}

fn sanitize_file_name(name: &str) -> String {
    let mut output = String::new();
    for character in name.chars() {
        if character.is_ascii_alphanumeric() || character == '.' || character == '-' || character == '_' {
            output.push(character);
        } else if character.is_whitespace() {
            output.push('-');
        }
    }
    if output.is_empty() {
        "asset".into()
    } else {
        output
    }
}

fn unique_name(dir: &Path, name: &str) -> String {
    let path = Path::new(name);
    let stem = path.file_stem().and_then(|value| value.to_str()).unwrap_or("asset");
    let extension = path.extension().and_then(|value| value.to_str());
    let mut candidate = name.to_string();
    let mut index = 1;

    while dir.join(&candidate).exists() {
        candidate = match extension {
            Some(extension) => format!("{stem}-{index}.{extension}"),
            None => format!("{stem}-{index}"),
        };
        index += 1;
    }

    candidate
}

fn write_spec(root: &Path, spec: &Value) -> Result<PathBuf, String> {
    let id = spec
        .get("id")
        .and_then(Value::as_str)
        .ok_or("Spec içinde id bulunamadı.")?;
    validate_id(id)?;

    // Autosave ve render aynı dosyaya aynı anda yazabilir; yazımları sıraya al.
    let _guard = spec_lock()
        .lock()
        .map_err(|_| "Proje yazma kilidi alınamadı.".to_string())?;

    let dir = root.join("studio-projects");
    fs::create_dir_all(&dir).map_err(|error| format!("Proje klasörü açılamadı: {error}"))?;
    let path = dir.join(format!("{id}.json"));
    let pretty = serde_json::to_string_pretty(spec).map_err(|error| error.to_string())?;

    if let Ok(existing) = fs::read_to_string(&path) {
        if existing == pretty {
            return Ok(path);
        }
    }

    if path.exists() {
        let backup = dir.join(format!("{id}.json.bak"));
        let _ = fs::copy(&path, &backup);
        if let Err(error) = snapshot_spec(root, id, &path) {
            eprintln!("Anlık görüntü alınamadı ({id}): {error}");
        }
    }

    let temp = dir.join(format!(".{id}-{}.json.tmp", now_millis()));
    fs::write(&temp, pretty).map_err(|error| format!("Spec yazılamadı: {error}"))?;
    if let Err(error) = fs::rename(&temp, &path) {
        let _ = fs::remove_file(&temp);
        return Err(format!("Spec yerine konulamadı: {error}"));
    }
    Ok(path)
}

const SNAPSHOT_INTERVAL_SECS: u64 = 120;
const SNAPSHOT_LIMIT: usize = 10;

fn spec_lock() -> &'static Mutex<()> {
    static LOCK: OnceLock<Mutex<()>> = OnceLock::new();
    LOCK.get_or_init(|| Mutex::new(()))
}

fn backups_dir(root: &Path, id: &str) -> PathBuf {
    root.join("studio-projects").join("backups").join(id)
}

fn prune_snapshots(dir: &Path, limit: usize) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    let mut names: Vec<String> = entries
        .flatten()
        .filter(|entry| entry.path().is_file())
        .filter_map(|entry| entry.file_name().to_str().map(str::to_string))
        .filter(|name| name.starts_with("snapshot-") && name.ends_with(".json"))
        .collect();
    names.sort();
    while names.len() > limit {
        let oldest = names.remove(0);
        let _ = fs::remove_file(dir.join(oldest));
    }
}

/// `.bak` her yazımda ezilir; anlık görüntüler ise en çok 2 dakikada bir alınır.
fn snapshot_spec(root: &Path, id: &str, current: &Path) -> Result<(), String> {
    let dir = backups_dir(root, id);
    fs::create_dir_all(&dir).map_err(|error| format!("Yedek klasörü açılamadı: {error}"))?;

    let newest = fs::read_dir(&dir)
        .map_err(|error| format!("Yedek klasörü okunamadı: {error}"))?
        .flatten()
        .filter_map(|entry| entry.metadata().ok()?.modified().ok())
        .max();

    if let Some(modified) = newest {
        if modified
            .elapsed()
            .map(|age| age.as_secs() < SNAPSHOT_INTERVAL_SECS)
            .unwrap_or(false)
        {
            return Ok(());
        }
    }

    let destination = dir.join(format!("snapshot-{}.json", now_millis()));
    fs::copy(current, &destination).map_err(|error| format!("Anlık görüntü yazılamadı: {error}"))?;
    prune_snapshots(&dir, SNAPSHOT_LIMIT);
    Ok(())
}

fn latest_snapshot(root: &Path, id: &str) -> Option<PathBuf> {
    let dir = backups_dir(root, id);
    let entries = fs::read_dir(&dir).ok()?;
    entries
        .flatten()
        .filter(|entry| entry.path().is_file())
        .filter_map(|entry| {
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with("snapshot-") && name.ends_with(".json") {
                Some((name, entry.path()))
            } else {
                None
            }
        })
        .max_by(|left, right| left.0.cmp(&right.0))
        .map(|(_, path)| path)
}

fn copy_dir_all(source: &Path, target: &Path) -> Result<(), String> {
    fs::create_dir_all(target).map_err(|error| format!("Klasör oluşturulamadı: {error}"))?;
    for entry in fs::read_dir(source).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        let path = entry.path();
        let destination = target.join(entry.file_name());
        if path.is_dir() {
            copy_dir_all(&path, &destination)?;
        } else {
            fs::copy(&path, &destination)
                .map_err(|error| format!("Varlık kopyalanamadı: {error}"))?;
        }
    }
    Ok(())
}

fn rewrite_asset_paths(value: &mut Value, old_id: &str, new_id: &str) {
    match value {
        Value::String(text) => {
            *text = text.replace(
                &format!("studio/{old_id}/"),
                &format!("studio/{new_id}/"),
            );
        }
        Value::Array(items) => {
            for item in items {
                rewrite_asset_paths(item, old_id, new_id);
            }
        }
        Value::Object(map) => {
            for item in map.values_mut() {
                rewrite_asset_paths(item, old_id, new_id);
            }
        }
        _ => {}
    }
}

fn collect_strings(value: &Value, out: &mut HashSet<String>) {
    match value {
        Value::String(text) => {
            out.insert(text.clone());
        }
        Value::Array(items) => {
            for item in items {
                collect_strings(item, out);
            }
        }
        Value::Object(map) => {
            for item in map.values() {
                collect_strings(item, out);
            }
        }
        _ => {}
    }
}

fn rewrite_strings(value: &mut Value, map: &HashMap<String, String>) {
    match value {
        Value::String(text) => {
            if let Some(next) = map.get(text) {
                *text = next.clone();
            }
        }
        Value::Array(items) => {
            for item in items {
                rewrite_strings(item, map);
            }
        }
        Value::Object(object) => {
            for item in object.values_mut() {
                rewrite_strings(item, map);
            }
        }
        _ => {}
    }
}

fn is_safe_relative(path: &Path) -> bool {
    !path.is_absolute()
        && path.components().all(|component| {
            !matches!(
                component,
                Component::ParentDir | Component::RootDir | Component::Prefix(_)
            )
        })
}

fn relative_to(root: &Path, path: &Path) -> Option<String> {
    let relative = path.strip_prefix(root).ok()?;
    Some(
        relative
            .components()
            .map(|component| component.as_os_str().to_string_lossy().to_string())
            .collect::<Vec<_>>()
            .join("/"),
    )
}

fn make_copy_id(name: &str) -> String {
    let filtered: String = name
        .chars()
        .map(|character| character.to_ascii_lowercase())
        .filter_map(|character| {
            if character.is_ascii_alphanumeric() {
                Some(character)
            } else if character == ' ' || character == '-' || character == '_' {
                Some('-')
            } else {
                None
            }
        })
        .collect();
    let trimmed = filtered.trim_matches('-');
    let base = if trimmed.is_empty() {
        "proje"
    } else {
        &trimmed[..trimmed.len().min(36)]
    };
    format!("{base}-kopya-{}", now_millis())
}

fn find_in_path(name: &str) -> Option<PathBuf> {
    let output = Command::new("where.exe").arg(name).output().ok()?;
    if !output.status.success() {
        return None;
    }
    String::from_utf8_lossy(&output.stdout)
        .lines()
        .map(str::trim)
        .find(|line| !line.is_empty())
        .map(PathBuf::from)
        .filter(|path| path.is_file())
}

fn antalia_path() -> Option<PathBuf> {
    if let Ok(value) = std::env::var("ANTALIA_MINI") {
        let path = PathBuf::from(value);
        if path.is_file() {
            return Some(path);
        }
    }

    if let Some(path) = find_in_path("antalia-mini.exe").or_else(|| find_in_path("antalia-mini")) {
        return Some(path);
    }

    let mut candidates: Vec<PathBuf> = Vec::new();
    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        for version in ["Python313", "Python312", "Python311", "Python310"] {
            candidates.push(
                PathBuf::from(&local)
                    .join("Programs")
                    .join("Python")
                    .join(version)
                    .join("Scripts")
                    .join("antalia-mini.exe"),
            );
        }
    }
    if let Ok(profile) = std::env::var("USERPROFILE") {
        for version in ["Python313", "Python312", "Python311"] {
            candidates.push(
                PathBuf::from(&profile)
                    .join("AppData")
                    .join("Roaming")
                    .join("Python")
                    .join(version)
                    .join("Scripts")
                    .join("antalia-mini.exe"),
            );
        }
    }

    candidates.into_iter().find(|path| path.is_file())
}

fn python_candidates() -> Vec<PathBuf> {
    let mut candidates: Vec<PathBuf> = Vec::new();

    for key in ["KADRAJ_PYTHON", "PYTHON"] {
        if let Ok(value) = std::env::var(key) {
            let path = PathBuf::from(value);
            if path.is_file() {
                candidates.push(path);
            }
        }
    }

    if let Ok(local) = std::env::var("LOCALAPPDATA") {
        for version in ["Python313", "Python312", "Python311", "Python310"] {
            candidates.push(
                PathBuf::from(&local)
                    .join("Programs")
                    .join("Python")
                    .join(version)
                    .join("python.exe"),
            );
        }
    }
    if let Ok(profile) = std::env::var("USERPROFILE") {
        for version in ["Python313", "Python312", "Python311"] {
            candidates.push(
                PathBuf::from(&profile)
                    .join("AppData")
                    .join("Local")
                    .join("Programs")
                    .join("Python")
                    .join(version)
                    .join("python.exe"),
            );
        }
    }
    if let Some(path) = find_in_path("python.exe").or_else(|| find_in_path("python")) {
        candidates.push(path);
    }

    let mut unique: Vec<PathBuf> = Vec::new();
    for path in candidates {
        // Microsoft Store takma adı yalnızca mağazayı açar; gerçek Python değildir.
        if !path.is_file() || path.to_string_lossy().contains("WindowsApps") {
            continue;
        }
        if !unique.iter().any(|existing| existing == &path) {
            unique.push(path);
        }
    }
    unique
}

/// Her aday Python'u tek seferde tarar; modülü bulunan ilk yorumlayıcıyı döndürür.
fn detect_python_modules(modules: &[&str]) -> HashMap<String, PathBuf> {
    let mut found: HashMap<String, PathBuf> = HashMap::new();
    let script = "import importlib.util as u, sys; print('|'.join(name for name in sys.argv[1:] if u.find_spec(name)))";

    for candidate in python_candidates() {
        if found.len() == modules.len() {
            break;
        }
        let mut command = Command::new(&candidate);
        command
            .arg("-c")
            .arg(script)
            .args(modules)
            .stdin(Stdio::null())
            .stdout(Stdio::piped())
            .stderr(Stdio::null());
        #[cfg(target_os = "windows")]
        command.creation_flags(CREATE_NO_WINDOW);

        let Ok(output) = command.output() else {
            continue;
        };
        if !output.status.success() {
            continue;
        }
        let text = String::from_utf8_lossy(&output.stdout);
        for name in text.split('|').map(str::trim) {
            if modules.contains(&name) && !found.contains_key(name) {
                found.insert(name.to_string(), candidate.clone());
            }
        }
    }

    found
}

fn python_install_hint() -> &'static str {
    "Python 3 bulunamadı; python.org üzerinden kur."
}

fn tts_engine_statuses() -> Vec<TtsEngineStatus> {
    let pythons = detect_python_modules(&["ema_lightning", "piper"]);
    let has_python = !python_candidates().is_empty();
    let antalia_ready = antalia_path().is_some();
    let ema_python = pythons.get("ema_lightning");
    let piper_python = pythons.get("piper");

    let ema_detail = if ema_python.is_some() {
        "Doğal Türkçe, 48 kHz. Model ilk kullanımda indirilir.".to_string()
    } else if has_python {
        "pip install ema-lightning".to_string()
    } else {
        python_install_hint().to_string()
    };
    let piper_detail = if piper_python.is_some() {
        "DFKI medium, hafif ve hızlı. Model ilk kullanımda indirilir.".to_string()
    } else if has_python {
        "pip install piper-tts".to_string()
    } else {
        python_install_hint().to_string()
    };

    vec![
        TtsEngineStatus {
            id: "antalia".into(),
            label: "Antalia-2 Mini".into(),
            ready: antalia_ready,
            detail: if antalia_ready {
                "Hızlı ve hafif yerel motor.".into()
            } else {
                "pip install antalia-mini".into()
            },
        },
        TtsEngineStatus {
            id: "ema-lightning".into(),
            label: "EMA Lightning".into(),
            ready: ema_python.is_some(),
            detail: ema_detail,
        },
        TtsEngineStatus {
            id: "piper".into(),
            label: "Piper DFKI".into(),
            ready: piper_python.is_some(),
            detail: piper_detail,
        },
    ]
}

fn asset_item(root: &Path, path: &Path) -> Option<AssetItem> {
    let relative = path.strip_prefix(root).ok()?;
    let path_string = relative
        .components()
        .map(|component| component.as_os_str().to_string_lossy().to_string())
        .collect::<Vec<_>>()
        .join("/");
    let label = path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("asset")
        .to_string();
    let group = relative
        .components()
        .next()
        .map(|component| component.as_os_str().to_string_lossy().to_string())
        .unwrap_or_else(|| "Diğer".into());

    Some(AssetItem {
        path: path_string,
        label,
        group,
    })
}

#[tauri::command]
fn get_environment() -> Result<Environment, String> {
    let root = project_root()?;

    let node_version = Command::new("node")
        .arg("--version")
        .output()
        .ok()
        .filter(|output| output.status.success())
        .map(|output| String::from_utf8_lossy(&output.stdout).trim().to_string());
    let node_supported = node_version
        .as_deref()
        .map(node_version_supported)
        .unwrap_or(false);

    let tts_engines = tts_engine_statuses();
    let antalia_ready = tts_engines
        .iter()
        .any(|engine| engine.id == "antalia" && engine.ready);

    Ok(Environment {
        project_root: root.to_string_lossy().to_string(),
        out_dir: root.join("out").to_string_lossy().to_string(),
        node_version,
        node_supported,
        antalia_ready,
        tts_engines,
        version: env!("CARGO_PKG_VERSION").to_string(),
    })
}

#[tauri::command]
fn list_assets() -> Result<AssetLibrary, String> {
    let root = project_root()?.join("public");
    let mut images: Vec<AssetItem> = Vec::new();
    let mut audio: Vec<AssetItem> = Vec::new();

    if !root.is_dir() {
        return Ok(AssetLibrary { images, audio });
    }

    let mut stack: Vec<PathBuf> = vec![root.clone()];
    while let Some(dir) = stack.pop() {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let name = entry.file_name().to_string_lossy().to_string();
            if name.starts_with('.') {
                continue;
            }
            if path.is_dir() {
                stack.push(path);
                continue;
            }
            let extension = path
                .extension()
                .and_then(|value| value.to_str())
                .map(str::to_ascii_lowercase)
                .unwrap_or_default();
            let item = match extension.as_str() {
                "png" | "jpg" | "jpeg" | "webp" | "avif" => asset_item(&root, &path),
                "wav" | "mp3" | "m4a" | "ogg" | "flac" => asset_item(&root, &path),
                _ => None,
            };
            if let Some(item) = item {
                if matches!(extension.as_str(), "png" | "jpg" | "jpeg" | "webp" | "avif") {
                    images.push(item);
                } else {
                    audio.push(item);
                }
            }
        }
    }

    images.sort_by(|left, right| left.path.cmp(&right.path));
    audio.sort_by(|left, right| left.path.cmp(&right.path));

    Ok(AssetLibrary { images, audio })
}

#[tauri::command]
fn list_projects() -> Result<Vec<Value>, String> {
    let root = project_root()?;
    let dir = root.join("studio-projects");
    let mut items: Vec<Value> = Vec::new();

    if dir.is_dir() {
        let entries = fs::read_dir(&dir).map_err(|error| error.to_string())?;
        for entry in entries.flatten() {
            let path = entry.path();
            if path.extension().and_then(|value| value.to_str()) != Some("json") {
                continue;
            }
            let Ok(text) = fs::read_to_string(&path) else {
                continue;
            };
            let Ok(spec) = serde_json::from_str::<Value>(&text) else {
                continue;
            };
            let id = spec
                .get("id")
                .and_then(Value::as_str)
                .unwrap_or("")
                .to_string();
            if id.is_empty() {
                continue;
            }
            items.push(json!({
                "id": id,
                "name": spec.get("name").cloned().unwrap_or_else(|| json!("Adsız proje")),
                "template": spec.get("template").cloned().unwrap_or_else(|| json!("editorial")),
                "updatedAt": spec.get("updatedAt").cloned().unwrap_or_else(|| json!("")),
                "sceneCount": spec
                    .get("scenes")
                    .and_then(Value::as_array)
                    .map(|scenes| scenes.len())
                    .unwrap_or(0),
            }));
        }
    }

    items.sort_by(|left, right| {
        let left = left.get("updatedAt").and_then(Value::as_str).unwrap_or("");
        let right = right.get("updatedAt").and_then(Value::as_str).unwrap_or("");
        right.cmp(left)
    });

    Ok(items)
}

#[tauri::command]
fn load_project(id: String) -> Result<Value, String> {
    validate_id(&id)?;
    let root = project_root()?;
    let path = root.join("studio-projects").join(format!("{id}.json"));
    let text = fs::read_to_string(&path).map_err(|error| format!("Proje okunamadı: {error}"))?;
    serde_json::from_str(&text).map_err(|error| format!("Proje JSON hatası: {error}"))
}

#[tauri::command]
fn save_project(spec: Value) -> Result<String, String> {
    let root = project_root()?;
    let path = write_spec(&root, &spec)?;
    Ok(path.to_string_lossy().to_string())
}

#[tauri::command]
fn delete_project(id: String) -> Result<(), String> {
    validate_id(&id)?;
    let root = project_root()?;
    let projects = root.join("studio-projects");
    let path = projects.join(format!("{id}.json"));
    if path.exists() {
        fs::remove_file(&path).map_err(|error| error.to_string())?;
    }
    let backup = projects.join(format!("{id}.json.bak"));
    if backup.exists() {
        fs::remove_file(&backup).map_err(|error| error.to_string())?;
    }
    let snapshots = backups_dir(&root, &id);
    if snapshots.exists() {
        fs::remove_dir_all(&snapshots).map_err(|error| error.to_string())?;
    }
    let assets = root.join("public").join("studio").join(&id);
    if assets.exists() {
        fs::remove_dir_all(&assets).map_err(|error| error.to_string())?;
    }
    Ok(())
}

#[tauri::command]
fn duplicate_project(id: String) -> Result<Value, String> {
    validate_id(&id)?;
    let root = project_root()?;
    let source_path = root.join("studio-projects").join(format!("{id}.json"));
    let text =
        fs::read_to_string(&source_path).map_err(|error| format!("Proje okunamadı: {error}"))?;
    let mut spec: Value =
        serde_json::from_str(&text).map_err(|error| format!("Proje JSON hatası: {error}"))?;

    let name = spec
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or("Proje")
        .to_string();
    let new_id = make_copy_id(&name);
    validate_id(&new_id)?;

    let assets_source = root.join("public").join("studio").join(&id);
    let assets_target = root.join("public").join("studio").join(&new_id);
    if assets_source.is_dir() {
        copy_dir_all(&assets_source, &assets_target)?;
    }

    rewrite_asset_paths(&mut spec, &id, &new_id);
    if let Some(object) = spec.as_object_mut() {
        object.insert("id".into(), json!(new_id));
        object.insert("name".into(), json!(format!("{name} (kopya)")));
    }

    write_spec(&root, &spec)?;
    Ok(spec)
}

#[tauri::command]
fn restore_project_backup(id: String) -> Result<Value, String> {
    validate_id(&id)?;
    let root = project_root()?;
    let legacy = root
        .join("studio-projects")
        .join(format!("{id}.json.bak"));
    let source = latest_snapshot(&root, &id).or_else(|| legacy.is_file().then_some(legacy));

    let source = source.ok_or("Bu proje için henüz bir yedek yok.")?;
    let text = fs::read_to_string(&source)
        .map_err(|error| format!("Yedek okunamadı: {error}"))?;
    let spec: Value =
        serde_json::from_str(&text).map_err(|error| format!("Yedek JSON hatası: {error}"))?;
    let spec_id = spec.get("id").and_then(Value::as_str).unwrap_or("");
    if spec_id != id {
        return Err("Yedek farklı bir projeye ait; geri yükleme durduruldu.".into());
    }
    write_spec(&root, &spec)?;
    Ok(spec)
}

#[tauri::command]
fn list_renders() -> Result<Vec<Value>, String> {
    let root = project_root()?;
    let dir = root.join("out");
    let mut items: Vec<Value> = Vec::new();
    if !dir.is_dir() {
        return Ok(items);
    }
    let entries = fs::read_dir(&dir).map_err(|error| error.to_string())?;
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|value| value.to_str()) != Some("mp4") {
            continue;
        }
        let metadata = entry.metadata().ok();
        let size = metadata.as_ref().map(|item| item.len()).unwrap_or(0);
        let modified = metadata
            .and_then(|item| item.modified().ok())
            .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
            .map(|duration| duration.as_millis() as u64)
            .unwrap_or(0);
        items.push(json!({
            "name": path.file_name().and_then(|value| value.to_str()).unwrap_or("video.mp4"),
            "path": path.to_string_lossy().to_string(),
            "size": size,
            "modified": modified,
        }));
    }
    items.sort_by(|left, right| {
        let left = left.get("modified").and_then(Value::as_u64).unwrap_or(0);
        let right = right.get("modified").and_then(Value::as_u64).unwrap_or(0);
        right.cmp(&left)
    });
    Ok(items)
}

#[tauri::command]
fn export_project(id: String, target_dir: String) -> Result<String, String> {
    validate_id(&id)?;
    let root = project_root()?;
    let source = root.join("studio-projects").join(format!("{id}.json"));
    let text =
        fs::read_to_string(&source).map_err(|error| format!("Proje okunamadı: {error}"))?;
    let mut spec: Value =
        serde_json::from_str(&text).map_err(|error| format!("Proje JSON hatası: {error}"))?;

    let export_dir = PathBuf::from(target_dir).join(format!("kadraj-{id}"));
    fs::create_dir_all(&export_dir).map_err(|error| error.to_string())?;

    let assets = root.join("public").join("studio").join(&id);
    if assets.is_dir() {
        copy_dir_all(&assets, &export_dir.join("assets"))?;
    }

    // Proje kendi klasörü dışındaki bir varlığa işaret ediyorsa (eski proje,
    // paylaşılan kütüphane vb.) dosyayı pakete kopyala ve yolu yeniden yaz.
    let public = root.join("public");
    let adopted_dir = export_dir.join("assets").join("adopted");
    let own_prefix = format!("studio/{id}/");
    let mut references: HashSet<String> = HashSet::new();
    collect_strings(&spec, &mut references);
    let mut rewrites: HashMap<String, String> = HashMap::new();

    for reference in references {
        if reference.is_empty() || reference.starts_with(&own_prefix) {
            continue;
        }
        let relative = PathBuf::from(reference.replace('\\', "/"));
        if !is_safe_relative(&relative) {
            continue;
        }
        let source_path = public.join(&relative);
        if !source_path.is_file() {
            continue;
        }
        fs::create_dir_all(&adopted_dir).map_err(|error| error.to_string())?;
        let original = source_path
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or("asset");
        let safe = sanitize_file_name(original);
        let candidate = unique_name(&adopted_dir, &safe);
        fs::copy(&source_path, adopted_dir.join(&candidate))
            .map_err(|error| format!("Varlık pakete kopyalanamadı: {error}"))?;
        rewrites.insert(
            reference,
            format!("studio/{id}/adopted/{candidate}"),
        );
    }

    if !rewrites.is_empty() {
        rewrite_strings(&mut spec, &rewrites);
    }

    let pretty = serde_json::to_string_pretty(&spec).map_err(|error| error.to_string())?;
    fs::write(export_dir.join("project.json"), pretty)
        .map_err(|error| format!("Proje yazılamadı: {error}"))?;

    Ok(export_dir.to_string_lossy().to_string())
}

#[tauri::command]
fn import_project(source_dir: String) -> Result<Value, String> {
    let dir = PathBuf::from(&source_dir);
    let project_file = if dir.join("project.json").is_file() {
        dir.join("project.json")
    } else {
        return Err("Seçilen klasörde project.json bulunamadı.".into());
    };
    let text = fs::read_to_string(&project_file)
        .map_err(|error| format!("Proje okunamadı: {error}"))?;
    let mut spec: Value =
        serde_json::from_str(&text).map_err(|error| format!("Proje JSON hatası: {error}"))?;

    let name = spec
        .get("name")
        .and_then(Value::as_str)
        .unwrap_or("İçe aktarılan proje")
        .to_string();
    let new_id = make_copy_id(&name);
    validate_id(&new_id)?;

    if let Some(old_id) = spec.get("id").and_then(Value::as_str).map(str::to_string) {
        rewrite_asset_paths(&mut spec, &old_id, &new_id);
    }
    if let Some(object) = spec.as_object_mut() {
        object.insert("id".into(), json!(new_id));
        object.insert("name".into(), json!(name));
    }

    let root = project_root()?;
    let assets = dir.join("assets");
    if assets.is_dir() {
        let target = root.join("public").join("studio").join(&new_id);
        copy_dir_all(&assets, &target)?;
    }
    write_spec(&root, &spec)?;
    Ok(spec)
}

#[tauri::command]
fn cleanup_orphans(delete: bool) -> Result<Value, String> {
    let root = project_root()?;
    let projects_dir = root.join("studio-projects");
    let public_dir = root.join("public");
    let studio_dir = public_dir.join("studio");

    let mut references: HashSet<String> = HashSet::new();
    let mut project_files: Vec<PathBuf> = Vec::new();
    if projects_dir.is_dir() {
        let mut stack = vec![projects_dir.clone()];
        while let Some(dir) = stack.pop() {
            let Ok(entries) = fs::read_dir(&dir) else {
                continue;
            };
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    stack.push(path);
                    continue;
                }
                let name = entry.file_name().to_string_lossy().to_string();
                if name.ends_with(".json") || name.ends_with(".json.bak") {
                    project_files.push(path);
                }
            }
        }
    }
    // Aktif projeler, `.bak` yedekleri ve anlık görüntüler aynı varlıklara
    // işaret edebilir; hepsi referans kaynağı sayılır.
    for path in project_files {
        if let Ok(text) = fs::read_to_string(&path) {
            if let Ok(spec) = serde_json::from_str::<Value>(&text) {
                collect_strings(&spec, &mut references);
            }
        }
    }

    let mut files: Vec<Value> = Vec::new();
    let mut total_size: u64 = 0;
    if studio_dir.is_dir() {
        let mut stack = vec![studio_dir.clone()];
        while let Some(dir) = stack.pop() {
            let Ok(entries) = fs::read_dir(&dir) else {
                continue;
            };
            for entry in entries.flatten() {
                let path = entry.path();
                if path.is_dir() {
                    stack.push(path);
                    continue;
                }
                let Some(relative) = relative_to(&public_dir, &path) else {
                    continue;
                };
                if references.contains(&relative) {
                    continue;
                }
                let size = entry.metadata().map(|item| item.len()).unwrap_or(0);
                total_size += size;
                files.push(json!({
                    "path": relative,
                    "size": size,
                }));
            }
        }
    }

    if delete {
        for item in &files {
            if let Some(path) = item.get("path").and_then(Value::as_str) {
                let _ = fs::remove_file(public_dir.join(path));
            }
        }
    }

    files.sort_by(|left, right| {
        let left = left.get("path").and_then(Value::as_str).unwrap_or("");
        let right = right.get("path").and_then(Value::as_str).unwrap_or("");
        left.cmp(right)
    });

    Ok(json!({
        "files": files,
        "totalSize": total_size,
        "deleted": delete,
    }))
}

#[tauri::command]
fn import_asset(project_id: String, source_path: String, kind: String) -> Result<String, String> {
    validate_id(&project_id)?;
    let folder = match kind.as_str() {
        "image" => "shots",
        "audio" => "audio",
        _ => return Err("Bilinmeyen varlık türü.".into()),
    };

    let root = project_root()?;
    let public = root.join("public");
    let requested = PathBuf::from(&source_path);
    let source = if requested.is_absolute() {
        requested
    } else {
        if requested
            .components()
            .any(|component| matches!(component, std::path::Component::ParentDir))
        {
            return Err("Varlık yolu proje klasörünün dışına çıkamaz.".into());
        }
        public.join(requested)
    };
    if !source.is_file() {
        return Err("Kaynak dosya bulunamadı.".into());
    }

    let dest_dir = public
        .join("studio")
        .join(&project_id)
        .join(folder);
    fs::create_dir_all(&dest_dir).map_err(|error| error.to_string())?;

    let original = source
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("asset");
    let safe = sanitize_file_name(original);
    let candidate = unique_name(&dest_dir, &safe);
    fs::copy(&source, dest_dir.join(&candidate))
        .map_err(|error| format!("Dosya kopyalanamadı: {error}"))?;

    Ok(format!("studio/{project_id}/{folder}/{candidate}"))
}

/// Harici TTS sürecini çalıştırır, çıktıyı doğrular ve süre aşımında ağacı kapatır.
fn run_tts_command(
    mut command: Command,
    output: &Path,
    label: &str,
    timeout: Duration,
) -> Result<(), String> {
    command
        .stdin(Stdio::null())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(target_os = "windows")]
    command.creation_flags(CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP);

    let mut child = command
        .spawn()
        .map_err(|error| format!("{label} çalıştırılamadı: {error}"))?;
    let stdout_pipe = child.stdout.take();
    let stderr_pipe = child.stderr.take();
    let stdout_reader = std::thread::spawn(move || {
        let mut buffer = String::new();
        if let Some(mut pipe) = stdout_pipe {
            let _ = pipe.read_to_string(&mut buffer);
        }
        buffer
    });
    let stderr_reader = std::thread::spawn(move || {
        let mut buffer = String::new();
        if let Some(mut pipe) = stderr_pipe {
            let _ = pipe.read_to_string(&mut buffer);
        }
        buffer
    });

    let deadline = Instant::now() + timeout;
    let status = loop {
        match child.try_wait() {
            Ok(Some(status)) => break status,
            Ok(None) => {
                if Instant::now() >= deadline {
                    kill_process_tree(child.id());
                    let _ = child.wait();
                    let _ = stdout_reader.join();
                    let _ = stderr_reader.join();
                    let _ = fs::remove_file(output);
                    return Err(format!(
                        "{label} {} saniye içinde yanıt vermedi; işlem durduruldu.",
                        timeout.as_secs()
                    ));
                }
                std::thread::sleep(Duration::from_millis(150));
            }
            Err(error) => {
                let _ = child.kill();
                let _ = stdout_reader.join();
                let _ = stderr_reader.join();
                return Err(format!("{label} durumu okunamadı: {error}"));
            }
        }
    };

    let stdout = stdout_reader.join().unwrap_or_default();
    let stderr = stderr_reader.join().unwrap_or_default();

    if !status.success() {
        let _ = fs::remove_file(output);
        let mut lines: Vec<&str> = stderr
            .lines()
            .chain(stdout.lines())
            .map(str::trim)
            .filter(|line| !line.is_empty())
            .collect();
        if lines.len() > 6 {
            lines = lines.split_off(lines.len() - 6);
        }
        let detail = lines.join(" · ");
        let code = status
            .code()
            .map(|value| value.to_string())
            .unwrap_or_else(|| "bilinmiyor".into());
        return Err(if detail.is_empty() {
            format!("{label} ses üretemedi (çıkış kodu {code}).")
        } else {
            format!("{label} ses üretemedi (çıkış kodu {code}): {detail}")
        });
    }
    if !output.exists() {
        let detail = stderr
            .lines()
            .map(str::trim)
            .filter(|line| !line.is_empty())
            .last()
            .unwrap_or("çıktı yok");
        return Err(format!("Ses dosyası oluşmadı: {detail}"));
    }
    Ok(())
}

fn generate_with_antalia(text: &str, speed: f32, output: &Path) -> Result<(), String> {
    let executable = antalia_path().ok_or(
        "Antalia-2 Mini bulunamadı. `pip install antalia-mini` ile kur ya da ANTALIA_MINI ortam değişkenini ayarla.",
    )?;

    let mut command = Command::new(executable);
    command
        .arg("-o")
        .arg(output)
        .arg("--speed")
        .arg(format!("{speed:.2}"))
        .arg("--seed")
        .arg("0")
        .arg(text);
    run_tts_command(command, output, "Antalia-2 Mini", Duration::from_secs(120))
}

fn generate_with_python(
    root: &Path,
    engine: &str,
    text: &str,
    speed: f32,
    output: &Path,
) -> Result<(), String> {
    let (module, label, install) = if engine == "ema-lightning" {
        ("ema_lightning", "EMA Lightning", "ema-lightning")
    } else {
        ("piper", "Piper", "piper-tts")
    };
    let python = detect_python_modules(&[module])
        .get(module)
        .cloned()
        .ok_or_else(|| format!("{label} için Python paketi bulunamadı (`pip install {install}`)."))?;

    let script = root.join("tools").join("tts").join("kadraj_tts.py");
    if !script.is_file() {
        return Err("TTS yardımcı betiği bulunamadı: tools/tts/kadraj_tts.py".into());
    }

    let text_file = output.with_extension("txt");
    fs::write(&text_file, text.as_bytes())
        .map_err(|error| format!("Seslendirme metni yazılamadı: {error}"))?;

    let script_engine = if engine == "ema-lightning" { "ema" } else { "piper" };
    let mut command = Command::new(python);
    command
        .arg(&script)
        .arg("--engine")
        .arg(script_engine)
        .arg("--text-file")
        .arg(&text_file)
        .arg("--out")
        .arg(output)
        .arg("--speed")
        .arg(format!("{speed:.2}"))
        .arg("--seed")
        .arg("0");

    let result = run_tts_command(command, output, label, Duration::from_secs(300));
    let _ = fs::remove_file(&text_file);
    result
}

fn generate_voiceover_sync(
    project_id: String,
    text: String,
    speed: f32,
    engine: Option<String>,
) -> Result<String, String> {
    validate_id(&project_id)?;
    let text = text.trim();
    if text.is_empty() {
        return Err("Seslendirme metni boş olamaz.".into());
    }
    if text.chars().count() > 2000 {
        return Err("Seslendirme metni çok uzun (en fazla 2000 karakter).".into());
    }

    let engine = engine
        .as_deref()
        .map(str::trim)
        .filter(|value| !value.is_empty())
        .unwrap_or("antalia")
        .to_string();
    if !matches!(engine.as_str(), "antalia" | "ema-lightning" | "piper") {
        return Err(format!("Bilinmeyen seslendirme motoru: {engine}"));
    }

    let root = project_root()?;
    let dir = root
        .join("public")
        .join("studio")
        .join(&project_id)
        .join("audio");
    fs::create_dir_all(&dir).map_err(|error| error.to_string())?;

    let file_name = format!("vo-{}.wav", now_millis());
    let output = dir.join(&file_name);
    let speed = speed.clamp(0.8, 1.2);

    match engine.as_str() {
        "antalia" => generate_with_antalia(text, speed, &output)?,
        "ema-lightning" | "piper" => generate_with_python(&root, &engine, text, speed, &output)?,
        _ => unreachable!("motor yukarıda doğrulandı"),
    }

    if !output.exists() {
        return Err("Ses dosyası oluşmadı.".into());
    }

    Ok(format!("studio/{project_id}/audio/{file_name}"))
}

#[tauri::command]
async fn generate_voiceover(
    project_id: String,
    text: String,
    speed: f32,
    engine: Option<String>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        generate_voiceover_sync(project_id, text, speed, engine)
    })
    .await
    .map_err(|error| error.to_string())?
}

fn render_project_sync(
    app: AppHandle,
    spec: Value,
    output_name: Option<String>,
    quality: Option<String>,
) -> Result<String, String> {
    let root = project_root()?;
    let id = spec
        .get("id")
        .and_then(Value::as_str)
        .ok_or("Spec içinde id bulunamadı.")?
        .to_string();
    validate_id(&id)?;
    let _claim = claim_render(&id)?;
    let preset = quality
        .as_deref()
        .filter(|value| matches!(*value, "draft" | "balanced" | "high"))
        .unwrap_or("balanced")
        .to_string();

    let spec_path = write_spec(&root, &spec)?;
    let out_dir = root.join("out");
    fs::create_dir_all(&out_dir).map_err(|error| error.to_string())?;

    let file_name = match output_name {
        Some(name) if !name.trim().is_empty() => {
            let safe = sanitize_file_name(name.trim());
            if safe.to_ascii_lowercase().ends_with(".mp4") {
                safe
            } else {
                format!("{safe}.mp4")
            }
        }
        _ => format!("{id}-{}.mp4", now_millis()),
    };
    let file_name = unique_name(&out_dir, &file_name);
    let out_path = out_dir.join(file_name);

    let mut node_command = Command::new("node");
    node_command
        .arg(root.join("tools").join("render-spec.mjs"))
        .arg(&spec_path)
        .arg(&out_path)
        .arg("StudioFilm")
        .arg(&preset)
        .current_dir(&root)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(target_os = "windows")]
    node_command.creation_flags(CREATE_NO_WINDOW | CREATE_NEW_PROCESS_GROUP);
    let mut child = node_command
        .spawn()
        .map_err(|error| format!("Node başlatılamadı: {error}"))?;

    if let Ok(mut map) = active_renders().lock() {
        map.insert(id.clone(), child.id());
    }
    let registration = RenderRegistration { id: id.clone() };

    let stdout = child.stdout.take().ok_or("Render çıktısı okunamadı.")?;
    let stderr = child.stderr.take();

    let stderr_thread = stderr.map(|stderr| {
        let app = app.clone();
        let id = id.clone();
        std::thread::spawn(move || {
            for line in BufReader::new(stderr).lines().map_while(Result::ok) {
                app.emit("render-log", json!({ "id": &id, "line": line }))
                    .ok();
            }
        })
    });

    let mut error_message: Option<String> = None;

    for line in BufReader::new(stdout).lines().map_while(Result::ok) {
        let Ok(event) = serde_json::from_str::<Value>(&line) else {
            app.emit("render-log", json!({ "id": &id, "line": line }))
                .ok();
            continue;
        };

        match event.get("type").and_then(Value::as_str) {
            Some("progress") => {
                app.emit(
                    "render-progress",
                    json!({
                        "id": &id,
                        "progress": event.get("progress").cloned().unwrap_or_else(|| json!(0.0)),
                        "renderedFrames": event.get("renderedFrames").cloned().unwrap_or_else(|| json!(0)),
                        "totalFrames": event.get("totalFrames").cloned().unwrap_or_else(|| json!(0)),
                    }),
                )
                .ok();
            }
            Some("stage") => {
                app.emit(
                    "render-stage",
                    json!({
                        "id": &id,
                        "stage": event.get("stage").cloned().unwrap_or_else(|| json!("")),
                        "message": event.get("message").cloned().unwrap_or_else(|| json!("")),
                    }),
                )
                .ok();
            }
            Some("log") => {
                if let Some(line) = event.get("line").and_then(Value::as_str) {
                    app.emit("render-log", json!({ "id": &id, "line": line }))
                        .ok();
                }
            }
            Some("error") => {
                error_message = event
                    .get("message")
                    .and_then(Value::as_str)
                    .map(str::to_string);
            }
            _ => {}
        }
    }

    let status = child.wait().map_err(|error| error.to_string())?;
    if let Some(handle) = stderr_thread {
        let _ = handle.join();
    }

    let was_cancelled = cancelled_renders()
        .lock()
        .map(|mut set| set.remove(&id))
        .unwrap_or(false);
    drop(registration);

    if was_cancelled {
        let _ = fs::remove_file(&out_path);
        return Err("Render iptal edildi.".into());
    }

    if !status.success() {
        return Err(error_message.unwrap_or_else(|| "Render başarısız oldu.".into()));
    }
    if !out_path.exists() {
        return Err("Render tamamlandı ancak çıktı dosyası bulunamadı.".into());
    }

    let output = out_path.to_string_lossy().to_string();
    app.emit("render-done", json!({ "id": &id, "output": &output }))
        .ok();
    Ok(output)
}

#[tauri::command]
async fn render_project(
    app: AppHandle,
    spec: Value,
    output_name: Option<String>,
    quality: Option<String>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        render_project_sync(app, spec, output_name, quality)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
fn cancel_render(id: String) -> bool {
    let pid = active_renders()
        .lock()
        .ok()
        .and_then(|mut map| map.remove(&id));
    if let Some(pid) = pid {
        if let Ok(mut set) = cancelled_renders().lock() {
            set.insert(id);
        }
        kill_process_tree(pid);
        true
    } else {
        false
    }
}

#[tauri::command]
fn quit_app(app: AppHandle) {
    if let Ok(map) = active_renders().lock() {
        for pid in map.values() {
            kill_process_tree(*pid);
        }
    }
    app.exit(0);
}

#[tauri::command]
fn open_path(path: String) -> Result<(), String> {
    let root = project_root()?;
    let candidate = PathBuf::from(&path);
    if !candidate.exists() {
        return Err("Yol bulunamadı.".into());
    }
    let canonical = candidate
        .canonicalize()
        .map_err(|error| format!("Yol çözümlenemedi: {error}"))?;
    let canonical_root = root
        .canonicalize()
        .map_err(|error| format!("Proje kökü çözümlenemedi: {error}"))?;
    if !canonical.starts_with(&canonical_root) {
        return Err("Yalnızca proje klasöründeki yollar açılabilir.".into());
    }

    #[cfg(target_os = "windows")]
    {
        let mut command = Command::new("explorer");
        if canonical.is_dir() {
            command.arg(&canonical);
        } else {
            command.arg("/select,").arg(&canonical);
        }
        #[cfg(target_os = "windows")]
        command.creation_flags(CREATE_NO_WINDOW);
        command
            .spawn()
            .map_err(|error| format!("Yol açılamadı: {error}"))?;
        return Ok(());
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = canonical;
        Err("Bu platformda yol açma desteklenmiyor.".into())
    }
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Asset protokolü yalnızca projenin public klasörüne erişebilsin.
            if let Ok(root) = project_root() {
                let _ = app.asset_protocol_scope().allow_directory(root.join("public"), true);
                let _ = app.asset_protocol_scope().allow_directory(root.join("out"), true);
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_environment,
            list_assets,
            list_projects,
            load_project,
            save_project,
            delete_project,
            duplicate_project,
            restore_project_backup,
            list_renders,
            export_project,
            import_project,
            cleanup_orphans,
            import_asset,
            generate_voiceover,
            render_project,
            cancel_render,
            quit_app,
            open_path
        ])
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let busy = active_renders()
                    .lock()
                    .map(|map| !map.is_empty())
                    .unwrap_or(false);
                if busy {
                    api.prevent_close();
                    let _ = window.emit("render-close-blocked", ());
                } else {
                    // Son düzenlemelerin kaydedilmesi için önce arayüze sor.
                    api.prevent_close();
                    let _ = window.emit("app-close-requested", ());
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("Kadraj başlatılamadı");
}
