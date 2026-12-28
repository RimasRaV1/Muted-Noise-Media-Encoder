# Changelog — Muted Noise Media Encoder

All notable changes to **Muted Noise Media Encoder** are documented in this file (English & Lithuanian).  
Visi svarbiausi **Muted Noise Media Encoder** pakeitimai dokumentuojami šiame faile (angliškai ir lietuviškai).

---

## [v2026-12.5] — 2026-12-28

### EN
- **Self-Healing Segmented Video Stitching & Integrity Audit:** Added automatic bitstream integrity checks after every encoded video segment, on job resume, and before final stitching. If any segment is damaged, the encoder isolates and re-encodes only the affected segment while preserving all valid segments and already-encoded audio, with an automatic MKVToolNix lossless stitching fallback when needed.
- **Auto-Updater Release Check Fix:** Fixed an issue where checking for application updates from GitHub Releases returned an HTTP 404 error due to an incompatible request header, and expanded trusted CDN redirect handling for reliable update delivery.
- **Enhanced 4K Low-RAM Encoding Protection:** Refined memory budgeting and progressive fallback tiers for 4K 10-bit SVT-AV1-Tritium encoding, Global CRF calibration, and direct 2-pass encodes to prevent memory allocation failures on 16 GB systems.

### LT
- **Savaime atsistatantis segmentų sujungimas ir vientisumo patikra:** Pridėta automatinė vaizdo srauto vientisumo patikra po kiekvieno sukoduoto segmento, atnaujinant užduotį ir prieš galutinį sujungimą. Aptikus pažeistą segmentą, automatiškai perkoduojamas tik jis, išsaugant visus kitus sveikus segmentus bei jau sukoduotą garsą, o prireikus automatiškai pereinama prie MKVToolNix sujungimo be nuostolių.
- **Pataisytas programos atnaujinimų tikrinimas:** Ištaisyta klaida, dėl kurios tikrinant naujausią programos versiją iš GitHub leidimų buvo gaunamas HTTP 404 atsakymas, bei praplėstas patikimų atsisiuntimo peradresavimų palaikymas.
- **Sustiprinta 4K mažos atminties (RAM) apsauga:** Patikslintas atminties paskirstymas ir pakopinis saugus režimas 4K 10 bitų SVT-AV1-Tritium kodavimui, Global CRF kalibravimui ir tiesioginiam dviejų praėjimų kodavimui, kad 16 GB RAM sistemose nekiltų atminties trūkumo klaidų.

---

## [v2026-12.4] — 2026-12-23

### EN
- **User-Controlled Auto-Updater (Zero API Rate Limits):** Added 3 update modes (*Auto-download & install on next launch*, *Manual confirmation per step*, and *Disabled*), static CDN manifest (`latest.json`) with mandatory SHA-256 integrity verification, active-encoding restart guard, and a bilingual "What's New" dialog.
- **Pinned Verified Encoding Tools:** Locked `FFmpeg`, `FFprobe`, `SVT-AV1-Tritium`, `MKVToolNix`, `dovi_tool`, and `hdr10plus_tool` strictly to verified release builds per app version so unverified upstream changes never break encoding.
- **Smart Priority File Paths (No Analyze Button):** Removed the redundant `Analyze` button, expanded `Input` and `Output` paths to full window width with automatic paste/Enter/blur analysis, and added pixel-accurate priority truncation (`extension` → `filename` → `root` → `parent folder` → `middle folders`).
- **4K SVT-AV1-Tritium RAM Guard & Progressive OOM Recovery:** Fixed `SvtMalloc` memory allocation crashes on 16 GB systems during 4K 10-bit segmented encoding, Global CRF calibration probes, and direct/2-pass encodes by capping default lookahead & `--lp` upfront and adding a 4-tier progressive low-RAM fallback ladder (`--lp 3/33` → `2/24` → `1/16` → `1/8`).
- **Automated Bilingual GitHub Releases:** Release workflow now automatically extracts English and Lithuanian notes from `CHANGELOG.md` (with `git log` fallback) and publishes `latest.json` and `SHA256SUMS.txt` alongside all 6 desktop packages.

### LT
- **Naudotojo valdomi automatiniai atnaujinimai (be GitHub API limitų):** Pridėti 3 atnaujinimo režimai (*Atsisiųsti automatiškai ir įdiegti kitą kartą paleidus*, *Patvirtinti kiekvieną žingsnį* ir *Išjungta*), statinis CDN manifestas (`latest.json`) su privaloma SHA-256 vientisumo patikra, aktyvaus kodavimo apsauga ir dvikalbis langas „Kas pasikeitė“.
- **Prie programos versijos pririšti patikrinti įrankiai:** `FFmpeg`, `FFprobe`, `SVT-AV1-Tritium`, `MKVToolNix`, `dovi_tool` ir `hdr10plus_tool` versijos užfiksuotos prie ištestuotų leidimų, kad nepatikrinti trečiųjų šalių atnaujinimai nesugadintų kodavimo.
- **Išmanus failo kelio trumpinimas (be Analyze mygtuko):** Pašalintas `Analyze` mygtukas, `Input` ir `Output` keliai išplėsti per visą lango plotį su automatine analize įklijavus ar paspaudus `Enter`, o siaurame lange kelias trumpinamas prioriteto tvarka (plėtinys → failo pavadinimas → diskas / tinklo šaknis → galinis katalogas → kiti katalogai).
- **4K SVT-AV1-Tritium RAM apsauga ir 4 pakopų atsigavimas po atminties trūkumo:** Ištaisytos `SvtMalloc` atminties klaidos 16 GB sistemose 4K 10 bitų segmentuoto kodavimo, Global CRF kalibravimo zondų ir tiesioginio/2-Pass kodavimo metu – iš anksto ribojamas `--lookahead` bei `--lp`, o trūkstant atminties automatiškai pereinama per 4 saugias pakopas (`--lp 3/33` → `2/24` → `1/16` → `1/8`).
- **Automatiniai dvikalbiai GitHub leidimai:** GitHub Actions dabar automatiškai sugeneruoja `latest.json`, `SHA256SUMS.txt` ir dvikalbį pakeitimų aprašymą iš `CHANGELOG.md` (su atsarginiu `git log` sąrašu).

---

## [v2026-12.3] — 2026-12-22

### EN
- **Full-Resolution HDR-Corrected Preview:** Upgraded video preview from 720p JPEG to native full-resolution lossless PNG with automatic HDR→SDR tone-mapping (Dolby Vision, HDR10+, HDR10, HLG), frame caching, and flicker-free background preloading.
- **Expandable Preview & Fullscreen Liquid Matte Studio:** Added a resizable preview stage and a fullscreen precision cropping studio with collapsible Apple Liquid Matte filter controls, auto-fade while dragging handles, and OS monitor fullscreen toggle.
- **SVT-AV1-Tritium Target File Size Strategies:** Added selectable Global CRF Calibration and Full-File 2-Pass VBR modes alongside configurable pre-analysis speed for consistent whole-movie visual quality.

### LT
- **Pilnos raiškos peržiūra su HDR korekcija:** Vaizdo peržiūra atnaujinta iš 720p JPEG į originalią pilną raišką be nuostolių PNG formatu su automatine HDR→SDR spalvų korekcija (Dolby Vision, HDR10+, HDR10, HLG), kadrų kešavimu ir sklandžiu foniniu krovimu be mirgėjimo.
- **Išsiplečianti peržiūra ir pilno ekrano „Liquid Matte“ studija:** Pridėta prie lango prisitaikanti peržiūra ir tikslaus karpymo pilno ekrano režimas su suskleidžiamu pusiau permatomu filtrų skydeliu, automatiniu pranykimu tempiant rankenėles bei monitoriaus Fullscreen mygtuku.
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
