# GitHub & Auto-Update Setup Guide

This guide sets up automatic Windows `.exe` builds, downloadable **GitHub Releases**, and one-click **in-app auto-updates** for Hearth.

## 1. Create a GitHub repository & push this folder
1. Create a new repository on GitHub (e.g., `hearth-offline`).
   - **Tip**: A **public** repo lets Tauri's updater download `latest.json` without authentication tokens. (If you use a private repo, your partner can still download updates manually from the Releases page.)
2. Push this folder:
   ```bash
   git init
   git add .
   git commit -m "Initial Hearth offline release"
   git branch -M main
   git remote add origin https://github.com/Kierra19/Hearth.git
   git push -u origin main
   ```

## 2. Generate a signing keypair (one time only)
Tauri signs every update so the app knows it really came from you:
```bash
npm install
npx tauri signer generate -w ~/.tauri/hearth.key
```
This creates two files:
- `~/.tauri/hearth.key` — **PRIVATE** key (never commit this!)
- `~/.tauri/hearth.key.pub` — **PUBLIC** key (safe to put in `tauri.conf.json`)

## 3. Configure `src-tauri/tauri.conf.json`
Replace the two placeholders in `src-tauri/tauri.conf.json`:
1. In `plugins.updater.endpoints`: replace `Kierra19/Hearth` with your actual GitHub username and repo name.
2. In `plugins.updater.pubkey`: paste the contents of `~/.tauri/hearth.key.pub`.

## 4. Add GitHub Secrets (for signed auto-updates)
In your GitHub repo → **Settings** → **Secrets and variables** → **Actions** → **New repository secret**:
- `TAURI_SIGNING_PRIVATE_KEY` → paste the contents of `~/.tauri/hearth.key`
- `TAURI_SIGNING_PRIVATE_KEY_PASSWORD` → the password you chose (leave blank or omit if none)

## 5. Publish a release (`v1.0.0`, `v1.0.1`, etc.)
Whenever you want to roll out an update:
1. Bump `"version"` in **all three** files so they match:
   - `package.json`
   - `src-tauri/tauri.conf.json`
   - `src-tauri/Cargo.toml`
2. Commit and push a matching git tag:
   ```bash
   git add .
   git commit -m "Release v1.0.1"
   git tag v1.0.1
   git push origin main --tags
   ```
3. GitHub Actions automatically builds the Windows `.exe` installer, signs it, generates `latest.json`, and publishes a GitHub Release.

## 6. How Nikki gets updates
- **First time**: Send her the **Releases** link (`https://github.com/Kierra19/Hearth/releases/latest`) and have her download `Hearth_x.x.x_x64-setup.exe`.
- **Every update after that**: Inside Hearth, open **Settings → Updates → Check for updates**. If a newer release exists on GitHub, she clicks **Download & restart** — done! If she's offline, Hearth stays 100% functional with no errors.
