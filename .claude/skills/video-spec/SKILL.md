---
name: video-spec
description: The dashboard side of a VideoSpec change — keeping src/video/spec.ts in sync with earcut-be and drawing new layers in EarcutVideo.tsx. Use for any change under src/video/.
---

# Changing the VideoSpec (dashboard side)

The backend builds the VideoSpec (`earcut-be/src/video.ts`), and this repo draws it with Remotion. The same composition runs in the browser preview and, from `https://app.earcut.com/remotion/`, in the backend's MP4 renderer.

1. Copy the changed types from `earcut-be/src/video.ts` into `src/video/spec.ts` exactly.
2. Draw new or changed layers in `src/video/EarcutVideo.tsx`. Keep text inside the 1080×1920 safe area.
3. Run `npm run build`. It runs `bundle:video`, which writes `dist/remotion`.
4. **Ship this repo before the backend.** Renders load the composition from the live site, so the dashboard has to understand a new spec before the backend starts sending it.

See the full skill in earcut-be: `.claude/skills/video-spec/SKILL.md`.
