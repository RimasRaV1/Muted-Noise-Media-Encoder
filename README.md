# Muted Noise Media Encoder

**Version:** `2026.12.1`  
**Platforms:** Windows · macOS (Apple Silicon & Intel) · Linux (Tauri v2 Desktop App)

A modern, local-first desktop video & audio encoder designed around **SVT-AV1-Tritium** parallel keyframe-aligned chunked encoding, full **Dolby Vision / HDR10+ / HDR10** preservation, true **10-bit SDR → HDR10/HLG** conversion, **Audio-Only** transcoding, reusable **JSON batch presets**, and a **60-language** interface.

---

## Key Advantages / Pagrindiniai privalumai

- **Native Cross-Platform Desktop App — No `.bat` / Shell Scripts, No Port Conflicts**
  Built with **Tauri v2** (native WebView2 on Windows, WKWebView on macOS, WebKitGTK on Linux). Launches as a native desktop app with an automatic invisible local engine on a dynamic free port (`127.0.0.1:0`), allowing multiple encoding apps to run side by side without port `3000` collisions.
- **System Tray & Safe Close Dialog**
  Closing the window lets you choose whether to **Stop Encoding & Exit**, **Minimize to System Tray** (continues encoding in the background with live progress tooltip and tray pause/resume), or **Minimize to Taskbar**.
- **Native Parallel SVT-AV1-Tritium Segmentation & Auto-Resume Checkpoints**
  Splits video cleanly on keyframes (`0 GB` intermediate video copies) across `1–8` parallel `SvtAv1EncApp` workers. Every finished chunk is saved as a checkpoint — if encoding is paused, stopped, or interrupted by a power loss, it resumes without losing completed work.
- **Frame-Accurate Dolby Vision RPU & HDR10+ Dynamic Metadata**
  Automatically detects HDR10, HDR10+, HLG, and Dolby Vision profiles via `ffprobe`. Extracts and slices Dolby Vision RPU (`dovi_tool`) and HDR10+ JSON (`hdr10plus_tool`) frame-accurately per segment and re-injects them seamlessly.
- **True 10-Bit SDR → HDR10 / HLG Conversion**
  Context-aware HDR tab switches automatically for SDR sources (`Keep SDR` vs `Convert to HDR`). Uses a floating-point 33³ tetrahedral 3D LUT pipeline (`format=rgb48le` → `lut3d` → `yuv420p10le`) with selectable inverse tone-mapping curves (**ITU-R BT.2408-5**, **ACES Filmic**, **Reinhard**, **ST 2084 PQ**), CIE chromaticity **skin-tone protection**, specular bloom, shadow lift, gamut expansion, Rec.709 → BT.2020 matrix, live Rec.709-safe A/B preview, and official HDR10 bitstream & container tags (recognized by PotPlayer, VLC, TVs, and YouTube).
- **High-Quality HDR → SDR Tone Mapping**
  Supports `libplacebo` and `zscale` engines with `BT.2446a`, `Hable`, `Mobius`, `Reinhard`, and `Spline` curves and configurable target peak nits.
- **Multi-Codec Video + Audio-Only Mode (`Video Codec: None`)**
  Supports **SVT-AV1-Tritium**, **H.265 (`libx265` 10-bit)**, **H.264 (`libx264`)**, **VP9 (`libvpx-vp9`)**, **SVT-AV1 (FFmpeg)**, **ProRes 422 HQ**, **Copy (Passthrough)**, and **None (Audio Only)** for direct audio transcoding/extraction with automatic container matching (`.opus`, `.m4a`, `.mp3`, `.flac`, `.wav`, `.ogg`, `.mka`).
- **Parallel Multi-Track Audio, Subtitles & Chapters**
  Transcode multiple audio tracks in parallel (default **Opus** preserving `7.1`, `5.1`, `2.0`, `1.0` layouts, plus AAC, MP3, FLAC, WAV PCM 16-bit, or Copy), manage internal/external subtitles (`.srt`, `.ass`, `.vtt`, `.sup`) with drag-and-drop, and preserve chapter markers.
- **Interactive Video Preview & Filters**
  Real FFmpeg frame extraction with timeline scrubbing, interactive drag-handle **Crop** overlay, automatic black-bar **Autocrop** with Undo, **Deinterlace** (`bwdif`, `yadif`, `w3fdif`), **Flip**, **Rotate**, and orientation-aware **Resize** (16:9 & 9:16 vertical).
- **StaxRip-Style 2-Tier Live Progress**
  Displays both **Active Task(s)** (including parallel audio tracks or parallel video segments with live `fps` / speed) and **Overall Progress** in the bottom control bar, plus a full searchable command & error log.
- **Reusable Batch Presets (`.json`)**
  Export your full encoder setup (video, audio rules, subtitle rules, HDR, filters, container) into a clean `.json` preset file, load presets via button or drag-and-drop anywhere on the window, save to a Quick-Load list, and pin an active preset to auto-apply across batch files.
- **1-Click Portable Tool Manager (`./tools/`) + Homebrew / System Auto-Detection**
  Automatically verifies and installs/updates `FFmpeg`, `FFprobe`, `SVT-AV1-Tritium`, `MKVToolNix (mkvmerge)`, `dovi_tool`, and `hdr10plus_tool` into a local writable folder. On macOS and Linux, existing Homebrew (`/opt/homebrew/bin`) or package-manager (`/usr/bin`) binaries are also detected automatically.
- **Queue & Power Management**
  Reorderable job queue with skip checkboxes, **Prevent Sleep** during encoding (`SetThreadExecutionState` on Windows, `caffeinate` on macOS, `systemd-inhibit` on Linux), and a 60-second cancellable post-queue **Sleep** or **Shut Down** action.
- **60-Language UI with RTL Support**
  Automatic browser/region language detection, smart search & sorting (Smart / Region / A–Z), and full RTL layout support.

---

## Download & Installation

Download the latest version for your operating system from the **Releases** page:

### Windows (x64)
- **Installer (`MutedNoiseMediaEncoder-2026.12.1-Setup.exe`)** — Standard per-user Windows installer (no Administrator privileges required, avoids Windows Protected Folder restrictions).
- **Portable (`MutedNoiseMediaEncoder-2026.12.1-Windows-Portable.zip`)** — Extract to any writable folder and run `Muted Noise Media Encoder.exe` directly.

### macOS (Apple Silicon & Intel)
- **Apple Silicon M1/M2/M3/M4 (`MutedNoiseMediaEncoder-2026.12.1-macOS-AppleSilicon.dmg`)**
- **Intel Mac (`MutedNoiseMediaEncoder-2026.12.1-macOS-Intel.dmg`)**
- Open the `.dmg`, drag **Muted Noise Media Encoder** into **Applications**, and launch.
  *(If macOS Gatekeeper warns on first launch of an unsigned build, right-click the app → **Open**, or run `xattr -cr "/Applications/Muted Noise Media Encoder.app"` once in Terminal.)*

### Linux (x64)
- **Ubuntu / Debian / Mint (`MutedNoiseMediaEncoder-2026.12.1-Linux-x64.deb`)** — Install via `sudo apt install ./MutedNoiseMediaEncoder-2026.12.1-Linux-x64.deb`.
- **Portable (`MutedNoiseMediaEncoder-2026.12.1-Linux-x64-Portable.tar.gz`)** — Extract anywhere and run `./muted-noise-media-encoder` (works on Fedora, Arch, openSUSE, Ubuntu, etc., with `webkit2gtk-4.1` installed).

### First Launch — Encoding Tools
Open the **Tools** tab and click **Install Required Tools** to download `FFmpeg`, `FFprobe`, and optional encoders (`SVT-AV1-Tritium`, `MKVToolNix`, `dovi_tool`, `hdr10plus_tool`) in one click. On macOS or Linux, tools installed via Homebrew (`brew install ffmpeg mkvtoolnix svt-av1`) or your system package manager (`sudo apt install ffmpeg mkvtoolnix`) are also detected automatically.

---

## Lietuviškas aprašymas (Santrauka)

**Muted Noise Media Encoder** — tai moderni **Windows, macOS ir Linux** darbalaukio (Tauri v2) medijos kodavimo programa be `.bat` failų ir be užimtų prievadų konfliktų.

### Kodėl verta rinktis?
1. **Tikra darbalaukio programa Windows, macOS ir Linux sistemoms** — Windows Installer / Portable ZIP, macOS Apple Silicon & Intel `.dmg`, Linux `.deb` ir Portable `.tar.gz` su automatiniu nematomu vietiniu varikliu, nuleidimu į dėklą (System Tray) ir saugiu išjungimo dialogu kodavimo metu.
2. **SVT-AV1-Tritium lygiagretus segmentavimas su tęsimu (Checkpoint)** — skaido vaizdą pagal raktinius kadrus be tarpinių gigabaitų kopijų, koduoja keliais procesais vienu metu ir leidžia tęsti darbą po pauzės ar elektros dingimo.
3. **Pilnas HDR, Dolby Vision, HDR10+ ir tikras 10-bit SDR → HDR10/HLG** — automatiškai išsaugo Dolby Vision RPU ir HDR10+ metaduomenis kiekvienam segmentui, atlieka aukštos kokybės HDR → SDR (libplacebo/zscale) bei 10 bitų 3D LUT SDR → HDR10 konvertavimą su odos tonų apsauga ir gyva A/B peržiūra.
4. **Tik garso režimas (`Video Codec: None`)** — leidžia perkoduoti garso failus ar išskirti garso takelius tiesiai į OPUS, M4A, MP3, FLAC, WAV, OGG ar MKA.
5. **Paketinių nustatymų šablonai (`.json`)** — eksportuokite ir įkelkite (arba tiesiog užtempkite ant lango) nustatymų profilius ir automatiškai taikykite juos visiems naujai įkeliamiems failams.
6. **StaxRip stiliaus dviejų lygių progreso juosta** — rodo tiek dabar lygiagrečiai vykdomas užduotis (garso takelius ar vaizdo segmentus), tiek bendrą kodavimo progresą.
7. **Automatinis įrankių diegimas 1 paspaudimu + Homebrew / sistemos atpažinimas** — `FFmpeg`, `FFprobe`, `SVT-AV1-Tritium`, `MKVToolNix`, `dovi_tool`, `hdr10plus_tool` įdiegiami į vietinį `./tools/` aplanką arba automatiškai atpažįstami iš macOS/Linux paketų tvarkyklių.
8. **60 kalbų sąsaja** su išmaniąja paieška ir automatiniu regiono atpažinimu.
