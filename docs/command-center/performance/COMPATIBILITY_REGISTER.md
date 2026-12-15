# MLN COMPATIBILITY REGISTER

| Platform / Condition | Classification | Version / Profile | Result | Status & Limitations |
| --- | --- | --- | --- | --- |
| Google Chrome (Windows 11) | Real desktop browser | `159.0.8154.59` | `9` routes + `404`, `320/390/768/1440px`, 3D, video, search, shortlist | **VERIFIED** (`0` errors, `0` overflows) |
| Microsoft Edge (Windows 11) | Real desktop browser | `159.0.4402.55` | `9` routes + `404`, `320/390/768/1440px`, interactions | **VERIFIED** (`0` errors, `0` overflows) |
| Playwright Chromium | Browser engine | `160.0.8195.19` | `9` routes + `404`, `320/390/768/1440px`, interactions | **VERIFIED** (`0` errors, `0` overflows) |
| Playwright Firefox | Browser engine | `162.0` | `9` routes + `404`, `320/390/768/1440px`, interactions | **VERIFIED** (`0` errors, `0` overflows) |
| Playwright WebKit | Browser engine proxy | `27.2` | `9` routes + `404`, `320/390/768/1440px`, interactions | **PARTIALLY VERIFIED** (Engine passes; NOT physical Safari/iOS certification) |
| Degraded / Constrained Env | Desktop emulation + fault injection | DPR `2`/`3`, `6x` CPU + `500 kbps` / `300ms` RTT, aborted `.mp4`/`.webp`, `localStorage` `SecurityError`, blocked autoplay, `reduced-motion`, `no-JS` | Core content, navigation, Facebook inquiry, and in-page toggles stay operational | **VERIFIED** (`0` pageerrors, `0` hidden reveals without JS) |
| Public `.mp4` Codecs & Local HTTP `Range` | FFprobe + local `serve-static.mjs` | H.264 `yuv420p` + AAC LC `44.1 kHz`, `moov` before `mdat` (`faststart=true`), HTTP `206` / `Accept-Ranges: bytes` / `416` | All `3` public web `.mp4` files pass container, codec, and byte-range checks | **PARTIALLY VERIFIED** (Local only; live Cloudflare Pages/Workers edge `RSK-03` **DEFERRED**) |
| Android Chrome (Physical) | Physical device | Unavailable on workstation | Not tested on physical handset | **NOT VERIFIED** |
| macOS Safari & iOS Safari (Physical) | Physical device | Unavailable on Windows 11 host | Not tested on Apple hardware | **NOT VERIFIED** |
