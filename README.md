# MARCUS Three.js Asset Builder

A lightweight web UI that lets you **upload**, **audit**, **normalize**, and **export** Three.js projects.  
The tool runs client‑side checks that mirror the heavy‑builder script you see in the repository:

- **Node syntax validation** (via `node --check`‑like parsing)  
- **TypeScript type‑checking** (`npx tsc --noEmit`)  
- **CanvasTexture / DataTexture audit** – non‑fatal warnings are logged instead of blocking builds.  
- **Procedural grain texture injection** when a material lacks a texture.

## Features

| Feature | Description |
|---------|-------------|
| **Upload** | Drag‑and‑drop or use **Ctrl + U** to select `.js` / `.mjs` files. |
| **Run Audit** | **Ctrl + R** runs all checks, shows warnings in the log panel. |
| **Download** | **Ctrl + S** packages the normalized `index.html`, `style.css`, and processed `app.js` into a zip. |
| **Live 3D Preview** | A subtle Three.js scene runs in the background, demonstrating that the app never blocks the canvas. |
| **Dark‑mode UI** | Minimalist glass‑morphic design with custom Google Fonts. |

## Development

1. Clone the repo.  
2. `npm install` – only needed for the build pipeline; the UI runs purely in the browser.  
3. `npm run dev` – serves the static files (Vercel, Netlify, or any static host).  

The UI expects an `app.js` that creates a Three.js scene. If the script uses `MeshStandardMaterial` or `MeshPhongMaterial` without a texture, the builder injects a grain texture helper (`__marcusCreateGrainTexture`) automatically.

## Deployment

The project is ready for Vercel. The `vercel.json` enables clean URLs.

```json
{
  "cleanUrls": true
}
```

Push to `origin/main` and Vercel will serve the app instantly.

## License

MIT © MARCUS Team