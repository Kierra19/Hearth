# Building Hearth as a Standalone Offline Windows `.exe`

This project is 100% client-side and offline. It has **no server**, **no database backend**, **no API keys**, and **no external network calls** (even Fraunces and Outfit fonts are bundled locally in `public/fonts/`, and Tauri's CSP sets `connect-src 'none'`).

## What changed from the Grok workspace
- Stripped TanStack Start SSR, Nitro/Vercel output, Postgres/PGLite, auth, P2P, and `.grok/` scaffolding.
- Replaced `api.x.ai` server calls with a 100% local, deterministic note-to-deck compiler (`src/lib/study/compile-local.ts`).
- Fixed seat isolation in `due.ts` and `scores.tsx` so your due queue and weak topics stay separate from your partner's.
- Added single-deck JSON export (`Share`) and non-destructive **Merge backup** in Settings so sending decks/scores back and forth never wipes existing data.
- Fixed short-answer grading (`grade.ts`) for short terms (`pH`, `O2`, `Na`) and word-boundary matching.
- Added `10` and `20` quiz lengths, duplicate-safe React choice keys, and `Enter` submit for MCQ/TF.

## Option A: Build locally on Windows (recommended for full control)
1. Install **Node.js 20+** and **Rust** (`rustup.rs`, default Windows MSVC toolchain).
2. Make sure **Microsoft C++ Build Tools** (Desktop development with C++) and **WebView2** (pre-installed on Windows 10/11) are installed.
3. Run:
   ```powershell
   npm install
   npm run tauri:build
   ```
4. Send your partner either:
   - The portable binary: `src-tauri/target/release/hearth-offline.exe` (smallest, zero-install)
   - Or the installer: `src-tauri/target/release/bundle/nsis/Hearth_1.0.0_x64-setup.exe`

> **Icons**: `src-tauri/tauri.conf.json` leaves `bundle.icon` empty so it compiles cleanly without generating icons first. To add a custom app icon later, place a 1024×1024 PNG at `src-tauri/icon.png` and run `npx tauri icon src-tauri/icon.png`.

## Option B: Build in the cloud via GitHub Actions (no Rust install needed)
1. Push this folder to a private GitHub repository.
2. Open the **Actions** tab → **Build Windows EXE** → **Run workflow**.
3. Download the `hearth-windows` artifact zip containing `hearth-offline.exe` and the NSIS installer.
