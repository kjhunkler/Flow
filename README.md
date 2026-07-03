# Luna 🌙 — Cycle & Moon

A peaceful, lunar-themed ovulation tracker built for Bree. Log LH test levels,
watch the cycle unfold as a soft night-sky chart, and keep an eye on the real
moon while you're at it.

## Features

- **LH logging** — date, time, level (mIU/mL) and an optional note, with a
  moonstone slider for quick entry.
- **History chart** — LH levels over time with a surge-threshold reference
  line, peak labeling, crosshair + tooltip, and range filters
  (this cycle / 30 / 90 days / all). New and full moons are marked right on
  the chart, and an accessible table view mirrors the data.
- **Gentle guidance** — a status card reads the recent entries and says
  whether LH is quiet, rising, or surging.
- **Live lunar phases** — the current moon phase is computed astronomically
  and rendered as an SVG moon; every history entry wears the moon it was
  logged under.
- **Fully offline PWA** — a service worker pre-caches the whole app shell;
  installable to the home screen; works with no network at all.
- **Private by design** — everything lives in `localStorage` on the device.
  Export/import a JSON backup from Settings.

## Running it

It's a fully static site — no build step, no dependencies. Serve the folder
over HTTPS (or localhost) so the service worker can register:

```sh
python3 -m http.server 8000
# → http://localhost:8000
```

Deploy by pointing any static host (GitHub Pages, Netlify, …) at the repo
root. On a phone, open it once and use "Add to Home Screen" — after that it
opens and works entirely offline.

## Files

| File | Role |
|---|---|
| `index.html` / `styles.css` | App shell and the soft night-sky theme |
| `app.js` | Views, logging, history, settings |
| `chart.js` | Hand-rolled responsive SVG chart |
| `lunar.js` | Moon-phase math + SVG moon renderer |
| `store.js` | `localStorage` persistence, backup export/import |
| `sw.js` / `manifest.webmanifest` | Offline caching and installability |

> Luna is a personal tracking companion, not a medical device.
