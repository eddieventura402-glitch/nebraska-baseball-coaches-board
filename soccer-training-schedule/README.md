# Midfielder & Winger Training Guide

A standalone, static web page built from a weekly midfielder/winger training
schedule, so players, coaches, and parents can follow the same plan.

No build step — it's plain HTML/CSS/JS.

## View locally

Open `index.html` directly in a browser, or serve the folder:

```bash
cd soccer-training-schedule
python3 -m http.server 8000
```

Then visit `http://localhost:8000`.

## Deploy

This folder can be deployed as-is to any static host (Netlify, GitHub Pages,
Vercel, etc.) by pointing the publish directory at
`soccer-training-schedule/`. It's intentionally kept separate from the main
Vite app in this repo (`src/`), since it's a different product.
