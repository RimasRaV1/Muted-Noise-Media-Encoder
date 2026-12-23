# Changelog — Muted Noise Media Encoder

All notable changes to **Muted Noise Media Encoder** are documented in this file (English & Lithuanian).  
Visi svarbiausi **Muted Noise Media Encoder** pakeitimai dokumentuojami šiame faile (angliškai ir lietuviškai).

---

## [v2026-12.3] — 2026-12-22

### EN
- **User-Controlled Auto-Updater (Zero API Rate Limits):** Added 3 update modes (*Auto-download & install on next launch*, *Manual confirmation per step*, and *Disabled*), static CDN manifest (`latest.json`) with SHA-256 checksum verification, and a bilingual "What's New" dialog.
- **Pinned Verified Encoding Tools:** Tied `FFmpeg`, `FFprobe`, `SVT-AV1-Tritium`, `MKVToolNix`, `dovi_tool`, and `hdr10plus_tool` strictly to verified release builds per app version so unverified upstream changes never break encoding.
- **Full-Resolution HDR-Corrected Preview:** Upgraded video preview from 720p JPEG to native full-resolution lossless PNG with automatic HDR→SDR tone-mapping (Dolby Vision, HDR10+, HDR10, HLG), frame caching, and flicker-free background preloading.
- **Expandable Preview & Fullscreen Liquid Matte Studio:** Added a resizable preview stage and a fullscreen precision cropping studio with collapsible Apple Liquid Matte filter controls, auto-fade while dragging handles, and OS monitor fullscreen toggle.
- **Smart Priority File Paths (No Analyze Button):** Removed the redundant `Analyze` button, expanded the `Input` path to full width with automatic paste/Enter analysis, and added pixel-accurate priority truncation (`extension` → `filename` → `root` → `parent folder` → `middle folders`).
- **SVT-AV1-Tritium Target File Size Strategies:** Added selectable Global CRF Calibration and Full-File 2-Pass VBR modes alongside configurable pre-analysis speed for consistent whole-movie visual quality.

### LT
- **Naudotojo valdomi automatiniai atnaujinimai (be GitHub API limitų):** Pridėti 3 režimai (*Atsisiųsti automatiškai ir įdiegti kitą kartą paleidus*, *Patvirtinti kiekvieną žingsnį* ir *Išjungta*), statinis CDN manifestas (`latest.json`) su SHA-256 patikra ir dvikalbis langas „Kas pasikeitė“.
- **Prie programos versijos pririšti patikrinti įrankiai:** `FFmpeg`, `FFprobe`, `SVT-AV1-Tritium`, `MKVToolNix`, `dovi_tool` ir `hdr10plus_tool` versijos užfiksuotos prie ištestuotų leidimų, kad nepatikrinti trečiųjų šalių atnaujinimai nesugadintų kodavimo.
- **Pilnos raiškos peržiūra su HDR korekcija:** Vaizdo peržiūra atnaujinta iš 720p JPEG į originalią pilną raišką be nuostolių PNG formatu su automatine HDR→SDR spalvų korekcija (Dolby Vision, HDR10+, HDR10, HLG), kadrų kešavimu ir sklandžiu foniniu krovimu be mirgėjimo.
- **Išsiplečianti peržiūra ir pilno ekrano „Liquid Matte“ studija:** Pridėta prie lango prisitaikanti peržiūra ir tikslaus karpymo pilno ekrano režimas su suskleidžiamu pusiau permatomu filtrų skydeliu, automatiniu pranykimu tempiant rankenėles bei monitoriaus Fullscreen mygtuku.
- **Išmanus failo kelio trumpinimas (be Analyze mygtuko):** Pašalintas `Analyze` mygtukas, `Input` kelias išplėstas per visą plotį su automatine analize įklijavus arba paspaudus `Enter`, o siaurame lange visada pirmenybė teikiama plėtiniui, failo pavadinimui, šakniniam ir galiniam katalogui.
- **SVT-AV1-Tritium tikslinio failo dydžio strategijos:** Pridėtas pasirinkimas tarp globalios CRF kalibracijos ir pilno failo 2-Pass VBR su reguliuojama analize, užtikrinant tolygią kokybę per visą filmą.

---

## [v2026-12.1] — 2026-12-15

### EN
- Initial cross-platform Tauri v2 desktop release (Windows, macOS Apple Silicon & Intel, Linux `.deb` and Portable).
- Keyframe-aligned parallel SVT-AV1-Tritium segmentation with crash/power-loss checkpoint resume and Redo Video Only.
- Frame-accurate Dolby Vision RPU & HDR10+ metadata preservation, 10-bit SDR → HDR10/HLG 3D LUT conversion, Pause & Hibernate, Batch Presets (`.json`), and 60-language UI.

### LT
- Pirmasis Tauri v2 darbalaukio leidimas Windows, macOS (Apple Silicon ir Intel) ir Linux (`.deb` bei Portable) sistemoms.
- Lygiagretus kodavimas pagal raktinius kadrus su atstatymu po lūžio ar elektros dingimo ir „Perdaryti tik vaizdą“ funkcija.
- Dolby Vision RPU ir HDR10+ metaduomenų išsaugojimas, 10 bitų SDR → HDR10/HLG 3D LUT konvertavimas, „Pristabdyti ir užmigdyti“, paketų šablonai (`.json`) ir 60 kalbų sąsaja.
