# Muted Noise Media Encoder

**Version:** `2026.12.1`  
**License:** [MIT License](./LICENSE) (see [Third-Party Tools & Licenses](./THIRD_PARTY_LICENSES.md))  
**Platforms:** Windows · macOS (Apple Silicon & Intel) · Linux (Tauri v2 Desktop App)

A modern, local-first desktop video & audio encoder built around **keyframe-aligned parallel segmentation with crash/power-loss auto-resume**, **Redo Video Only** (re-encode video with updated settings while keeping already-encoded audio & HDR metadata), and **simple visual Autocrop, interactive crop & rotation** — alongside full **Dolby Vision / HDR10+ / HDR10** preservation, true **10-bit SDR → HDR10/HLG** conversion, **Target File Size (1-Pass / 2-Pass VBR)**, **Pause & Hibernate**, and a **60-language** interface.

![Muted Noise Media Encoder](./public/assets/aistudio/Muted_Noise_Media_Encoder_QE1UclPHn3_3728eed6.png)

---

## Core Strengths / Pagrindiniai privalumai

### 1. Keyframe-Aligned Segmentation, Crash/Power-Loss Resume & Redo Video Only (Keep Encoded Audio)
- **Zero-Copy Keyframe Segmentation & Checkpoints:** Splits video cleanly on keyframes (`0 GB` intermediate video copies) across `1–8` parallel `SvtAv1EncApp` workers. Every finished chunk, audio track, and extracted HDR metadata file is saved as an atomic checkpoint — if encoding is paused, interrupted by a crash, or cut off by a power loss, it resumes right where it left off without losing completed work.
- **Catch Oversized Encodes Early & Redo Video Only:** Live final file size estimation projects total output size from the average encoding bitrate as encoding progresses, with an **Oversized Encode Guard** (`Warn Only`, `Pause`, or `Pause & Hibernate`). If an encode is trending larger than the source (or target size), you do **not** have to throw away the audio tracks you already transcoded: click **Redo Video**, raise CRF or switch to **Target File Size (1-Pass / 2-Pass VBR)**, and re-encode **only the video** while instantly reusing all already-encoded audio tracks, extracted Dolby Vision RPU / HDR10+ metadata, subtitles, chapters, and keyframe index.

### 2. Simple Visual Autocrop, Drag-Handle Crop & Orientation-Aware Rotation
- **Effortless Preview & Crop Workflow:** Real FFmpeg frame extraction with timeline scrubbing, 1-click multi-point **Autocrop** (with instant **Undo** and **Reset**), and interactive drag-handle cropping right on the preview frame.
- **Clean Rotation & Flip That Just Works:** Rotate (`90° CW`, `90° CCW`, `180°`) and Flip (`Horizontal`, `Vertical`, `Both`) automatically transform crop coordinates and adjust landscape/portrait resize presets (16:9 & 9:16 vertical) without manual filter math, paired with **Deinterlace** (`bwdif`, `yadif`, `w3fdif`).

---

## Additional Features

- **Target File Size (1-Pass & 2-Pass VBR) + Bitrate Budget Calculator**
  Switch between **Quality (CRF)** and **Target File Size (VBR)** for SVT-AV1-Tritium, H.265 (`libx265`), H.264 (`libx264`), VP9 (`libvpx-vp9`), and FFmpeg SVT-AV1. Choose fixed `MB`/`GB`, `% of source`, or quick size presets (`25%`, `50%`, `70%`, `700 MB`, `2 GB`, `4.7 GB`, `8 GB`), select **1-Pass** or **2-Pass VBR**, and inspect the live breakdown of video, audio, and container overhead before encoding.
- **Pause & Hibernate (True OS Hibernation) & Queue Power Management**
  Reorderable job queue with skip checkboxes, **Prevent Sleep** during encoding (`SetThreadExecutionState` on Windows, `caffeinate` on macOS, `systemd-inhibit` on Linux), an on-demand **Pause & Hibernate** button during active encodes (plus automatic **Pause & Hibernate** if an encode trends oversized), and a 60-second cancellable post-queue **Sleep**, **Hibernate**, or **Shut Down** action (with an instant **Hibernate Now** option).
- **Native Cross-Platform Desktop App (Tauri v2) & System Tray**
  Built with **Tauri v2** (native WebView2 on Windows, WKWebView on macOS, WebKitGTK on Linux) with an automatic invisible local engine on a dynamic free port (`127.0.0.1:0`), allowing multiple encoding apps to run side by side without port collisions. Closing the window lets you choose **Stop Encoding & Exit**, **Minimize to System Tray** (continues in the background with tray pause/resume), or **Minimize to Taskbar**.
- **Frame-Accurate Dolby Vision RPU & HDR10+ Dynamic Metadata**
  Automatically detects HDR10, HDR10+, HLG, and Dolby Vision profiles via `ffprobe`. Extracts and slices Dolby Vision RPU (`dovi_tool`) and HDR10+ JSON (`hdr10plus_tool`) frame-accurately per segment and re-injects them seamlessly.
- **True 10-Bit SDR → HDR10 / HLG Conversion & HDR → SDR Tone Mapping**
  Context-aware HDR tab switches automatically for SDR sources (`Keep SDR` vs `Convert to HDR`), using a floating-point 33³ tetrahedral 3D LUT pipeline (`format=rgb48le` → `lut3d` → `yuv420p10le`) with selectable inverse tone-mapping curves (**ITU-R BT.2408-5**, **ACES Filmic**, **Reinhard**, **ST 2084 PQ**), CIE chromaticity skin-tone protection, live Rec.709-safe A/B preview, and official HDR10 bitstream/container tags. For HDR → SDR, supports `libplacebo` and `zscale` engines with `BT.2446a`, `Hable`, `Mobius`, `Reinhard`, and `Spline` curves.
- **Multi-Codec Video + Audio-Only Mode (`Video Codec: None`)**
  Supports **SVT-AV1-Tritium**, **H.265 (`libx265` 10-bit)**, **H.264 (`libx264`)**, **VP9 (`libvpx-vp9`)**, **SVT-AV1 (FFmpeg)**, **ProRes 422 HQ**, **Copy (Passthrough)**, and **None (Audio Only)** for direct audio transcoding/extraction with automatic container matching (`.opus`, `.m4a`, `.mp3`, `.flac`, `.wav`, `.ogg`, `.mka`).
- **Parallel Multi-Track Audio, Subtitles & Chapters**
  Transcode multiple audio tracks in parallel (default **Opus** preserving `7.1`, `5.1`, `2.0`, `1.0` layouts, plus AAC, MP3, FLAC, WAV PCM 16-bit, or Copy), manage internal/external subtitles (`.srt`, `.ass`, `.vtt`, `.sup`) with drag-and-drop, and preserve chapter markers.
- **2-Tier Live Progress & Searchable Log**
  Displays both **Active Task(s)** (parallel audio tracks or parallel video segments with live `fps`/speed) and **Overall Progress** (including live estimated final file size) in the bottom control bar, plus a full searchable command & error log.
- **Reusable Batch Presets (`.json`)**
  Export your full encoder setup (video, rate control/target size, audio rules, subtitle rules, HDR, filters, container) into a `.json` preset file, load presets via button or drag-and-drop anywhere on the window, save to a Quick-Load list, and pin an active preset to auto-apply across batch files.
- **1-Click Portable Tool Manager (`./tools/`) + Homebrew / System Auto-Detection**
  Verifies and installs/updates `FFmpeg`, `FFprobe`, `SVT-AV1-Tritium`, `MKVToolNix (mkvmerge)`, `dovi_tool`, and `hdr10plus_tool` into a local writable folder, or automatically detects binaries installed via Homebrew or your Linux package manager.
- **60-Language UI with RTL Support**
  Automatic browser/region language detection, smart search & sorting (Smart / Region / A–Z), and full RTL layout support.

---

## Download & Installation

Download the latest version for your operating system from the **[Releases](https://github.com/RimasRaV1/Muted-Noise-Media-Encoder/releases)** page:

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

## License & Third-Party Credits

**Muted Noise Media Encoder** is open-source software licensed under the **[MIT License](./LICENSE)**.

Muted Noise Media Encoder executes external command-line tools as separate OS processes (downloaded on demand by the user into `./tools/` or detected from system installations). Each external tool retains its own copyright and license:

- **FFmpeg & FFprobe** — by the **FFmpeg Developers** (created by Fabrice Bellard; maintained by Michael Niedermayer & community), portable builds by **BtbN** ([BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds)) — **GPL v3.0** (for GPL builds) / LGPL v2.1+
- **SVT-AV1-Tritium** — by **Uranite** ([Uranite/svt-av1-tritium](https://github.com/Uranite/svt-av1-tritium)), based on **SVT-AV1** by **Alliance for Open Media (AOMedia)** & **Intel Corporation** — **BSD-3-Clause Clear License**
- **MKVToolNix (`mkvmerge`)** — by **Moritz Bunkus** ([mkvtoolnix.download](https://mkvtoolnix.download)) — **GPL v2.0**
- **dovi_tool** — by **quietvoid** ([quietvoid/dovi_tool](https://github.com/quietvoid/dovi_tool)) — **MIT License**
- **hdr10plus_tool** — by **quietvoid** ([quietvoid/hdr10plus_tool](https://github.com/quietvoid/hdr10plus_tool)) — **MIT License**

See [`THIRD_PARTY_LICENSES.md`](./THIRD_PARTY_LICENSES.md) for the complete list of third-party tools, codecs, frameworks, authors, and license details.

---

## Lietuviškas aprašymas (Santrauka)

**Muted Noise Media Encoder** — tai atvirojo kodo (**MIT licencija**) **Windows, macOS ir Linux** darbalaukio (Tauri v2) medijos kodavimo programa.

### 2 pagrindiniai privalumai
1. **Segmentavimas pagal raktinius kadrus, tęsimas po elektros dingimo ar klaidos ir „Perdaryti tik video“ (išsaugant garsą)** — skaido vaizdą be tarpinių gigabaitų kopijų į `1–8` lygiagrečius segmentus ir išsaugo kiekvieną užbaigtą segmentą, garso takelį bei HDR metaduomenis kaip atkūrimo tašką (checkpoint). Jei gyva galutinio failo dydžio prognozė parodo, kad vaizdas bus didesnis už originalą, galite pristabdyti, pakeisti CRF arba pasirinkti tikslinį failo dydį (1-Pass / 2-Pass VBR) ir **perdaryti tik video** — jau užkoduoti garso takeliai ir Dolby Vision / HDR10+ duomenys išsaugomi ir panaudojami iš karto be pakartotinio kodavimo.
2. **Paprastas vizualus apkirpimas (Autocrop) ir pasukimas (Rotate)** — gyva kadrų peržiūra, 1 paspaudimo automatinis juodų juostų apkirpimas su **Atšaukti (Undo)**, tempimo rankenėlės tiesiai ant kadro bei pasukimas (`90° CW`, `90° CCW`, `180°`) ir apvertimas, kurie automatiškai pritaiko apkirpimo koordinates ir 16:9 / 9:16 raiškos nustatymus.

### Kiti privalumai
- **Tikslinis failo dydis (1-Pass / 2-Pass VBR) ir Pause & Hibernate** — bitreito skaičiuoklė pagal MB/GB ar % nuo originalo, automatinė apsauga nuo per didelio failo (įspėjimas, pauzė arba pauzė + tikra sistemos hibernacija).
- **Tikra darbalaukio programa Windows, macOS ir Linux sistemoms** — Windows Installer / Portable ZIP, macOS Apple Silicon & Intel `.dmg`, Linux `.deb` ir Portable `.tar.gz`, nuleidimas į dėklą (System Tray) ir saugus išjungimo dialogas.
- **Pilnas HDR, Dolby Vision, HDR10+ ir tikras 10-bit SDR → HDR10/HLG** — raktiniams segmentams tikslus Dolby Vision RPU ir HDR10+ išsaugojimas, HDR → SDR (libplacebo/zscale) bei 10 bitų 3D LUT SDR → HDR10 konvertavimas su odos tonų apsauga ir gyva A/B peržiūra.
- **Tik garso režimas (`Video Codec: None`) ir lygiagretus daugiatakelis garsas** — OPUS (7.1/5.1/2.0/1.0), M4A, MP3, FLAC, WAV, OGG, MKA, subtitrai ir skyriai.
- **Paketinių nustatymų šablonai (`.json`), 1 paspaudimo įrankių diegimas ir 60 kalbų sąsaja.**
