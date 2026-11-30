use serde::Serialize;
use serde_json::{json, Value};
use std::collections::hash_map::DefaultHasher;
use std::collections::{HashMap, HashSet};
use std::fs;
use std::hash::{Hash, Hasher};
use std::io::{BufRead, BufReader, Read};
use std::path::{Component, Path, PathBuf};
use std::process::{Command, Stdio};
use std::sync::{Mutex, OnceLock};
use std::time::{Duration, Instant, SystemTime, UNIX_EPOCH};
use tauri::{AppHandle, Emitter, Manager, WindowEvent};
use unicode_normalization::UnicodeNormalization;

mod diagnostics;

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
#[serde(rename_all = "camelCase")]
struct HealthCheck {
    id: String,
    label: String,
    status: String,
    detail: String,
    fixable: bool,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct HealthReport {
    checks: Vec<HealthCheck>,
    ok: bool,
    checked_at: u64,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct RepairReport {
    actions: Vec<String>,
    health: HealthReport,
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
    videos: Vec<AssetItem>,
    audio: Vec<AssetItem>,
}

#[derive(Serialize)]
struct ThumbnailSet {
    cover: String,
    scenes: Vec<String>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct WhisperStatus {
    available: bool,
    installed: bool,
    ready: bool,
    model: String,
    models: Vec<String>,
    reason: Option<String>,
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
        if let Ok(mut cancelled) = cancelled_renders().lock() {
            cancelled.remove(&self.id);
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

/// Kuyruk istemcisi render başlamadan iptal isterse isteği token ile işaretler.
/// Token tüketilir; süresi geçenler bir sonraki iptalde temizlenir.
fn cancelled_render_tokens() -> &'static Mutex<HashMap<String, u128>> {
    static TOKENS: OnceLock<Mutex<HashMap<String, u128>>> = OnceLock::new();
    TOKENS.get_or_init(|| Mutex::new(HashMap::new()))
}

const RENDER_TOKEN_TTL_MS: u128 = 5 * 60 * 1000;

fn take_cancelled_token(token: &str) -> bool {
    cancelled_render_tokens()
        .lock()
        .map(|mut tokens| tokens.remove(token).is_some())
        .unwrap_or(false)
}

fn mark_cancelled_token(token: String) {
    if let Ok(mut tokens) = cancelled_render_tokens().lock() {
        let now = now_millis();
        tokens.retain(|_, created| now.saturating_sub(*created) < RENDER_TOKEN_TTL_MS);
        tokens.insert(token, now);
    }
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
        Some(22) => minor >= 18,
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
    for key in ["KADRAJ_ROOT", "MY_VIDEO_ROOT"] {
        if let Ok(value) = std::env::var(key) {
            let path = PathBuf::from(value);
            if path.join("package.json").is_file() {
                return Ok(path);
            }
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
                                .map(|name| name == "kadraj" || name == "my-video")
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

    Err("Kadraj proje kökü bulunamadı. Uygulamayı proje klasöründen çalıştır.".into())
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

const MAX_FILE_NAME_CHARS: usize = 120;

/// Windows'ta dosya adı olarak kullanılamayan ayrılmış adlar.
const RESERVED_FILE_NAMES: [&str; 22] = [
    "CON", "PRN", "AUX", "NUL", "COM1", "COM2", "COM3", "COM4", "COM5", "COM6", "COM7", "COM8",
    "COM9", "LPT1", "LPT2", "LPT3", "LPT4", "LPT5", "LPT6", "LPT7", "LPT8", "LPT9",
];

fn truncate_file_name(name: &str, max: usize) -> String {
    if name.chars().count() <= max {
        return name.to_string();
    }
    let (stem, extension) = match name.rfind('.') {
        Some(index) if index > 0 && name.len() - index <= 12 => (&name[..index], &name[index..]),
        _ => (name, ""),
    };
    let budget = max.saturating_sub(extension.chars().count());
    let stem: String = stem.chars().take(budget).collect();
    format!("{stem}{extension}")
}

fn escape_reserved_name(name: &str) -> String {
    let stem = name.split('.').next().unwrap_or(name);
    if RESERVED_FILE_NAMES
        .iter()
        .any(|reserved| stem.eq_ignore_ascii_case(reserved))
    {
        format!("_{name}")
    } else {
        name.to_string()
    }
}

/// Dosya adını Windows'ta güvenli biçime getirir.
///
/// Türkçe ve diğer Unicode harfler korunur (NFC normalizasyonu sonrası), yalnızca
/// yasak karakterler ve kontrol karakterleri atılır. Boşluklar tireye dönüşür;
/// sondaki nokta/boşluk kırpılır; ayrılmış adlar `_` önekiyle kaçırılır.
fn sanitize_name(name: &str, fallback: &str) -> String {
    let normalized: String = name.nfc().collect();
    let mut output = String::new();
    for character in normalized.chars() {
        if character.is_control()
            || matches!(
                character,
                '<' | '>' | ':' | '"' | '/' | '\\' | '|' | '?' | '*'
            )
        {
            continue;
        }
        output.push(character);
    }

    let mut output: String = output
        .trim_end_matches(|character: char| character == '.' || character.is_whitespace())
        .chars()
        .map(|character| {
            if character.is_whitespace() {
                '-'
            } else {
                character
            }
        })
        .collect();
    output = truncate_file_name(&output, MAX_FILE_NAME_CHARS);
    let output = output.trim_end_matches(['.', ' ']).to_string();
    let output = escape_reserved_name(&output);

    if output.is_empty() {
        fallback.to_string()
    } else {
        output
    }
}

fn sanitize_file_name(name: &str) -> String {
    sanitize_name(name, "video")
}

/// Projeye alınan varlık dosyaları için boş ad yedeği `asset` olur.
fn sanitize_asset_name(name: &str) -> String {
    sanitize_name(name, "asset")
}

fn copy_runtime(source: &Path, destination: &Path) -> std::io::Result<()> {
    let marker = destination.join(".runtime-version");
    let version = fs::read_to_string(source.join(".runtime-id"))?;
    if fs::read_to_string(&marker).ok().as_deref() == Some(version.as_str()) {
        return Ok(());
    }
    fn copy_tree(source: &Path, destination: &Path) -> std::io::Result<()> {
        fs::create_dir_all(destination)?;
        for entry in fs::read_dir(source)? {
            let entry = entry?;
            if entry.file_name() == ".runtime-files.json" {
                continue;
            }
            let target = destination.join(entry.file_name());
            if entry.file_type()?.is_dir() {
                copy_tree(&entry.path(), &target)?;
            } else {
                fs::copy(entry.path(), target)?;
            }
        }
        Ok(())
    }
    let manifest = ".runtime-files.json";
    let previous: Vec<String> = fs::read(destination.join(manifest))
        .ok()
        .and_then(|bytes| serde_json::from_slice(&bytes).ok())
        .unwrap_or_default();
    let current: Vec<String> = serde_json::from_slice(&fs::read(source.join(manifest))?)
        .map_err(|error| std::io::Error::new(std::io::ErrorKind::InvalidData, error))?;
    copy_tree(source, destination)?;
    let current: HashSet<String> = current.into_iter().collect();
    for relative in previous {
        let path = Path::new(&relative);
        // Yalnızca önceki paket manifestinin yönettiği motor dosyaları kaldırılır.
        if !current.contains(&relative)
            && is_safe_relative(path)
            && !relative.starts_with("public/studio/")
        {
            match fs::remove_file(destination.join(path)) {
                Ok(()) => {}
                Err(error) if error.kind() == std::io::ErrorKind::NotFound => {}
                Err(error) => return Err(error),
            }
        }
    }
    fs::copy(source.join(manifest), destination.join(manifest))?;
    fs::write(marker, version)
}

/// Render girdisi kullanıcı kaydından bağımsızdır ve işlem bitince temizlenir.
struct RenderInput(PathBuf);

impl Drop for RenderInput {
    fn drop(&mut self) {
        let _ = fs::remove_file(self.0.join("spec.json"));
        let _ = fs::remove_dir(&self.0);
    }
}

fn render_input(root: &Path, spec: &Value) -> Result<RenderInput, String> {
    let base = root.join(".cache").join("render-inputs");
    fs::create_dir_all(&base).map_err(|error| error.to_string())?;
    let nonce = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_err(|error| error.to_string())?
        .as_nanos();
    let dir = base.join(format!("job-{}-{nonce}", std::process::id()));
    fs::create_dir(&dir).map_err(|error| error.to_string())?;
    let input = RenderInput(dir);
    fs::write(
        input.0.join("spec.json"),
        serde_json::to_vec(spec).map_err(|error| error.to_string())?,
    )
    .map_err(|error| error.to_string())?;
    Ok(input)
}

#[derive(serde::Deserialize)]
#[serde(rename_all = "camelCase")]
struct RenderTemps {
    scratch: Vec<String>,
    retry: Vec<String>,
    ttl_days: u64,
}

fn render_temps() -> RenderTemps {
    serde_json::from_str(include_str!("../../tools/render-temps.json")).expect("render-temps.json")
}

fn prune_retry_audio(dir: &Path) {
    let policy = render_temps();
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        let name = path.to_string_lossy();
        let Some(base) = policy
            .retry
            .iter()
            .find_map(|s| name.strip_suffix(s.as_str()))
        else {
            continue;
        };
        if base.to_ascii_lowercase().ends_with(".mp4")
            && !Path::new(&format!("{base}.kadraj-lock")).exists()
            && entry
                .metadata()
                .and_then(|m| m.modified())
                .ok()
                .and_then(|t| t.elapsed().ok())
                .is_some_and(|age| age.as_secs() > policy.ttl_days * 86400)
        {
            let _ = fs::remove_file(&path);
        }
    }
}

fn cleanup_render_temps(output: &Path) {
    for suffix in render_temps().scratch {
        let _ = fs::remove_file(format!("{}{suffix}", output.to_string_lossy()));
    }
}

#[tauri::command]
fn preview_output_name(name: String) -> Result<String, String> {
    let root = project_root()?;
    let safe = sanitize_file_name(name.trim());
    let name = if safe.to_ascii_lowercase().ends_with(".mp4") {
        safe
    } else {
        format!("{safe}.mp4")
    };
    Ok(unique_name(&root.join("out"), &name))
}

fn unique_name(dir: &Path, name: &str) -> String {
    let path = Path::new(name);
    let stem = path
        .file_stem()
        .and_then(|value| value.to_str())
        .unwrap_or("asset");
    let extension = path.extension().and_then(|value| value.to_str());
    let mut candidate = name.to_string();
    let mut index = 1;

    let is_taken = |candidate: &str| {
        let path = dir.join(candidate);
        let extension = path
            .extension()
            .and_then(|value| value.to_str())
            .unwrap_or("out");
        path.exists()
            || path
                .with_extension(format!("{extension}.kadraj-lock"))
                .exists()
    };
    while is_taken(&candidate) {
        candidate = match extension {
            Some(extension) => format!("{stem}-{index}.{extension}"),
            None => format!("{stem}-{index}"),
        };
        index += 1;
    }

    candidate
}

/// Çöken bir render'dan kalan kilit dosyaları adları süresiz kilitlemesin.
fn prune_stale_output_locks(dir: &Path) {
    let Ok(entries) = fs::read_dir(dir) else {
        return;
    };
    for entry in entries.flatten() {
        let path = entry.path();
        if path.extension().and_then(|value| value.to_str()) != Some("kadraj-lock") {
            continue;
        }
        let Ok(modified) = entry.metadata().and_then(|meta| meta.modified()) else {
            continue;
        };
        let stale = SystemTime::now()
            .duration_since(modified)
            .map(|age| age.as_secs() > 3600)
            .unwrap_or(false);
        if stale {
            let _ = fs::remove_file(path);
        }
    }
}

struct OutputReservation {
    path: PathBuf,
    lock: PathBuf,
    keep: bool,
}

impl Drop for OutputReservation {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.lock);
        if !self.keep {
            let _ = fs::remove_file(&self.path);
        }
    }
}

fn reserve_output(dir: &Path, name: &str) -> Result<OutputReservation, String> {
    prune_stale_output_locks(dir);
    loop {
        let file_name = unique_name(dir, name);
        let candidate = dir.join(file_name);
        if candidate.exists() {
            continue;
        }
        let lock = candidate.with_extension(format!(
            "{}.kadraj-lock",
            candidate
                .extension()
                .and_then(|x| x.to_str())
                .unwrap_or("out")
        ));
        match fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&lock)
        {
            Ok(_) if !candidate.exists() => {
                return Ok(OutputReservation {
                    path: candidate,
                    lock,
                    keep: false,
                })
            }
            Ok(_) => {
                let _ = fs::remove_file(lock);
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => continue,
            Err(error) => return Err(format!("Çıktı dosyası ayrılamadı: {error}")),
        }
    }
}

fn write_spec(root: &Path, spec: &Value) -> Result<PathBuf, String> {
    let id = spec
        .get("id")
        .and_then(Value::as_str)
        .ok_or("Spec içinde id bulunamadı.")?;
    validate_id(id)?;

    // Otomatik ve elle kayıt aynı dosyaya yazabilir; yazımları sıraya al.
    let _guard = spec_lock()
        .lock()
        .map_err(|_| "Proje yazma kilidi alınamadı.".to_string())?;

    let dir = root.join("studio-projects");
    fs::create_dir_all(&dir).map_err(|error| format!("Proje klasörü açılamadı: {error}"))?;
    // Eşzamanlı iki pencere aynı projeye yazmasın: süreçler arası kilit.
    let _file_lock = acquire_spec_lock(&dir, id)?;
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
            diagnostics::record(
                root,
                "warn",
                "project",
                &format!("Anlık görüntü alınamadı ({id}): {error}"),
            );
        }
    }

    let temp_name = format!(".{id}-{}.json.tmp", now_millis());
    let temp = dir.join(&temp_name);
    // Yazma günlüğü: süreç bu arada ölürse açılışta geçerli geçici dosya
    // yerine konur, bozuk/yarım dosya asla proje sayılmaz.
    let journal = dir.join(format!(".{id}.journal"));
    fs::write(&journal, &temp_name).map_err(|error| format!("Yazma günlüğü açılamadı: {error}"))?;

    use std::io::Write;
    let mut file = fs::OpenOptions::new()
        .create_new(true)
        .write(true)
        .open(&temp)
        .map_err(|error| format!("Spec yazılamadı: {error}"))?;
    let written = file
        .write_all(pretty.as_bytes())
        .and_then(|_| file.sync_all());
    drop(file);
    if let Err(error) = written.and_then(|_| fs::rename(&temp, &path)) {
        let _ = fs::remove_file(&temp);
        let _ = fs::remove_file(&journal);
        return Err(format!("Spec yerine konulamadı: {error}"));
    }
    let _ = fs::remove_file(&journal);
    Ok(path)
}

/// Süreçler arası yazma kilidi. Bayat kilit (çökme sonrası) 15 sn sonra alınır.
struct SpecFileLock {
    path: PathBuf,
}

impl Drop for SpecFileLock {
    fn drop(&mut self) {
        let _ = fs::remove_file(&self.path);
    }
}

fn acquire_spec_lock(dir: &Path, id: &str) -> Result<SpecFileLock, String> {
    let path = dir.join(format!("{id}.json.lock"));
    for _ in 0..50 {
        match fs::OpenOptions::new()
            .write(true)
            .create_new(true)
            .open(&path)
        {
            Ok(mut file) => {
                use std::io::Write;
                let _ = write!(file, "{}", std::process::id());
                return Ok(SpecFileLock { path });
            }
            Err(error) if error.kind() == std::io::ErrorKind::AlreadyExists => {
                let stale = fs::metadata(&path)
                    .and_then(|meta| meta.modified())
                    .ok()
                    .and_then(|modified| modified.elapsed().ok())
                    .map(|age| age.as_secs() > 15)
                    .unwrap_or(true);
                if stale {
                    let _ = fs::remove_file(&path);
                    continue;
                }
                std::thread::sleep(Duration::from_millis(100));
            }
            Err(error) => return Err(format!("Proje kilidi alınamadı: {error}")),
        }
    }
    Err("Proje kilidi alınamadı: başka bir pencere yazıyor olabilir.".into())
}

/// Açılışta yarım kalmış yazmaları kurtarır; her deneme günlüğe yazılır.
fn recover_pending_writes(root: &Path) -> Vec<String> {
    let dir = root.join("studio-projects");
    let mut recovered = Vec::new();
    let Ok(entries) = fs::read_dir(&dir) else {
        return recovered;
    };
    for entry in entries.flatten() {
        let name = entry.file_name().to_string_lossy().to_string();
        if !name.starts_with('.') || !name.ends_with(".journal") {
            continue;
        }
        let journal = entry.path();
        let id = name
            .trim_start_matches('.')
            .trim_end_matches(".journal")
            .to_string();
        let outcome = (|| -> Result<String, String> {
            let temp_name = fs::read_to_string(&journal)
                .map_err(|error| format!("günlük okunamadı: {error}"))?
                .trim()
                .to_string();
            if temp_name.is_empty()
                || temp_name.contains('/')
                || temp_name.contains('\\')
                || temp_name.contains("..")
            {
                return Err("günlük geçersiz geçici ad içeriyor".to_string());
            }
            let temp = dir.join(&temp_name);
            if !temp.is_file() {
                return Err("geçici dosya yok; yazma tamamlanmamış".to_string());
            }
            let text = fs::read_to_string(&temp)
                .map_err(|error| format!("geçici dosya okunamadı: {error}"))?;
            let parsed: Value = match serde_json::from_str(&text) {
                Ok(value) => value,
                Err(error) => {
                    let _ = fs::remove_file(&temp);
                    return Err(format!("geçici dosya bozuk: {error}"));
                }
            };
            if parsed.get("id").and_then(Value::as_str) != Some(id.as_str()) {
                let _ = fs::remove_file(&temp);
                return Err("geçici dosya başka bir projeye ait".to_string());
            }
            let target = dir.join(format!("{id}.json"));
            let newer = fs::metadata(&temp).and_then(|meta| meta.modified()).ok();
            let older = fs::metadata(&target).and_then(|meta| meta.modified()).ok();
            let should_promote = match (newer, older) {
                (Some(newer), Some(older)) => newer > older,
                (Some(_), None) => true,
                _ => false,
            };
            if should_promote {
                fs::rename(&temp, &target)
                    .map_err(|error| format!("yerine konulamadı: {error}"))?;
                Ok("kurtarıldı".to_string())
            } else {
                let _ = fs::remove_file(&temp);
                Ok("daha yeni kayıt var; geçici dosya atıldı".to_string())
            }
        })();
        let outcome = outcome.unwrap_or_else(|error| format!("atlandı: {error}"));
        if outcome == "kurtarıldı" {
            recovered.push(id.clone());
        }
        let line = format!("{} {id} — {outcome}\n", now_millis());
        use std::io::Write;
        if let Ok(mut log) = fs::OpenOptions::new()
            .create(true)
            .append(true)
            .open(dir.join("recovery.log"))
        {
            let _ = log.write_all(line.as_bytes());
        }
        let _ = fs::remove_file(&journal);
    }
    recovered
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
    fs::copy(current, &destination)
        .map_err(|error| format!("Anlık görüntü yazılamadı: {error}"))?;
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
    if fs::symlink_metadata(source)
        .map_err(|error| error.to_string())?
        .file_type()
        .is_symlink()
    {
        return Err(format!(
            "Bağlantı içeren klasör güvenle kopyalanamaz: {}",
            source.display()
        ));
    }
    fs::create_dir_all(target).map_err(|error| format!("Klasör oluşturulamadı: {error}"))?;
    for entry in fs::read_dir(source).map_err(|error| error.to_string())? {
        let entry = entry.map_err(|error| error.to_string())?;
        let file_type = entry.file_type().map_err(|error| error.to_string())?;
        if file_type.is_symlink() {
            return Err(format!(
                "Bağlantı içeren klasör güvenle kopyalanamaz: {}",
                entry.path().display()
            ));
        }
        let path = entry.path();
        let destination = target.join(entry.file_name());
        if file_type.is_dir() {
            copy_dir_all(&path, &destination)?;
        } else if file_type.is_file() {
            fs::copy(&path, &destination)
                .map_err(|error| format!("Varlık kopyalanamadı: {error}"))?;
        }
    }
    Ok(())
}

fn rewrite_asset_paths(value: &mut Value, old_id: &str, new_id: &str) {
    let old_prefix = format!("studio/{old_id}/");
    let new_prefix = format!("studio/{new_id}/");
    let rewrite = |value: &mut Value| {
        if let Some(path) = value.as_str() {
            if path.starts_with(&old_prefix) {
                *value = Value::String(format!("{new_prefix}{}", &path[old_prefix.len()..]));
            }
        }
    };
    if let Some(object) = value.as_object_mut() {
        if let Some(logo) = object.get_mut("logo") {
            rewrite(logo);
        }
        for collection in ["scenes", "voiceovers", "sfx"] {
            if let Some(items) = object.get_mut(collection).and_then(Value::as_array_mut) {
                for item in items {
                    if let Some(map) = item.as_object_mut() {
                        for key in ["video", "src"] {
                            if let Some(path) = map.get_mut(key) {
                                rewrite(path);
                            }
                        }
                        if let Some(images) = map.get_mut("images").and_then(Value::as_array_mut) {
                            for image in images {
                                rewrite(image);
                            }
                        }
                    }
                }
            }
        }
        if let Some(music) = object.get_mut("music").and_then(Value::as_object_mut) {
            if let Some(src) = music.get_mut("src") {
                rewrite(src);
            }
        }
    }
}

fn latest_backup(root: &Path, id: &str, legacy: &Path) -> Option<PathBuf> {
    [
        latest_snapshot(root, id),
        legacy.is_file().then(|| legacy.to_path_buf()),
    ]
    .into_iter()
    .flatten()
    .filter_map(|path| Some((path.metadata().ok()?.modified().ok()?, path)))
    .max_by_key(|(modified, _)| *modified)
    .map(|(_, path)| path)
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

fn get_environment_sync() -> Result<Environment, String> {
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
async fn get_environment() -> Result<Environment, String> {
    tauri::async_runtime::spawn_blocking(get_environment_sync)
        .await
        .map_err(|error| error.to_string())?
}

fn health_check(id: &str, label: &str, status: &str, detail: String, fixable: bool) -> HealthCheck {
    HealthCheck {
        id: id.to_string(),
        label: label.to_string(),
        status: status.to_string(),
        detail,
        fixable,
    }
}

fn is_stale_name(path: &Path) -> bool {
    let name = path
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();
    name.ends_with(".tmp.mp4")
        || name.ends_with(".tmp.wav")
        || name.ends_with(".tmp.m4a")
        || name.ends_with(".swap.bak")
        || name.ends_with(".bak")
        || name.ends_with(".kadraj-lock")
        || name.ends_with(".json.lock")
        || (name.starts_with('.') && name.ends_with(".json.tmp"))
}

fn stale_files_at(root: &Path) -> Vec<PathBuf> {
    let cutoff = Duration::from_secs(60 * 60);
    let mut stale = Vec::new();
    for dir in [
        root.to_path_buf(),
        root.join("out"),
        root.join("studio-projects"),
    ] {
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            if !path.is_file() || !is_stale_name(&path) {
                continue;
            }
            let old = fs::metadata(&path)
                .and_then(|meta| meta.modified())
                .ok()
                .and_then(|modified| SystemTime::now().duration_since(modified).ok())
                .map(|age| age > cutoff)
                .unwrap_or(false);
            if old {
                stale.push(path);
            }
        }
    }
    stale
}

fn health_report_at(root: &Path) -> HealthReport {
    let mut checks = Vec::new();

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
    checks.push(health_check(
        "node",
        "Node.js",
        if node_supported { "ok" } else { "error" },
        match (&node_version, node_supported) {
            (Some(version), true) => format!("{version} destekleniyor"),
            (Some(version), false) => {
                format!("{version} desteklenmiyor; 22.18+ (22.x) veya 24+ gerekir")
            }
            (None, _) => "node bulunamadı; render çalışmaz".to_string(),
        },
        false,
    ));

    let probe = root.join(format!(".kadraj-health-{}", std::process::id()));
    let writable = fs::write(&probe, b"ok").is_ok();
    if writable {
        let _ = fs::remove_file(&probe);
    }
    checks.push(health_check(
        "project-root",
        "Proje kökü",
        if writable { "ok" } else { "error" },
        if writable {
            root.to_string_lossy().to_string()
        } else {
            format!(
                "{} yazılamıyor; klasör iznini denetle",
                root.to_string_lossy()
            )
        },
        false,
    ));

    let required = ["studio-projects", "out", "public/studio"];
    let missing: Vec<&str> = required
        .iter()
        .copied()
        .filter(|name| !root.join(name).is_dir())
        .collect();
    checks.push(health_check(
        "directories",
        "Çalışma klasörleri",
        if missing.is_empty() { "ok" } else { "warn" },
        if missing.is_empty() {
            "studio-projects, out ve public/studio hazır".to_string()
        } else {
            format!("Eksik: {}", missing.join(", "))
        },
        !missing.is_empty(),
    ));

    let stale = stale_files_at(root);
    checks.push(health_check(
        "stale-files",
        "Geçici dosyalar",
        if stale.is_empty() { "ok" } else { "warn" },
        if stale.is_empty() {
            "Artık geçici dosya yok".to_string()
        } else {
            format!("{} adet eski geçici dosya temizlenebilir", stale.len())
        },
        !stale.is_empty(),
    ));

    let tts_engines = tts_engine_statuses();
    let ready_engines = tts_engines.iter().filter(|engine| engine.ready).count();
    checks.push(health_check(
        "tts",
        "Seslendirme",
        if ready_engines > 0 { "ok" } else { "warn" },
        if ready_engines > 0 {
            format!("{ready_engines} motor hazır")
        } else {
            "Motor yok; yazı, görsel ve müzik düzenleme çalışır, seslendirme kapalı".to_string()
        },
        false,
    ));

    let whisper_models = root.join(".cache").join("whisper").join("models");
    let model_count = fs::read_dir(&whisper_models)
        .map(|entries| {
            entries
                .flatten()
                .filter(|entry| {
                    entry.path().extension().and_then(|value| value.to_str()) == Some("bin")
                })
                .count()
        })
        .unwrap_or(0);
    checks.push(health_check(
        "whisper",
        "Whisper modeli",
        if model_count > 0 { "ok" } else { "optional" },
        if model_count > 0 {
            format!("{model_count} model indirilmiş")
        } else {
            "İsteğe bağlı; altyazı için model indirilebilir".to_string()
        },
        false,
    ));

    let ok = checks.iter().all(|check| check.status != "error");
    HealthReport {
        checks,
        ok,
        checked_at: now_millis() as u64,
    }
}

fn repair_at(root: &Path) -> Result<Vec<String>, String> {
    let mut actions = Vec::new();
    for name in [
        "studio-projects",
        "out",
        "public/studio",
        ".cache/remotion-bundle",
        ".cache/whisper",
    ] {
        let dir = root.join(name);
        if !dir.is_dir() {
            fs::create_dir_all(&dir).map_err(|error| format!("{name} oluşturulamadı: {error}"))?;
            actions.push(format!("Klasör oluşturuldu: {name}"));
        }
    }
    for path in stale_files_at(root) {
        let relative = path
            .strip_prefix(root)
            .unwrap_or(&path)
            .to_string_lossy()
            .to_string();
        fs::remove_file(&path).map_err(|error| format!("{relative} silinemedi: {error}"))?;
        actions.push(format!("Geçici dosya silindi: {relative}"));
    }
    Ok(actions)
}

#[tauri::command]
async fn get_health() -> Result<HealthReport, String> {
    tauri::async_runtime::spawn_blocking(|| project_root().map(|root| health_report_at(&root)))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn repair_environment() -> Result<RepairReport, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let root = project_root()?;
        let actions = repair_at(&root)?;
        Ok::<RepairReport, String>(RepairReport {
            actions,
            health: health_report_at(&root),
        })
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn list_assets() -> Result<AssetLibrary, String> {
    tauri::async_runtime::spawn_blocking(list_assets_sync)
        .await
        .map_err(|error| error.to_string())?
}

fn list_assets_sync() -> Result<AssetLibrary, String> {
    let root = project_root()?.join("public");
    let mut images: Vec<AssetItem> = Vec::new();
    let mut videos: Vec<AssetItem> = Vec::new();
    let mut audio: Vec<AssetItem> = Vec::new();

    if !root.is_dir() {
        return Ok(AssetLibrary {
            images,
            videos,
            audio,
        });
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
                "mp4" | "webm" | "mov" | "m4v" => asset_item(&root, &path),
                "wav" | "mp3" | "m4a" | "ogg" | "flac" => asset_item(&root, &path),
                _ => None,
            };
            if let Some(item) = item {
                match extension.as_str() {
                    "png" | "jpg" | "jpeg" | "webp" | "avif" => images.push(item),
                    "mp4" | "webm" | "mov" | "m4v" => videos.push(item),
                    _ => audio.push(item),
                }
            }
        }
    }

    images.sort_by(|left, right| left.path.cmp(&right.path));
    videos.sort_by(|left, right| left.path.cmp(&right.path));
    audio.sort_by(|left, right| left.path.cmp(&right.path));

    Ok(AssetLibrary {
        images,
        videos,
        audio,
    })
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
            let cover = root.join("out").join(".covers").join(format!("{id}.png"));
            items.push(json!({
                "id": id,
                "name": spec.get("name").cloned().unwrap_or_else(|| json!("Adsız proje")),
                "template": spec.get("template").cloned().unwrap_or_else(|| json!("editorial")),
                "updatedAt": spec.get("updatedAt").cloned().unwrap_or_else(|| json!("")),
                "cover": if cover.exists() {
                    json!(cover.to_string_lossy().to_string())
                } else {
                    Value::Null
                },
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
    recover_pending_writes(&root);
    let path = root.join("studio-projects").join(format!("{id}.json"));
    let text = fs::read_to_string(&path).map_err(|error| format!("Proje okunamadı: {error}"))?;
    serde_json::from_str(&text).map_err(|error| format!("Proje JSON hatası: {error}"))
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ProjectVersion {
    /// `.bak` ya da `snapshot-<zaman>.json`; geri yüklemede bu ad kullanılır.
    name: String,
    saved_at: u64,
    bytes: u64,
    kind: String,
}

fn version_entries(root: &Path, id: &str) -> Vec<(String, PathBuf)> {
    let mut entries: Vec<(String, PathBuf)> = Vec::new();
    let legacy = root.join("studio-projects").join(format!("{id}.json.bak"));
    if legacy.is_file() {
        entries.push(("backup".into(), legacy));
    }
    if let Ok(items) = fs::read_dir(backups_dir(root, id)) {
        for item in items.flatten() {
            let name = item.file_name().to_string_lossy().to_string();
            if name.starts_with("snapshot-") && name.ends_with(".json") {
                entries.push((name, item.path()));
            }
        }
    }
    entries.sort_by(|left, right| right.0.cmp(&left.0));
    entries
}

fn name_from_snapshot(name: &str) -> u64 {
    name.trim_start_matches("snapshot-")
        .trim_end_matches(".json")
        .parse::<u64>()
        .unwrap_or(0)
}

#[tauri::command]
fn list_project_versions(id: String) -> Result<Vec<ProjectVersion>, String> {
    validate_id(&id)?;
    let root = project_root()?;
    let versions = version_entries(&root, &id)
        .into_iter()
        .map(|(name, path)| {
            let meta = fs::metadata(&path).ok();
            let saved_at = if name == "backup" {
                meta.as_ref()
                    .and_then(|item| item.modified().ok())
                    .and_then(|time| time.duration_since(UNIX_EPOCH).ok())
                    .map(|duration| duration.as_millis() as u64)
                    .unwrap_or(0)
            } else {
                name_from_snapshot(&name)
            };
            ProjectVersion {
                kind: if name == "backup" {
                    "backup".into()
                } else {
                    "snapshot".into()
                },
                name,
                saved_at,
                bytes: meta.map(|item| item.len()).unwrap_or(0),
            }
        })
        .collect();
    Ok(versions)
}

#[tauri::command]
fn restore_project_version(id: String, name: String) -> Result<Value, String> {
    validate_id(&id)?;
    let root = project_root()?;
    let entry = version_entries(&root, &id)
        .into_iter()
        .find(|(candidate, _)| candidate == &name)
        .ok_or("Bu sürüm bulunamadı; liste yenilenmeli.")?;
    let text = fs::read_to_string(&entry.1).map_err(|error| format!("Sürüm okunamadı: {error}"))?;
    let spec: Value =
        serde_json::from_str(&text).map_err(|error| format!("Sürüm JSON hatası: {error}"))?;
    if spec.get("id").and_then(Value::as_str) != Some(id.as_str()) {
        return Err("Sürüm farklı bir projeye ait; geri yükleme durduruldu.".into());
    }
    write_spec(&root, &spec)?;
    Ok(spec)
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
    // Marka kitleri ve diğer projeler bu medyaya başvurabilir.
    // Medyayı yalnızca tam referans taraması yapan temizlik komutu kaldırır.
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
    let legacy = root.join("studio-projects").join(format!("{id}.json.bak"));
    let source = latest_backup(&root, &id, &legacy);

    let source = source.ok_or("Bu proje için henüz bir yedek yok.")?;
    let text = fs::read_to_string(&source).map_err(|error| format!("Yedek okunamadı: {error}"))?;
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
async fn export_project(id: String, target_dir: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || export_project_sync(id, target_dir))
        .await
        .map_err(|error| error.to_string())?
}

fn export_project_sync(id: String, target_dir: String) -> Result<String, String> {
    validate_id(&id)?;
    let root = project_root()?;
    let source = root.join("studio-projects").join(format!("{id}.json"));
    let text = fs::read_to_string(&source).map_err(|error| format!("Proje okunamadı: {error}"))?;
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
        let safe = sanitize_asset_name(original);
        let candidate = unique_name(&adopted_dir, &safe);
        fs::copy(&source_path, adopted_dir.join(&candidate))
            .map_err(|error| format!("Varlık pakete kopyalanamadı: {error}"))?;
        rewrites.insert(reference, format!("studio/{id}/adopted/{candidate}"));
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
async fn import_project(source_dir: String) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || import_project_sync(source_dir))
        .await
        .map_err(|error| error.to_string())?
}

fn import_project_sync(source_dir: String) -> Result<Value, String> {
    let dir = PathBuf::from(&source_dir);
    let project_file = if dir.join("project.json").is_file() {
        dir.join("project.json")
    } else {
        return Err("Seçilen klasörde project.json bulunamadı.".into());
    };
    let text =
        fs::read_to_string(&project_file).map_err(|error| format!("Proje okunamadı: {error}"))?;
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
fn cleanup_orphans(delete: bool, protected_assets: Option<Vec<String>>) -> Result<Value, String> {
    let root = project_root()?;
    let _guard = spec_lock().lock().map_err(|_| "Proje kilidi alınamadı.")?;
    let claims_guard = render_claims()
        .lock()
        .map_err(|_| "Render kilidi alınamadı.")?;
    if !claims_guard.is_empty() {
        return Err("Render sürerken medya temizlenemez.".into());
    }
    let projects_dir = root.join("studio-projects");
    let public_dir = root.join("public");
    let studio_dir = public_dir.join("studio");

    let mut references: HashSet<String> = HashSet::new();
    for asset in protected_assets.unwrap_or_default() {
        references.insert(asset.replace('\\', "/"));
    }
    let mut project_files: Vec<PathBuf> = Vec::new();
    if projects_dir.is_dir() {
        let mut stack = vec![projects_dir.clone()];
        while let Some(dir) = stack.pop() {
            let entries = fs::read_dir(&dir).map_err(|error| {
                format!(
                    "Temizlik durduruldu; klasör okunamadı ({}): {error}",
                    dir.display()
                )
            })?;
            for entry in entries {
                let entry = entry.map_err(|error| format!("Temizlik durduruldu: {error}"))?;
                let path = entry.path();
                if entry
                    .file_type()
                    .map_err(|error| error.to_string())?
                    .is_symlink()
                {
                    return Err(
                        "Bağlantı içeren proje ağacı güvenle taranamadı; temizlik durduruldu."
                            .into(),
                    );
                }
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
        let text = fs::read_to_string(&path).map_err(|error| {
            format!(
                "Temizlik durduruldu; proje okunamadı ({}): {error}",
                path.display()
            )
        })?;
        let spec: Value = serde_json::from_str(&text).map_err(|error| {
            format!(
                "Temizlik durduruldu; proje bozuk ({}): {error}",
                path.display()
            )
        })?;
        if !spec.is_object() || !spec.get("scenes").is_some_and(Value::is_array) {
            return Err(format!(
                "Temizlik durduruldu; proje yapısı geçersiz: {}",
                path.display()
            ));
        }
        collect_strings(&spec, &mut references);
    }
    references = references
        .into_iter()
        .map(|value| value.replace('\\', "/"))
        .collect();

    let mut files: Vec<Value> = Vec::new();
    let mut total_size: u64 = 0;
    if studio_dir.is_dir() {
        let mut stack = vec![studio_dir.clone()];
        while let Some(dir) = stack.pop() {
            let entries = fs::read_dir(&dir).map_err(|error| error.to_string())?;
            for entry in entries {
                let entry = entry.map_err(|error| error.to_string())?;
                let path = entry.path();
                if entry
                    .file_type()
                    .map_err(|error| error.to_string())?
                    .is_symlink()
                {
                    return Err(
                        "Bağlantı içeren medya ağacı güvenle taranamadı; temizlik durduruldu."
                            .into(),
                    );
                }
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

    let mut failures = Vec::new();
    if delete {
        let candidates = std::mem::take(&mut files);
        total_size = 0;
        for item in candidates {
            if let Some(path) = item.get("path").and_then(Value::as_str) {
                match fs::remove_file(public_dir.join(path)) {
                    Ok(()) => {
                        total_size += item.get("size").and_then(Value::as_u64).unwrap_or(0);
                        files.push(item);
                    }
                    Err(error) => failures.push(json!({"path": path, "error": error.to_string()})),
                }
            }
        }
    }

    files.sort_by(|left, right| {
        let left = left.get("path").and_then(Value::as_str).unwrap_or("");
        let right = right.get("path").and_then(Value::as_str).unwrap_or("");
        left.cmp(right)
    });

    drop(claims_guard);
    Ok(json!({
        "files": files,
        "totalSize": total_size,
        "deleted": delete,
        "failures": failures,
    }))
}

#[tauri::command]
fn import_asset(project_id: String, source_path: String, kind: String) -> Result<String, String> {
    validate_id(&project_id)?;
    let folder = match kind.as_str() {
        "image" => "shots",
        "video" => "video",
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

    let dest_dir = public.join("studio").join(&project_id).join(folder);
    fs::create_dir_all(&dest_dir).map_err(|error| error.to_string())?;

    let original = source
        .file_name()
        .and_then(|value| value.to_str())
        .unwrap_or("asset");
    let safe = sanitize_asset_name(original);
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
            .rfind(|line| !line.is_empty())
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
        .ok_or_else(|| {
            format!("{label} için Python paketi bulunamadı (`pip install {install}`).")
        })?;

    let script = root.join("tools").join("tts").join("kadraj_tts.py");
    if !script.is_file() {
        return Err("TTS yardımcı betiği bulunamadı: tools/tts/kadraj_tts.py".into());
    }

    let text_file = output.with_extension("txt");
    fs::write(&text_file, text.as_bytes())
        .map_err(|error| format!("Seslendirme metni yazılamadı: {error}"))?;

    let script_engine = if engine == "ema-lightning" {
        "ema"
    } else {
        "piper"
    };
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
    range: Option<Vec<u32>>,
    render_token: Option<String>,
) -> Result<String, String> {
    let root = project_root()?;
    let id = spec
        .get("id")
        .and_then(Value::as_str)
        .ok_or("Spec içinde id bulunamadı.")?
        .to_string();
    validate_id(&id)?;
    if let Some(token) = &render_token {
        if take_cancelled_token(token) {
            return Err("Render iptal edildi.".into());
        }
    }
    let _claim = claim_render(&id)?;
    if let Some(token) = &render_token {
        if take_cancelled_token(token) {
            return Err("Render iptal edildi.".into());
        }
    }
    let preset = quality
        .as_deref()
        .filter(|value| matches!(*value, "draft" | "balanced" | "high"))
        .unwrap_or("balanced")
        .to_string();

    let input = render_input(&root, &spec)?;
    let spec_path = input.0.join("spec.json");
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
    let reservation = reserve_output(&out_dir, &file_name)?;
    let out_path = reservation.path.clone();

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
    if let Some(bounds) = range {
        if bounds.len() == 2 && bounds[1] >= bounds[0] {
            node_command.env(
                "KADRAJ_RENDER_RANGE",
                format!("{}-{}", bounds[0], bounds[1]),
            );
        }
    }
    let mut child = node_command
        .spawn()
        .map_err(|error| format!("Node başlatılamadı: {error}"))?;

    if let Ok(mut map) = active_renders().lock() {
        map.insert(id.clone(), child.id());
    }
    if cancelled_renders()
        .lock()
        .map(|set| set.contains(&id))
        .unwrap_or(false)
    {
        kill_process_tree(child.id());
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
        cleanup_render_temps(&out_path);
        return Err("Render iptal edildi.".into());
    }

    if !status.success() {
        cleanup_render_temps(&out_path);
        return Err(error_message.unwrap_or_else(|| "Render başarısız oldu.".into()));
    }
    if !out_path.exists() {
        cleanup_render_temps(&out_path);
        return Err("Render tamamlandı ancak çıktı dosyası bulunamadı.".into());
    }

    let output = out_path.to_string_lossy().to_string();
    app.emit("render-done", json!({ "id": &id, "output": &output }))
        .ok();
    let mut reservation = reservation;
    reservation.keep = true;
    Ok(output)
}

/// Tek kareyi PNG olarak `out/` altına yazar; kapak görseli ve küçük resim
/// paylaşımı için kullanılır. Render kotası ve kilit mekanizmasından bağımsızdır.
fn render_still_sync(spec: Value, frame: u32) -> Result<String, String> {
    let root = project_root()?;
    let id = spec
        .get("id")
        .and_then(Value::as_str)
        .ok_or("Spec içinde id bulunamadı.")?
        .to_string();
    validate_id(&id)?;
    let input = render_input(&root, &spec)?;
    let spec_path = input.0.join("spec.json");
    let out_dir = root.join("out");
    fs::create_dir_all(&out_dir).map_err(|error| error.to_string())?;

    let file_name = unique_name(&out_dir, &format!("{id}-kare-{frame}-{}.png", now_millis()));
    let out_path = out_dir.join(file_name);

    let mut node_command = Command::new("node");
    node_command
        .arg(root.join("tools").join("render-still.mjs"))
        .arg(&spec_path)
        .arg(&out_path)
        .arg(frame.to_string())
        .arg("StudioFilm")
        .current_dir(&root)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(target_os = "windows")]
    node_command.creation_flags(CREATE_NO_WINDOW);

    let output = node_command
        .output()
        .map_err(|error| format!("Node başlatılamadı: {error}"))?;

    if !output.status.success() {
        let stdout = String::from_utf8_lossy(&output.stdout);
        let message = stdout
            .lines()
            .filter_map(|line| serde_json::from_str::<Value>(line).ok())
            .filter(|value| value.get("type").and_then(Value::as_str) == Some("error"))
            .filter_map(|value| {
                value
                    .get("message")
                    .and_then(Value::as_str)
                    .map(str::to_string)
            })
            .next()
            .unwrap_or_else(|| String::from_utf8_lossy(&output.stderr).trim().to_string());
        return Err(if message.is_empty() {
            "Kare render edilemedi.".into()
        } else {
            message
        });
    }

    if !out_path.exists() {
        return Err("Kare oluşturuldu ancak dosya bulunamadı.".into());
    }

    Ok(out_path.to_string_lossy().to_string())
}

#[tauri::command]
async fn render_still(spec: Value, frame: u32) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || render_still_sync(spec, frame))
        .await
        .map_err(|error| error.to_string())?
}

/// Sahne küçük resimlerini ve proje kapağını üretir. Spec özetine göre
/// önbelleklenir; içerik değişmediyse yeniden render etmez.
fn render_thumbs_sync(spec: Value) -> Result<ThumbnailSet, String> {
    let root = project_root()?;
    let id = spec
        .get("id")
        .and_then(Value::as_str)
        .ok_or("Spec içinde id bulunamadı.")?
        .to_string();
    validate_id(&id)?;
    let scene_count = spec
        .get("scenes")
        .and_then(Value::as_array)
        .map(|scenes| scenes.len())
        .unwrap_or(0);
    if scene_count == 0 {
        return Err("Küçük resim için sahne yok.".into());
    }

    let mut hasher = DefaultHasher::new();
    let mut cache_source = spec.clone();
    if let Some(object) = cache_source.as_object_mut() {
        // Ad ve kayıt zamanı görsel çıktıyı değiştirmez; önbellek anahtarına
        // girmemeli. Aksi hâlde her otomatik kayıt küçük resimleri yeniler.
        object.remove("updatedAt");
        object.remove("name");
    }
    cache_source.to_string().hash(&mut hasher);
    let cache_key = format!("{:x}", hasher.finish());
    let cache_dir = root.join("out").join(".thumbs").join(&id).join(&cache_key);
    fs::create_dir_all(&cache_dir).map_err(|error| error.to_string())?;

    let cover_cache = cache_dir.join("cover.png");
    let scene_paths: Vec<PathBuf> = (0..scene_count)
        .map(|index| cache_dir.join(format!("scene-{index}.png")))
        .collect();
    {
        // Node katmanı kaynak/medya sürümünü de anahtara katar ve LRU erişim
        // zamanını yeniler. Tam-spec dosyalarının varlığı tek başına yeterli değil.
        // Spec yalnızca bu önbellek klasörüne yazılır; proje dosyasına ve
        // yedek geçmişine dokunulmaz.
        let spec_path = cache_dir.join("spec.json");
        fs::write(
            &spec_path,
            serde_json::to_string(&spec).map_err(|error| error.to_string())?,
        )
        .map_err(|error| error.to_string())?;

        let mut node_command = Command::new("node");
        node_command
            .arg(root.join("tools").join("render-thumbs.mjs"))
            .arg(&spec_path)
            .arg(&cache_dir)
            .arg("StudioFilm")
            .current_dir(&root)
            .stdout(Stdio::piped())
            .stderr(Stdio::piped());
        #[cfg(target_os = "windows")]
        node_command.creation_flags(CREATE_NO_WINDOW);

        let output = node_command
            .output()
            .map_err(|error| format!("Node başlatılamadı: {error}"))?;

        if !output.status.success() {
            let stdout = String::from_utf8_lossy(&output.stdout);
            let message = stdout
                .lines()
                .filter_map(|line| serde_json::from_str::<Value>(line).ok())
                .filter(|value| value.get("type").and_then(Value::as_str) == Some("error"))
                .filter_map(|value| {
                    value
                        .get("message")
                        .and_then(Value::as_str)
                        .map(str::to_string)
                })
                .next()
                .unwrap_or_else(|| String::from_utf8_lossy(&output.stderr).trim().to_string());
            return Err(if message.is_empty() {
                "Küçük resimler üretilemedi.".into()
            } else {
                message
            });
        }
    }

    if !cover_cache.exists() {
        return Err("Kapak karesi oluşturulamadı.".into());
    }

    // Ana ekranda gösterilen kapak; proje listesi bu dosyayı arar.
    let covers_dir = root.join("out").join(".covers");
    fs::create_dir_all(&covers_dir).map_err(|error| error.to_string())?;
    let cover_public = covers_dir.join(format!("{id}.png"));
    let _ = fs::copy(&cover_cache, &cover_public);

    let scenes = scene_paths
        .iter()
        .filter(|path| path.exists())
        .map(|path| path.to_string_lossy().to_string())
        .collect::<Vec<String>>();

    Ok(ThumbnailSet {
        cover: cover_public.to_string_lossy().to_string(),
        scenes,
    })
}

#[tauri::command]
async fn render_thumbs(spec: Value) -> Result<ThumbnailSet, String> {
    tauri::async_runtime::spawn_blocking(move || render_thumbs_sync(spec))
        .await
        .map_err(|error| error.to_string())?
}

#[tauri::command]
async fn render_project(
    app: AppHandle,
    spec: Value,
    output_name: Option<String>,
    quality: Option<String>,
    range: Option<Vec<u32>>,
    render_token: Option<String>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        render_project_sync(app, spec, output_name, quality, range, render_token)
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
fn cancel_render(id: String, render_token: Option<String>) -> bool {
    let had_token = render_token.is_some();
    if let Some(token) = render_token {
        mark_cancelled_token(token);
    }
    let claimed = render_claims()
        .lock()
        .map(|claims| claims.contains(&id))
        .unwrap_or(false);
    if claimed {
        if let Ok(mut set) = cancelled_renders().lock() {
            set.insert(id.clone());
        }
    }
    let pid = active_renders()
        .lock()
        .ok()
        .and_then(|mut map| map.remove(&id));
    if let Some(pid) = pid {
        kill_process_tree(pid);
        true
    } else {
        claimed || had_token
    }
}

#[tauri::command]
async fn quit_app(app: AppHandle) -> Result<(), String> {
    tauri::async_runtime::spawn_blocking(move || -> Result<(), String> {
        let ids: Vec<String> = render_claims()
            .lock()
            .map_err(|_| "Render kilidi alınamadı.")?
            .iter()
            .cloned()
            .collect();
        for id in ids {
            cancel_render(id, None);
        }
        let deadline = Instant::now() + Duration::from_secs(15);
        loop {
            if render_claims()
                .lock()
                .map_err(|_| "Render kilidi alınamadı.")?
                .is_empty()
            {
                app.exit(0);
                return Ok(());
            }
            // Başlangıç aşamasındaki render henüz PID kaydetmemiş olabilir.
            let ids: Vec<String> = active_renders()
                .lock()
                .map_err(|_| "Render kilidi alınamadı.")?
                .keys()
                .cloned()
                .collect();
            for id in ids {
                cancel_render(id, None);
            }
            if Instant::now() >= deadline {
                return Err(
                    "Render temizliği tamamlanamadı; uygulama açık bırakıldı. Tekrar dene.".into(),
                );
            }
            std::thread::sleep(Duration::from_millis(50));
        }
    })
    .await
    .map_err(|error| error.to_string())?
}

#[tauri::command]
fn open_path(path: String) -> Result<(), String> {
    // Yalnızca uygulamanın sabit yardım bağlantısı dışarı açılabilir.
    // Kullanıcı girdisini kabuğa veya rastgele bir URL şemasına aktarma.
    if path == "https://nodejs.org/" {
        #[cfg(target_os = "windows")]
        {
            Command::new("rundll32.exe")
                .args(["url.dll,FileProtocolHandler", "https://nodejs.org/"])
                .creation_flags(CREATE_NO_WINDOW)
                .spawn()
                .map_err(|error| format!("Node.js indirme sayfası açılamadı: {error}"))?;
            return Ok(());
        }
        #[cfg(not(target_os = "windows"))]
        return Err("Bu platformda bağlantı açma desteklenmiyor.".into());
    }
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
        Ok(())
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = canonical;
        Err("Bu platformda yol açma desteklenmiyor.".into())
    }
}

const WHISPER_MODELS: [&str; 5] = ["tiny", "base", "small", "medium", "large-v3-turbo"];

fn normalize_whisper_model(value: Option<String>) -> String {
    let model = value.unwrap_or_default();
    let model = model.trim();
    if WHISPER_MODELS.contains(&model) {
        model.to_string()
    } else {
        "small".to_string()
    }
}

fn whisper_tool(root: &Path, args: &[String]) -> Result<Value, String> {
    let script = root.join("tools").join("whisper.mjs");
    if !script.is_file() {
        return Err("Whisper yardımcı betiği bulunamadı: tools/whisper.mjs".into());
    }

    let mut command = Command::new("node");
    command
        .arg(&script)
        .args(args)
        .current_dir(root)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(target_os = "windows")]
    command.creation_flags(CREATE_NO_WINDOW);

    let output = command
        .output()
        .map_err(|error| format!("Whisper için Node başlatılamadı: {error}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    let trimmed = stdout.trim();
    let value: Value = if trimmed.is_empty() {
        json!({})
    } else {
        serde_json::from_str(trimmed)
            .map_err(|error| format!("Whisper çıktısı okunamadı: {error}"))?
    };

    if !output.status.success() {
        let detail = String::from_utf8_lossy(&output.stderr)
            .lines()
            .map(str::trim)
            .rfind(|line| !line.is_empty())
            .map(str::to_string)
            .unwrap_or_default();
        let message = value
            .get("error")
            .and_then(Value::as_str)
            .map(str::to_string)
            .filter(|message| !message.is_empty())
            .or_else(|| (!detail.is_empty()).then_some(detail))
            .unwrap_or_else(|| "Whisper çalıştırılamadı.".into());
        return Err(message);
    }

    Ok(value)
}

fn whisper_status_from_value(value: &Value, fallback_model: &str) -> WhisperStatus {
    let models = value
        .get("models")
        .and_then(Value::as_array)
        .map(|entries| {
            entries
                .iter()
                .filter_map(Value::as_str)
                .map(str::to_string)
                .collect()
        })
        .unwrap_or_default();
    WhisperStatus {
        available: value
            .get("available")
            .and_then(Value::as_bool)
            .unwrap_or(false),
        installed: value
            .get("installed")
            .and_then(Value::as_bool)
            .unwrap_or(false),
        ready: value.get("ready").and_then(Value::as_bool).unwrap_or(false),
        model: value
            .get("model")
            .and_then(Value::as_str)
            .unwrap_or(fallback_model)
            .to_string(),
        models,
        reason: value
            .get("reason")
            .and_then(Value::as_str)
            .map(str::to_string),
    }
}

fn whisper_status_sync(model: Option<String>) -> WhisperStatus {
    let model = normalize_whisper_model(model);
    let root = match project_root() {
        Ok(root) => root,
        Err(error) => {
            return WhisperStatus {
                available: false,
                installed: false,
                ready: false,
                model,
                models: Vec::new(),
                reason: Some(error),
            }
        }
    };
    let args = vec!["status".to_string(), "--model".into(), model.clone()];
    match whisper_tool(&root, &args) {
        Ok(value) => whisper_status_from_value(&value, &model),
        Err(error) => WhisperStatus {
            available: false,
            installed: false,
            ready: false,
            model,
            models: Vec::new(),
            reason: Some(error),
        },
    }
}

#[tauri::command]
async fn whisper_status(model: Option<String>) -> Result<WhisperStatus, String> {
    tauri::async_runtime::spawn_blocking(move || whisper_status_sync(model))
        .await
        .map_err(|error| error.to_string())
}

fn whisper_install_sync(model: Option<String>) -> Result<WhisperStatus, String> {
    let model = normalize_whisper_model(model);
    let root = project_root()?;
    let cancel = whisper_cancel_file(&root);
    // Önceki oturumdan kalan iptal işareti yeni indirmeyi durdurmasın.
    let _ = fs::remove_file(&cancel);
    let args = vec![
        "install".to_string(),
        "--model".into(),
        model.clone(),
        "--cancel-file".into(),
        cancel.to_string_lossy().to_string(),
    ];
    let value = whisper_tool(&root, &args)?;
    Ok(whisper_status_from_value(&value, &model))
}

#[tauri::command]
async fn whisper_install(model: Option<String>) -> Result<WhisperStatus, String> {
    tauri::async_runtime::spawn_blocking(move || whisper_install_sync(model))
        .await
        .map_err(|error| error.to_string())?
}

fn whisper_cancel_file(root: &Path) -> PathBuf {
    root.join(".cache").join("whisper").join("cancel.download")
}

/// Devam eden model indirmesini iptal eder; yarım `.part` dosyası korunur.
#[tauri::command]
async fn whisper_cancel() -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(|| {
        let root = project_root()?;
        let file = whisper_cancel_file(&root);
        if let Some(parent) = file.parent() {
            fs::create_dir_all(parent)
                .map_err(|error| format!("Whisper klasörü açılamadı: {error}"))?;
        }
        fs::write(&file, b"1").map_err(|error| format!("İptal işareti yazılamadı: {error}"))?;
        Ok(file.to_string_lossy().to_string())
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Model dosyasını boyut ve SHA-256 ile doğrular; indirme yapmaz.
#[tauri::command]
async fn whisper_verify(model: Option<String>) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let model = normalize_whisper_model(model);
        let root = project_root()?;
        let args = vec!["verify".to_string(), "--model".into(), model];
        whisper_tool(&root, &args)
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Kurulu modeli ve yarım `.part` dosyasını siler.
#[tauri::command]
async fn whisper_remove(model: Option<String>) -> Result<WhisperStatus, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let model = normalize_whisper_model(model);
        let root = project_root()?;
        let args = vec!["remove".to_string(), "--model".into(), model.clone()];
        let value = whisper_tool(&root, &args)?;
        Ok(whisper_status_from_value(&value, &model))
    })
    .await
    .map_err(|error| error.to_string())?
}

/// `src` göreli bir `public/` yoludur; klasör dışına çıkan yollar reddedilir.
fn resolve_public_audio(root: &Path, src: &str) -> Result<PathBuf, String> {
    let trimmed = src.trim();
    if trimmed.is_empty() {
        return Err("Ses dosyası yolu boş.".into());
    }
    let relative = Path::new(trimmed);
    if relative.is_absolute()
        || relative.components().any(|component| {
            matches!(
                component,
                Component::ParentDir | Component::RootDir | Component::Prefix(_)
            )
        })
    {
        return Err(format!("Geçersiz ses yolu: {trimmed}"));
    }

    let public_root = root.join("public");
    let canonical_root = public_root
        .canonicalize()
        .map_err(|error| format!("public klasörü açılamadı: {error}"))?;
    let candidate = public_root.join(relative);
    let canonical = candidate
        .canonicalize()
        .map_err(|_| format!("Ses dosyası bulunamadı: {trimmed}"))?;
    if !canonical.starts_with(&canonical_root) {
        return Err(format!("Ses dosyası proje klasörünün dışında: {trimmed}"));
    }
    if !canonical.is_file() {
        return Err(format!("Ses dosyası bulunamadı: {trimmed}"));
    }
    let extension = canonical
        .extension()
        .and_then(|value| value.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase();
    if !matches!(extension.as_str(), "wav" | "mp3" | "m4a" | "ogg" | "flac") {
        return Err(format!("Desteklenmeyen ses biçimi: {trimmed}"));
    }
    Ok(canonical)
}

fn transcribe_voiceovers_sync(
    app: AppHandle,
    clips: Vec<String>,
    model: Option<String>,
    language: Option<String>,
) -> Result<Vec<Vec<Value>>, String> {
    if clips.is_empty() {
        return Err("Önce en az bir seslendirme ekle.".into());
    }
    if clips.len() > 50 {
        return Err("Tek seferde en fazla 50 seslendirme çözümlenebilir.".into());
    }
    let model = normalize_whisper_model(model);
    let language = language
        .unwrap_or_else(|| "tr".into())
        .trim()
        .to_lowercase();
    if language.is_empty()
        || language.len() > 5
        || !language
            .chars()
            .all(|character| character.is_ascii_lowercase())
    {
        return Err("Geçersiz dil kodu. Örnek: tr, en, de.".into());
    }

    let root = project_root()?;
    let total = clips.len();
    let mut transcripts: Vec<Vec<Value>> = Vec::with_capacity(total);

    for (index, src) in clips.iter().enumerate() {
        let input = resolve_public_audio(&root, src)?;
        let _ = app.emit(
            "whisper-progress",
            json!({ "stage": "transcribing", "index": index, "total": total }),
        );
        let args = vec![
            "transcribe".to_string(),
            "--input".into(),
            input.to_string_lossy().to_string(),
            "--model".into(),
            model.clone(),
            "--language".into(),
            language.clone(),
        ];
        let value = whisper_tool(&root, &args)
            .map_err(|error| format!("{}. seslendirme çözümlenemedi: {error}", index + 1))?;
        let captions = value
            .get("captions")
            .and_then(Value::as_array)
            .cloned()
            .unwrap_or_default();
        transcripts.push(captions);
    }

    let _ = app.emit(
        "whisper-progress",
        json!({ "stage": "done", "index": total, "total": total }),
    );
    Ok(transcripts)
}

#[tauri::command]
async fn transcribe_voiceovers(
    app: AppHandle,
    clips: Vec<String>,
    model: Option<String>,
    language: Option<String>,
) -> Result<Vec<Vec<Value>>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        transcribe_voiceovers_sync(app, clips, model, language)
    })
    .await
    .map_err(|error| error.to_string())?
}

/// Altyazıyı SRT veya WebVTT olarak `out/` klasörüne yazar. İçerik arayüzde gerçek
/// transkript satırlarından üretilir; bu komut yalnızca dosyayı diske koyar.
fn export_captions_sync(
    spec: Value,
    content: String,
    format: Option<String>,
) -> Result<String, String> {
    let extension = match format.as_deref().unwrap_or("srt") {
        "srt" => "srt",
        "vtt" => "vtt",
        _ => return Err("Desteklenmeyen altyazı biçimi.".into()),
    };
    if content.len() > 10 * 1024 * 1024 {
        return Err("Altyazı dosyası 10 MB sınırını aşıyor.".into());
    }
    if content.trim().is_empty() {
        return Err("Dışa aktarılacak altyazı yok.".into());
    }
    let root = project_root()?;
    let id = spec
        .get("id")
        .and_then(Value::as_str)
        .ok_or("Spec içinde id bulunamadı.")?
        .to_string();
    validate_id(&id)?;
    let out_dir = root.join("out");
    fs::create_dir_all(&out_dir).map_err(|error| error.to_string())?;
    let file_name = unique_name(
        &out_dir,
        &format!("{id}-altyazi-{}.{extension}", now_millis()),
    );
    let out_path = out_dir.join(file_name);
    fs::write(&out_path, content).map_err(|error| format!("Altyazı yazılamadı: {error}"))?;
    Ok(out_path.to_string_lossy().to_string())
}

#[tauri::command]
async fn export_captions(
    spec: Value,
    content: String,
    format: Option<String>,
) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || export_captions_sync(spec, content, format))
        .await
        .map_err(|error| error.to_string())?
}

/// Ses dosyasındaki duyulur aralıkları ölçer (`getSilentParts()`).
fn detect_silence_sync(src: String) -> Result<Value, String> {
    let root = project_root()?;
    let input = resolve_public_audio(&root, &src)?;
    let mut command = Command::new("node");
    command
        .arg(root.join("tools").join("silence.mjs"))
        .arg("--input")
        .arg(&input)
        .current_dir(&root)
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    #[cfg(target_os = "windows")]
    command.creation_flags(CREATE_NO_WINDOW);

    let output = command
        .output()
        .map_err(|error| format!("Node başlatılamadı: {error}"))?;
    let stdout = String::from_utf8_lossy(&output.stdout);
    let value = stdout
        .lines()
        .filter_map(|line| serde_json::from_str::<Value>(line).ok())
        .next_back()
        .ok_or_else(|| "Sessizlik ölçümü sonuç döndürmedi.".to_string())?;
    if let Some(error) = value.get("error").and_then(Value::as_str) {
        return Err(error.to_string());
    }
    if !output.status.success() {
        let message = String::from_utf8_lossy(&output.stderr).trim().to_string();
        return Err(if message.is_empty() {
            "Sessizlik ölçümü başarısız.".into()
        } else {
            message
        });
    }
    Ok(value)
}

#[tauri::command]
async fn detect_silence(src: String) -> Result<Value, String> {
    tauri::async_runtime::spawn_blocking(move || detect_silence_sync(src))
        .await
        .map_err(|error| error.to_string())?
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .setup(|app| {
            // Kurulum dizini salt okunur olabilir. Motor ve çalışma verileri
            // kullanıcı veri alanına kopyalanır; proje/medya hiçbir güncellemede silinmez.
            if !cfg!(debug_assertions) {
                let resources = app.path().resource_dir()?;
                let source = resources.join("runtime");
                if source.join("package.json").is_file() {
                    let data = app.path().app_local_data_dir()?.join("workspace");
                    copy_runtime(&source, &data)?;
                    std::env::set_var("MY_VIDEO_ROOT", &data);
                }
            }
            // Asset protokolü yalnızca projenin public klasörüne erişebilsin.
            if let Ok(root) = project_root() {
                // Çökme sonrası yarım kalan yazmaları düzenleyici açılmadan kurtar.
                for id in recover_pending_writes(&root) {
                    diagnostics::record(
                        &root,
                        "warn",
                        "project",
                        &format!("Kurtarılan proje: {id}"),
                    );
                }
                diagnostics::record(&root, "info", "app", "Kadraj açıldı");
                let _ = app
                    .asset_protocol_scope()
                    .allow_directory(root.join("public"), true);
                let _ = app
                    .asset_protocol_scope()
                    .allow_directory(root.join("out"), true);
                // Disk bakımı başlangıcı bloke etmez ve Node yokken açılışı bozmaz.
                std::thread::spawn(move || {
                    prune_retry_audio(&root.join("out"));
                    let mut command = Command::new("node");
                    command
                        .arg(root.join("tools").join("prune-thumbs.mjs"))
                        .current_dir(root)
                        .stdout(Stdio::null())
                        .stderr(Stdio::null());
                    #[cfg(target_os = "windows")]
                    command.creation_flags(CREATE_NO_WINDOW);
                    let _ = command.status();
                });
            }
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            get_environment,
            get_health,
            repair_environment,
            list_assets,
            list_projects,
            load_project,
            save_project,
            delete_project,
            duplicate_project,
            restore_project_backup,
            list_project_versions,
            restore_project_version,
            list_renders,
            export_project,
            import_project,
            cleanup_orphans,
            import_asset,
            generate_voiceover,
            render_project,
            render_still,
            preview_output_name,
            render_thumbs,
            whisper_status,
            whisper_install,
            whisper_cancel,
            whisper_verify,
            whisper_remove,
            transcribe_voiceovers,
            export_captions,
            diagnostics::diagnostics_summary,
            diagnostics::export_diagnostics,
            detect_silence,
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

#[cfg(test)]
mod tests {
    use super::*;

    #[cfg(windows)]
    #[test]
    fn son_kayit_salt_okunur_hedefte_korunur() {
        let root = std::env::temp_dir().join(format!(
            "kadraj-close-{}-{}",
            std::process::id(),
            now_millis()
        ));
        let mut spec = json!({"id":"audit", "name":"ilk"});
        let path = write_spec(&root, &spec).unwrap();
        spec["name"] = json!("son");
        write_spec(&root, &spec).unwrap();
        let original = fs::metadata(&path).unwrap().permissions();
        let mut readonly = original.clone();
        readonly.set_readonly(true);
        fs::set_permissions(&path, readonly).unwrap();
        let result = write_spec(&root, &json!({"id":"audit", "name":"hata"}));
        fs::set_permissions(&path, original).unwrap();
        assert!(result.is_err());
        assert_eq!(
            serde_json::from_slice::<Value>(&fs::read(&path).unwrap()).unwrap(),
            spec
        );
        assert!(!fs::read_dir(path.parent().unwrap())
            .unwrap()
            .flatten()
            .any(
                |e| e.path().ends_with(".tmp") || e.file_name().to_string_lossy().ends_with(".tmp")
            ));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn gecici_dosya_adi_matrisi() {
        for name in [
            "a.tmp.mp4",
            "b.tmp.wav",
            "c.tmp.m4a",
            "d.bak",
            "e.swap.bak",
            "f.kadraj-lock",
            "g.json.lock",
            ".h.json.tmp",
        ] {
            assert!(is_stale_name(Path::new(name)), "{name}");
        }
        for name in ["final.mp4", "project.json", "notes.txt", "archive.bak.zip"] {
            assert!(!is_stale_name(Path::new(name)), "{name}");
        }
    }

    #[test]
    fn saglik_raporu_eksikleri_bildirir_ve_onarim_temizler() {
        let root = std::env::temp_dir().join(format!(
            "kadraj-health-{}-{}",
            std::process::id(),
            now_millis()
        ));
        fs::create_dir_all(root.join("studio-projects")).unwrap();
        fs::write(root.join("package.json"), "{}").unwrap();
        let stale = root.join("out").join("eski.tmp.mp4");
        fs::create_dir_all(stale.parent().unwrap()).unwrap();
        fs::write(&stale, b"x").unwrap();
        fs::File::options()
            .write(true)
            .open(&stale)
            .unwrap()
            .set_modified(SystemTime::now() - Duration::from_secs(2 * 60 * 60))
            .unwrap();

        let before = health_report_at(&root);
        let directories = before
            .checks
            .iter()
            .find(|check| check.id == "directories")
            .unwrap();
        assert_eq!(directories.status, "warn");
        assert!(directories.detail.contains("public/studio"));
        let stale_check = before
            .checks
            .iter()
            .find(|check| check.id == "stale-files")
            .unwrap();
        assert_eq!(stale_check.status, "warn");
        assert_eq!(
            stale_check.detail,
            "1 adet eski geçici dosya temizlenebilir"
        );

        let actions = repair_at(&root).unwrap();
        assert!(root.join("out").is_dir());
        assert!(root.join("public/studio").is_dir());
        assert!(root.join(".cache/whisper").is_dir());
        assert!(!stale.exists());
        assert!(actions.iter().any(|action| action.contains("eski.tmp.mp4")));
        let after = health_report_at(&root);
        assert_eq!(
            after
                .checks
                .iter()
                .find(|check| check.id == "stale-files")
                .unwrap()
                .status,
            "ok"
        );
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn node_destek_matrisi() {
        for version in ["v22.18.0", "22.19.0", "v24.0.0", "v24.19.0"] {
            assert!(node_version_supported(version), "{version}");
        }
        for version in [
            "v18.20.0", "v20.19.0", "v22.13.0", "v22.17.0", "v21.0.0", "", "yok",
        ] {
            assert!(!node_version_supported(version), "{version}");
        }
    }

    #[test]
    fn render_girdisi_proje_kaydini_degistirmez() {
        let root = std::env::temp_dir().join(format!(
            "kadraj-input-test-{}-{}",
            std::process::id(),
            now_millis()
        ));
        fs::create_dir_all(root.join("studio-projects")).unwrap();
        let project = root.join("studio-projects/proje.json");
        fs::write(&project, "guncel proje").unwrap();
        let input_path;
        {
            let input = render_input(
                &root,
                &json!({"id": "proje", "name": "kuyruktaki eski surum"}),
            )
            .unwrap();
            input_path = input.0.join("spec.json");
            assert!(input_path.is_file());
            assert_eq!(fs::read_to_string(&project).unwrap(), "guncel proje");
            let second = render_input(&root, &json!({"id": "proje"})).unwrap();
            assert_ne!(second.0, input.0);
        }
        assert!(!input_path.exists());
        assert_eq!(fs::read_to_string(&project).unwrap(), "guncel proje");
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn varlik_yollari_yeni_proje_icin_yazilir() {
        let mut value = json!({"scenes": [{"images": ["studio/eski/a.png"], "video": "studio/eski/b.mp4"}], "music": {"src": "niko/audio/score.wav"}});
        rewrite_asset_paths(&mut value, "eski", "yeni");
        assert_eq!(value["scenes"][0]["images"][0], "studio/yeni/a.png");
        assert_eq!(value["scenes"][0]["video"], "studio/yeni/b.mp4");
        assert_eq!(value["music"]["src"], "niko/audio/score.wav");
    }

    #[test]
    fn varlik_yollari_disaridaki_metni_degistirmez() {
        let mut value = json!({
            "title": "studio/eski/başlık",
            "logo": "studio/eski/logo.png",
            "voiceovers": [{"src": "studio/eski/vo.wav", "label": "studio/eski/etiket"}],
        });
        rewrite_asset_paths(&mut value, "eski", "yeni");
        assert_eq!(value["title"], "studio/eski/başlık");
        assert_eq!(value["logo"], "studio/yeni/logo.png");
        assert_eq!(value["voiceovers"][0]["src"], "studio/yeni/vo.wav");
        assert_eq!(value["voiceovers"][0]["label"], "studio/eski/etiket");
    }

    #[test]
    fn cikti_adlari_eszamanli_rezerve_edilir() {
        let dir = std::env::temp_dir().join(format!(
            "kadraj-reserve-test-{}-{}",
            std::process::id(),
            now_millis()
        ));
        fs::create_dir_all(&dir).unwrap();
        let first = reserve_output(&dir, "klip.mp4").unwrap();
        let second = reserve_output(&dir, "klip.mp4").unwrap();
        assert_ne!(first.path, second.path);
        assert!(first.lock.is_file());
        assert!(second.lock.is_file());
        let first_lock = first.lock.clone();
        let first_path = first.path.clone();
        drop(first);
        assert!(!first_lock.is_file());
        let third = reserve_output(&dir, "klip.mp4").unwrap();
        assert_eq!(third.path, dir.join("klip.mp4"));
        assert!(!first_path.exists());
        drop(second);
        drop(third);
        fs::remove_dir_all(dir).unwrap();
    }

    #[test]
    fn iptal_tokeni_bir_kez_tuketilir() {
        let token = format!("test-token-{}", now_millis());
        mark_cancelled_token(token.clone());
        assert!(take_cancelled_token(&token));
        assert!(!take_cancelled_token(&token));
    }

    #[test]
    fn turkce_harfler_korunur() {
        assert_eq!(
            sanitize_file_name("Yaz Şarkısı — Bölüm 1.mp4"),
            "Yaz-Şarkısı-—-Bölüm-1.mp4"
        );
        assert_eq!(sanitize_file_name("ÇĞİÖŞÜ çğıöşü.mp4"), "ÇĞİÖŞÜ-çğıöşü.mp4");
    }

    #[test]
    fn yasak_karakterler_atilir() {
        assert_eq!(
            sanitize_file_name("a<b>c:d\"e/f\\g|h?i*j.mp4"),
            "abcdefghij.mp4"
        );
        assert_eq!(
            sanitize_file_name("kontrol\u{0007}karakteri.mp4"),
            "kontrolkarakteri.mp4"
        );
    }

    #[test]
    fn ayrilmis_adlar_kacirilir() {
        assert_eq!(sanitize_file_name("CON.mp4"), "_CON.mp4");
        assert_eq!(sanitize_file_name("nul.txt"), "_nul.txt");
        assert_eq!(sanitize_file_name("COM9"), "_COM9");
        assert_eq!(sanitize_file_name("LPT1.mp4"), "_LPT1.mp4");
        assert_eq!(sanitize_file_name("CONSOLE.mp4"), "CONSOLE.mp4");
    }

    #[test]
    fn bos_ad_yedege_duser() {
        assert_eq!(sanitize_file_name(""), "video");
        assert_eq!(sanitize_file_name("***"), "video");
        assert_eq!(sanitize_file_name("..."), "video");
        assert_eq!(sanitize_asset_name("***"), "asset");
    }

    #[test]
    fn sondaki_nokta_ve_bosluk_kirpilir() {
        assert_eq!(sanitize_file_name("ad...   "), "ad");
        assert_eq!(sanitize_file_name("ad.mp4. "), "ad.mp4");
    }

    #[test]
    fn uzun_ad_kisaltilir_ve_uzanti_korunur() {
        let long = format!("{}.mp4", "a".repeat(300));
        let safe = sanitize_file_name(&long);
        assert!(
            safe.chars().count() <= MAX_FILE_NAME_CHARS,
            "ad çok uzun: {}",
            safe.chars().count()
        );
        assert!(safe.ends_with(".mp4"));
    }

    #[test]
    fn nfc_normalizasyonu_uygulanir() {
        // "e" + birleşik akut aksan → tek NFC karakteri.
        assert_eq!(sanitize_file_name("Cafe\u{0301}.mp4"), "Café.mp4");
    }

    #[test]
    fn benzersiz_ad_uretir() {
        let dir = std::env::temp_dir().join(format!("kadraj-unique-{}", now_millis()));
        fs::create_dir_all(&dir).unwrap();
        fs::write(dir.join("klip.mp4"), b"x").unwrap();
        assert_eq!(unique_name(&dir, "klip.mp4"), "klip-1.mp4");
        fs::write(dir.join("klip-1.mp4"), b"x").unwrap();
        assert_eq!(unique_name(&dir, "klip.mp4"), "klip-2.mp4");
        let _ = fs::remove_dir_all(dir);
    }

    #[test]
    fn gecerli_kimlik_denetlenir() {
        assert!(validate_id("proje-1").is_ok());
        assert!(validate_id("Proje").is_err());
        assert!(validate_id("proje_1").is_err());
        assert!(validate_id("").is_err());
        assert!(validate_id(&"a".repeat(91)).is_err());
    }

    #[test]
    fn guvenli_goreli_yol_denetlenir() {
        assert!(is_safe_relative(Path::new("studio/proje/a.png")));
        assert!(!is_safe_relative(Path::new("../gizli.png")));
        assert!(!is_safe_relative(Path::new("studio/../../gizli.png")));
        assert!(!is_safe_relative(Path::new("C:/Windows/a.png")));
    }

    #[test]
    fn kok_altindaki_yol_goreli_yazilir() {
        let root = Path::new("C:/proje");
        assert_eq!(
            relative_to(root, Path::new("C:/proje/public/a.png")),
            Some("public/a.png".into())
        );
        assert_eq!(relative_to(root, Path::new("C:/baska/a.png")), None);
    }

    #[test]
    fn cokme_sonrasi_yarim_yazma_kurtarilir() {
        let root = std::env::temp_dir().join(format!(
            "kadraj-recover-{}-{}",
            std::process::id(),
            now_millis()
        ));
        let dir = root.join("studio-projects");
        fs::create_dir_all(&dir).unwrap();
        // Çökme anını taklit et: hedef eski sürüm, geçici dosya yeni sürüm, günlük duruyor.
        fs::write(
            dir.join("proje.json"),
            "{\"id\":\"proje\",\"name\":\"eski\"}",
        )
        .unwrap();
        std::thread::sleep(Duration::from_millis(20));
        let temp = dir.join(".proje-1.json.tmp");
        fs::write(&temp, "{\"id\":\"proje\",\"name\":\"yeni\"}").unwrap();
        fs::write(dir.join(".proje.journal"), ".proje-1.json.tmp").unwrap();

        let recovered = recover_pending_writes(&root);
        assert_eq!(recovered, vec!["proje".to_string()]);
        let text = fs::read_to_string(dir.join("proje.json")).unwrap();
        assert!(text.contains("yeni"), "{text}");
        assert!(!temp.exists());
        assert!(!dir.join(".proje.journal").exists());
        let log = fs::read_to_string(dir.join("recovery.log")).unwrap();
        assert!(log.contains("kurtarıldı"), "{log}");
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn bozuk_gecici_dosya_projeye_terfi_etmez() {
        let root = std::env::temp_dir().join(format!(
            "kadraj-recover-bad-{}-{}",
            std::process::id(),
            now_millis()
        ));
        let dir = root.join("studio-projects");
        fs::create_dir_all(&dir).unwrap();
        fs::write(
            dir.join("proje.json"),
            "{\"id\":\"proje\",\"name\":\"eski\"}",
        )
        .unwrap();
        let temp = dir.join(".proje-2.json.tmp");
        fs::write(&temp, "{\"id\":\"proje\",").unwrap();
        fs::write(dir.join(".proje.journal"), ".proje-2.json.tmp").unwrap();

        let recovered = recover_pending_writes(&root);
        assert!(recovered.is_empty());
        let text = fs::read_to_string(dir.join("proje.json")).unwrap();
        assert!(text.contains("eski"), "{text}");
        assert!(!temp.exists());
        let log = fs::read_to_string(dir.join("recovery.log")).unwrap();
        assert!(log.contains("atlandı"), "{log}");
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn eszamanli_yazma_kilidi_diger_pencerede_beklemez_hata_verir() {
        let root = std::env::temp_dir().join(format!(
            "kadraj-lock-{}-{}",
            std::process::id(),
            now_millis()
        ));
        let dir = root.join("studio-projects");
        fs::create_dir_all(&dir).unwrap();
        let lock = acquire_spec_lock(&dir, "proje").unwrap();
        // İkinci "pencere" aynı kilit dosyasını görür: bayat değil, bekleme sürer.
        let blocked = acquire_spec_lock(&dir, "proje");
        assert!(blocked.is_err(), "ikinci yazma kilit almamalı");
        drop(lock);
        let again = acquire_spec_lock(&dir, "proje").unwrap();
        drop(again);
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn surum_gecmisi_listelenir_ve_geri_yuklenir() {
        let root = std::env::temp_dir().join(format!(
            "kadraj-versions-{}-{}",
            std::process::id(),
            now_millis()
        ));
        fs::create_dir_all(backups_dir(&root, "proje")).unwrap();
        // write_spec .bak üretir; anlık görüntüyü elle koy.
        write_spec(&root, &json!({"id":"proje","name":"ilk"})).unwrap();
        write_spec(&root, &json!({"id":"proje","name":"ikinci"})).unwrap();
        let snapshot = backups_dir(&root, "proje").join("snapshot-1000.json");
        fs::write(&snapshot, "{\"id\":\"proje\",\"name\":\"anlık\"}").unwrap();

        let versions = version_entries(&root, "proje");
        assert!(versions.iter().any(|(name, _)| name == "backup"));
        assert!(versions
            .iter()
            .any(|(name, _)| name == "snapshot-1000.json"));
        assert_eq!(name_from_snapshot("snapshot-1000.json"), 1000);

        let text = fs::read_to_string(&snapshot).unwrap();
        assert!(text.contains("anlık"));
        fs::remove_dir_all(root).unwrap();
    }

    #[test]
    fn whisper_iptal_isareti_cache_altinda_temizlenir() {
        let root = std::env::temp_dir().join(format!(
            "kadraj-whisper-cancel-{}-{}",
            std::process::id(),
            now_millis()
        ));
        let file = whisper_cancel_file(&root);
        assert_eq!(
            file,
            root.join(".cache").join("whisper").join("cancel.download")
        );
        fs::create_dir_all(file.parent().unwrap()).unwrap();
        fs::write(&file, b"1").unwrap();
        assert!(file.is_file());
        fs::remove_file(&file).unwrap();
        assert!(!file.exists());
        fs::remove_dir_all(root).unwrap();
    }
}
