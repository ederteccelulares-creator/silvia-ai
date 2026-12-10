# Silvia AI — Windows-first rebuild

Silvia is being rebuilt as a Windows 10 desktop assistant. This branch is the clean desktop-first track; the previous web/Supabase implementation remains untouched on the other branches.

## Current first milestone

- Tauri 2 desktop shell.
- React + TypeScript interface.
- Portuguese text chat UI.
- Optional speech-to-text when the Windows webview supports it.
- Three explicit local actions: open Notepad, Calculator, and File Explorer.
- No arbitrary terminal commands, PowerShell, file deletion, or background computer control.
- Browser preview cannot execute local Windows actions.

## Run locally

Requirements: Node.js 22, Rust stable, and the Windows build prerequisites for Tauri 2.

```bash
npm install
npm run tauri dev
```

## Build installer

```bash
npm run tauri -- build
```

GitHub Actions also builds Windows NSIS/MSI installers on pushes to `silvia-windows-v2` or by manual workflow dispatch. The generated installer is an artifact of the workflow, not yet a signed public release.

## Development principles

1. Make one feature work and test it before adding the next.
2. The assistant must say when a capability is not connected; never simulate an AI answer.
3. Local actions use a strict allowlist implemented in Rust.
4. Destructive actions require explicit confirmation and are not part of this first milestone.
5. AI, web search, memory, and wake-word activation will be integrated only after the desktop base passes tests.
6. Keep Edertec OS Pro and Eparts completely separate.

## Project layout

- `src/`: desktop UI
- `src-tauri/`: native Windows application and allowlisted local commands
- `.github/workflows/build-windows-desktop.yml`: Windows installer build
