# PARBUR | Coming soon

One static page with two crops of the approved Option D burger. The HTML includes the logo, headline, supporting copy and picture. JavaScript adds interaction. No build step, external requests, analytics or form are required.

## Local preview

Run `python3 -m http.server 8124 --bind 127.0.0.1` in this directory and open [the local preview](http://127.0.0.1:8124/). Stop the server with Ctrl+C.

## Interaction

- Move a pointer or drag a finger through the steam. Tap or click the paratha to create a short steam burst.
- Sound starts off. The sound button enables a Web Audio sizzle and adds a louder crackle to each burst.
- Use Tab to reach Sound and Tap to sizzle. Enter or Space activates each button.
- Reduced motion keeps the still, hides the effects and skips video. Tap to sizzle then appears only while sound is on. Leaving the tab pauses effects, audio and playback.

## Assets

- The browser selects `assets/hero.webp` for landscape and square screens or `assets/hero-mobile.webp` for portrait. Their contact edges and steam sources are mapped separately in `script.js`. Update those coordinates if the composition changes.
- To use video, replace `assets/hero.mp4` with a web-compatible MP4, preferably H.264. The supplied 2×2 single-frame placeholder avoids a missing-file request on static hosts and is never displayed. A real clip plays muted and loops with reduced canvas effects. The selected still doubles as the poster and fallback. Match the framing to the stills and check both orientations.
- The logo and favicon use original SVG linework. Local Montserrat and Figtree Latin variable fonts have OFL licences under `assets/fonts/`.
- The social preview is `assets/share.jpg` at 1200 × 630. The private references, design previews and brief are excluded by `.gitignore`.

## Release checks

Check 360 × 640, 390 × 844, 768 × 1024 and 1440 × 900. Verify no clipping or horizontal scrolling, readable text, the connected edge of the bun, sound, pointer, keyboard, reduced motion and a clean console. Check the first load stays below 1.5 MB without optional video.

Publish the repository root from `main` with GitHub Pages after approval. Use the actual Pages URL for `og:url` and the absolute path to `assets/share.jpg` for `og:image` in `index.html`. Leave local resource paths relative so a project subdirectory works.
