# Hearth & Margin

A cozy 3D house exploration game built with React, Three.js, and Vite.

## Run locally

Use Node.js 22.x and Bun. Install dependencies with `bun install` and start the
development server with `bun run dev`, then open
`http://localhost:3000`.

## Deploy to Vercel

Import `fool0987/hearth` in Vercel. Vercel can detect the Vite framework from
the project files; deploy from the repository root with the default settings:

- **Framework preset:** Vite
- **Build command:** `bun run build`
- **Output directory:** `dist`
- **Environment variables:** none required

The project is a static client-side app, so it does not need a Vercel server
runtime or `vercel.json`. `bun.lock` is the checked-in dependency lockfile;
Vercel can detect it for installation. The `GEMINI_API_KEY` and `APP_URL`
entries in `.env.example` are not currently used by the application and should
not be configured as client-side secrets.
