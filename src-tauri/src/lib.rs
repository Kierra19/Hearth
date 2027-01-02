use serde::{Deserialize, Serialize};
use std::time::Duration;

const RELEASES_API_URL: &str = "https://api.github.com/repos/Kierra19/Hearth/releases/latest";
const ALLOWED_REPO_PREFIX: &str = "https://github.com/Kierra19/Hearth/";
const ALLOWED_DOWNLOAD_PREFIX: &str = "https://github.com/Kierra19/Hearth/releases/download/";

#[derive(Deserialize)]
struct GitHubAsset {
    name: String,
    browser_download_url: String,
}

#[derive(Deserialize)]
struct GitHubRelease {
    tag_name: String,
    html_url: String,
    body: Option<String>,
    published_at: Option<String>,
    #[serde(default)]
    assets: Vec<GitHubAsset>,
}

#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
struct ReleaseInfo {
    version: String,
    notes: String,
    published_at: Option<String>,
    release_url: String,
    download_url: Option<String>,
    asset_name: Option<String>,
}

fn sanitize_exe_name(raw: &str) -> String {
    let cleaned: String = raw
        .chars()
        .filter(|c| c.is_ascii_alphanumeric() || matches!(c, '.' | '_' | '-'))
        .collect();
    if cleaned.to_ascii_lowercase().ends_with(".exe") && !cleaned.is_empty() {
        cleaned
    } else {
        "Hearth-setup.exe".to_string()
    }
}

#[tauri::command]
async fn check_github_release() -> Result<Option<ReleaseInfo>, String> {
    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .user_agent("Hearth-Offline-Study-App/1.0")
        .build()
        .map_err(|e| format!("Failed to initialize update client: {e}"))?;

    let resp = client
        .get(RELEASES_API_URL)
        .header("Accept", "application/vnd.github+json")
        .send()
        .await
        .map_err(|e| if e.is_timeout() { "Request to GitHub Releases timed out (15s).".to_string() } else { format!("Could not reach GitHub Releases: {e}") })?;

    if resp.status().as_u16() == 404 {
        return Ok(None);
    }
    if !resp.status().is_success() {
        return Err(format!("GitHub Releases returned status {}", resp.status()));
    }

    let release: GitHubRelease = resp
        .json()
        .await
        .map_err(|e| format!("Invalid release metadata from GitHub: {e}"))?;

    let version = release
        .tag_name
        .trim()
        .trim_start_matches(['v', 'V'])
        .to_string();

    // Prefer the NSIS setup installer, fall back to any .exe asset.
    let chosen_asset = release
        .assets
        .iter()
        .find(|a| {
            let lower = a.name.to_ascii_lowercase();
            lower.ends_with(".exe") && lower.contains("setup")
        })
        .or_else(|| {
            release
                .assets
                .iter()
                .find(|a| a.name.to_ascii_lowercase().ends_with(".exe"))
        });

    Ok(Some(ReleaseInfo {
        version,
        notes: release.body.unwrap_or_default(),
        published_at: release.published_at,
        release_url: release.html_url,
        download_url: chosen_asset.map(|a| a.browser_download_url.clone()),
        asset_name: chosen_asset.map(|a| a.name.clone()),
    }))
}

#[tauri::command]
async fn download_and_launch_update(
    app: tauri::AppHandle,
    download_url: String,
    asset_name: String,
) -> Result<String, String> {
    if !download_url.starts_with(ALLOWED_DOWNLOAD_PREFIX) {
        return Err("Refused to download from an unexpected URL.".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(120))
        .user_agent("Hearth-Offline-Study-App/1.0")
        .build()
        .map_err(|e| format!("Failed to initialize download client: {e}"))?;

    let resp = client
        .get(&download_url)
        .send()
        .await
        .map_err(|e| format!("Download failed: {e}"))?;

    if !resp.status().is_success() {
        return Err(format!("Download returned status {}", resp.status()));
    }

    let bytes = resp
        .bytes()
        .await
        .map_err(|e| format!("Failed reading downloaded installer: {e}"))?;

    let safe_name = sanitize_exe_name(&asset_name);
    let dest = std::env::temp_dir().join(&safe_name);
    std::fs::write(&dest, &bytes)
        .map_err(|e| format!("Failed saving installer to temp folder: {e}"))?;

    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x0800_0000;

        let current_exe = std::env::current_exe()
            .map_err(|e| format!("Could not determine current app path: {e}"))?;
        let dest_ps = dest.to_string_lossy().replace('\'', "''");
        let exe_ps = current_exe.to_string_lossy().replace('\'', "''");

        // Wait briefly for Hearth to close, install silently (/S skips wizard and data wipe),
        // relaunch the updated app, and delete the temporary installer.
        let ps_script = format!(
            "Start-Sleep -Milliseconds 1200;              Start-Process -FilePath '{dest_ps}' -ArgumentList '/S' -Wait;              if (Test-Path '{exe_ps}') {{ Start-Process -FilePath '{exe_ps}' }};              Remove-Item -LiteralPath '{dest_ps}' -Force -ErrorAction SilentlyContinue"
        );

        std::process::Command::new("powershell")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-WindowStyle",
                "Hidden",
                "-Command",
                &ps_script,
            ])
            .creation_flags(CREATE_NO_WINDOW)
            .spawn()
            .map_err(|e| format!("Could not start silent updater: {e}"))?;

        app.exit(0);
    }

    #[cfg(not(target_os = "windows"))]
    {
        let _ = app;
        std::process::Command::new(&dest)
            .spawn()
            .map_err(|e| format!("Saved installer but could not launch it: {e}"))?;
    }

    Ok(dest.display().to_string())
}

#[tauri::command]
fn open_release_page(url: String) -> Result<(), String> {
    if !url.starts_with(ALLOWED_REPO_PREFIX) {
        return Err("Refused to open an unexpected URL.".to_string());
    }
    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("cmd")
            .args(["/C", "start", "", &url])
            .spawn()
            .map_err(|e| format!("Could not open browser: {e}"))?;
    }
    #[cfg(not(target_os = "windows"))]
    {
        let _ = url;
    }
    Ok(())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_fs::init())
        .plugin(tauri_plugin_process::init())
        .invoke_handler(tauri::generate_handler![
            check_github_release,
            download_and_launch_update,
            open_release_page
        ])
        .run(tauri::generate_context!())
        .expect("error while running Hearth");
}
