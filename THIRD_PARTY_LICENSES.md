# Third-Party Tools, Authors & Licenses

**Muted Noise Media Encoder** itself is licensed under the **MIT License** (see [`LICENSE`](./LICENSE)).

Muted Noise Media Encoder orchestrates external command-line encoding tools as **separate standalone processes** (downloaded on demand by the user into `./tools/` or detected from system package managers / Homebrew). Each external tool and open-source dependency remains the intellectual property of its respective authors and is governed by its own license.

---

## 1. External Command-Line Encoding Tools

| Tool | Role in App | Author(s) / Maintainers | Upstream / Build Source | License |
| :--- | :--- | :--- | :--- | :--- |
| **FFmpeg & FFprobe** | Decoding, filtering, tone mapping, 3D LUTs, audio transcoding, stream analysis, muxing | **FFmpeg Developers** (created by Fabrice Bellard; maintained by Michael Niedermayer and the FFmpeg community). Automated Windows/Linux portable builds packaged by **BtbN**. | [ffmpeg.org](https://ffmpeg.org) · [github.com/BtbN/FFmpeg-Builds](https://github.com/BtbN/FFmpeg-Builds) | **GPL v3.0** (for GPL builds bundling `libx264`/`libx265`; FFmpeg core is LGPL v2.1+ / GPL v2+) |
| **SVT-AV1-Tritium** | Primary psychovisual AV1 video encoder (`SvtAv1EncApp`) | **Uranite** (Tritium fork) · built upon **SVT-AV1** by the **Alliance for Open Media (AOMedia)** and **Intel Corporation** | [github.com/Uranite/svt-av1-tritium](https://github.com/Uranite/svt-av1-tritium) · [gitlab.com/AOMediaCodec/SVT-AV1](https://gitlab.com/AOMediaCodec/SVT-AV1) | **BSD-3-Clause Clear License** (+ AOMedia Patent License 1.0) |
| **MKVToolNix (`mkvmerge`)** | Matroska container muxing for multi-track Opus, subtitles (SRT/ASS/PGS), and chapters | **Moritz Bunkus** and MKVToolNix contributors | [mkvtoolnix.download](https://mkvtoolnix.download) · [gitlab.com/mbunkus/mkvtoolnix](https://gitlab.com/mbunkus/mkvtoolnix) | **GPL v2.0** |
| **dovi_tool** | Dolby Vision RPU extraction, frame-exact segment slicing, crop adjustment & injection | **quietvoid** | [github.com/quietvoid/dovi_tool](https://github.com/quietvoid/dovi_tool) | **MIT License** |
| **hdr10plus_tool** | HDR10+ dynamic metadata JSON extraction & slicing | **quietvoid** | [github.com/quietvoid/hdr10plus_tool](https://github.com/quietvoid/hdr10plus_tool) | **MIT License** |

### Notable Codec & Filter Libraries Used Inside FFmpeg Builds
- **Opus (`libopus`)** — Xiph.Org Foundation / IETF — **BSD-3-Clause**
- **x265 (`libx265`)** — MulticoreWare, Inc. — **GPL v2.0+**
- **x264 (`libx264`)** — VideoLAN / Loren Merritt, Fiona Glaser & contributors — **GPL v2.0+**
- **libvpx (VP9)** — WebM Project / Google — **BSD-3-Clause**
- **libplacebo** — Niklas Haas / VideoLAN — **LGPL v2.1+**
- **LAME (`libmp3lame`)** — The LAME Project — **LGPL v2.0+**
- **zimg (`zscale`)** — sekrit-twc — **WTFPL**

> **Distribution Notice for GPL Tools:** Because Muted Noise Media Encoder downloads `FFmpeg` (GPL builds) and `MKVToolNix` directly from their official upstream releases into the user's local `./tools/` directory on request — and never links against them — the MIT-licensed application source remains separate. If you redistribute a bundled archive that includes pre-packaged GPL binaries (such as `ffmpeg` or `mkvmerge`), you must comply with the corresponding GPL v2/v3 source-offer and notice obligations for those binaries.

---

## 2. Application Frameworks & Libraries

| Package | Role | Author / Organization | License |
| :--- | :--- | :--- | :--- |
| **Tauri v2** | Native cross-platform desktop shell, system tray & file drag-and-drop | Tauri Programme within The Commons Conservancy | **Apache-2.0 / MIT** |
| **React & React DOM** | User interface framework | Meta Platforms, Inc. and contributors | **MIT** |
| **Vite** | Frontend build tool & dev server | Evan You & Vite contributors | **MIT** |
| **Tailwind CSS** | Utility-first styling framework | Tailwind Labs, Inc. | **MIT** |
| **Express** | Local engine HTTP & SSE API bridge | TJ Holowaychuk, Douglas Wilson & Express contributors | **MIT** |
| **Lucide React** | UI icon set | Lucide Contributors | **ISC** |
| **TypeScript** | Static typing & compiler | Microsoft Corporation | **Apache-2.0** |
| **esbuild** | Standalone local engine bundler | Evan Wallace | **MIT** |
| **Serde / serde_json** | Rust serialization in Tauri shell | Erick Tryzelaar & David Tolnay | **Apache-2.0 / MIT** |
