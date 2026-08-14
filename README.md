# 🧥 ThreadVault

Your smart digital wardrobe. Photograph your clothes, auto-tag them, track how
often you wear things, and build outfits — all on your phone. ThreadVault is an
installable **Progressive Web App (PWA)** that runs fully **on-device**: your
data lives in your browser, works offline, needs no account, and costs nothing.

## Features

- **📸 Snap & catalog** — take a photo (rear camera on mobile) or pick from your
  library. ThreadVault reads the dominant colors and auto-guesses the category
  from the name you type.
- **🗂️ Smart categorization** — on-device keyword heuristics sort items into
  tops, bottoms, dresses, outerwear, shoes, accessories, activewear, sleepwear,
  or other. No API keys, no network calls.
- **➕ Add & delete** — full CRUD from the closet: add items, edit name / brand /
  category / seasons / notes, and delete.
- **👕 Wear tracking** — tap "I wore this today" on any item or outfit to log a
  wear. Wear counts and "last worn" surface on cards and in stats.
- **✨ Outfits** — combine items into saved looks, or let the built-in suggester
  build one for you. Logging an outfit's wear bumps every item in it.
- **🪄 Ask your stylist** (on the Outfits page) — describe a vibe and CLIP matches
  it to your clothes, or tap/ask "what should I wear today?" and an on-device LLM
  reasons about the current weather (Open-Meteo, no key) to pick a fit.
- **🧳 Packing lists** — assemble outfits and extra items for a trip.
- **📊 Style stats** — category breakdown, color palette, season spread, total
  wears, most-worn items, and closet growth over time.

## Tech stack

- [Next.js 16](https://nextjs.org) (App Router, Turbopack) + React 19
- TypeScript + [Tailwind CSS v4](https://tailwindcss.com)
- [IndexedDB](https://developer.mozilla.org/docs/Web/API/IndexedDB_API) via
  [`idb`](https://github.com/jakearchibald/idb) for on-device storage
- [lucide-react](https://lucide.dev) icons
- PWA: web manifest, generated app icons, and a service worker for offline use

## Getting started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Installing on your iPhone

ThreadVault stores everything on the device, so run it on your computer and
reach it from your phone on the same Wi-Fi network:

1. Start the dev server bound to your network:
   ```bash
   npm run dev -- -H 0.0.0.0
   ```
2. Find your computer's local IP (e.g. `192.168.1.42`).
3. On your iPhone, open `http://<your-computer-ip>:3000` in **Safari**.
4. Tap **Share → Add to Home Screen**. ThreadVault installs as a full-screen app
   with an icon and camera access.

> **Note:** iOS Safari only allows the camera and "Add to Home Screen" over
> `localhost` or HTTPS. On a plain-HTTP LAN address the library picker works;
> for full camera access from the home-screen app, serve over HTTPS (e.g. via a
> tunneling tool) or deploy the app.

## Data & privacy

All clothes, outfits, and packing lists are stored in your browser's IndexedDB
on the device you use. Nothing is uploaded anywhere. Two things follow from that:

- Data is **per-device** and tied to that browser — it won't sync across devices.
- **Clearing the browser's site data will erase your wardrobe.**

The category, color, and wear logic lives in `lib/`, isolated from the UI, so a
cloud-sync backend could be added later without rewriting the interface.

## Project structure

```
app/
  page.tsx        # Home + install hint
  closet/         # Catalog: add / edit / delete / wear tracking
  outfits/        # Outfit builder, wear logging, and "Ask your stylist" (vibe + weather)
  packing/        # Packing lists
  stats/          # Style & wear analytics
  settings/       # AI stylist model picker
  manifest.ts     # PWA web manifest
  icon.tsx        # Generated app icon
  apple-icon.tsx  # Generated iOS touch icon
components/        # Nav, service-worker registrar, install hint
lib/
  db.ts             # IndexedDB schema + CRUD + wear helpers
  classify.ts       # On-device category guessing + color extraction
  vibe.ts           # In-browser CLIP (vibe → fit matching)
  stylist.ts        # In-browser LLM (WebLLM) outfit reasoning
  stylist.worker.ts # Web Worker host for the LLM
  settings.ts       # Stylist model choice (localStorage)
  weather.ts        # Open-Meteo + reverse geocoding
public/sw.js       # Service worker (offline support)
```

## Build

```bash
npm run build   # production build
npm run start   # serve the production build
npm run lint    # eslint
```
