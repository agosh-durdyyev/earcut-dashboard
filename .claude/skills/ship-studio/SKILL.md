---
name: ship-studio
description: Build, check and ship the Earcut Studio (earcut-dashboard, app.earcut.com). Use when changing the dashboard and before pushing. A push to main deploys to production through Vercel.
---

# Ship the Studio

**Vercel is connected to GitHub.** Every push to `main` goes live on app.earcut.com within seconds. A push to any other branch gets a preview URL.

## Before pushing
1. `npm run build`: type-check, Vite build and the Remotion bundle (`dist/remotion`). A failing build blocks the deploy.
2. `npm run lint` (oxlint).
3. Check the UI at phone width (375 px) and desktop width (1280 px), in both dark and light themes.
4. If the change needs new API endpoints, deploy earcut-be **first**.

## Shipping
- Work on a branch, check its Vercel preview, then merge through a pull request into `main`.
- After merging, open app.earcut.com and sign in with a one-click demo account (artist and brand) to check that nothing broke.

## Things that are easy to break
- **The VideoSpec copy** in `src/video/spec.ts` must match `earcut-be/src/video.ts` (see `video-spec`).
- **The theme script** in `index.html` reads `?theme=` from earcut.com links first, then `localStorage`, then the shared `earcut_theme` cookie on `.earcut.com`. Keep all three.
- **Uploads and link imports** must send the "released" and "rights" confirmations, or the API rejects them.
