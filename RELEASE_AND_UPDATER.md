# Release & Signed Auto-Updates Checklist

The Wing-It-style **Update available** popup (with **Added / Changed / Fixed** sections, **Skip this version**, **Later**, and **Update now**) and the **What's new** changelog viewer are already built into the app.

## 1. Publish `v1.0.0` for Nikki (Unsigned, via GitHub Desktop)
1. Copy the updated files into your local Hearth folder and commit + push to `main` in **GitHub Desktop**.
2. Wait for the **Build & Release Windows EXE** GitHub Actions workflow to turn green (manual run or tag push).
3. In **GitHub Desktop**, go to **History** → right-click the commit → **Create Tag…** → name it `v1.0.0` → click **Create Tag** → **Push origin**.
4. GitHub Actions will attach `Hearth_*_x64-setup.exe` and `hearth-offline.exe` to **Releases → v1.0.0**. Send Nikki that Release link to download.

## 2. Enable Signed Auto-Updates (So the Launch Popup Goes Live)
Tauri requires a real cryptographic signing keypair so Windows never installs a tampered update. You only do this once:
1. On your PC inside the repo folder, run:
   ```powershell
   npx tauri signer generate -w $HOME\.tauri\hearth.key
   ```
   Copy the printed **public key** (`pubkey`) and save the `.key` file safely.
2. On GitHub → **Kierra19/Hearth → Settings → Secrets and variables → Actions → New repository secret**:
   - `TAURI_SIGNING_PRIVATE_KEY` = full contents of `hearth.key`
   - `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` = your key password (skip if blank)
3. Update 3 files and push your next tag (e.g. `v1.1.0`):
   - `src-tauri/tauri.conf.json`:
     - Set `"createUpdaterArtifacts": true`
     - Add under `"plugins"`:
       ```json
       "updater": {
         "pubkey": "PASTE_YOUR_PUBLIC_KEY_HERE",
         "endpoints": [
           "https://github.com/Kierra19/Hearth/releases/latest/download/latest.json"
         ]
       }
       ```
   - `src-tauri/src/lib.rs`: uncomment `.plugin(tauri_plugin_updater::Builder::new().build())`.
   - `src-tauri/capabilities/default.json`: add `"updater:default"` to `"permissions"`.
4. `.github/workflows/build-exe.yml` already passes both signing secrets and attaches `.sig` files when present.

## 3. Release Notes Format (Powers the Update Popup)
When you edit a GitHub Release body (e.g., `v1.1.0`), use headings like this so Hearth sorts every bullet automatically into the **Added**, **Changed**, and **Fixed** badges:

```markdown
### Added
- New study timer on the Quiz screen

### Changed
- Larger font option in Reader view

### Fixed
- Fixed typo in sample chemistry deck
```
