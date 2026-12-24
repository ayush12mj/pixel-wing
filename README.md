# Healthy Bird

A classic, retro pixel-art arcade game where you dodge towering stacks of junk food (burgers, donuts, pizza, fries, cake, and soda), built as an installable Progressive Web App (PWA) for Android and iPhone.

## Features
- **Classic unforgiving physics** tuned at the authentic `288×512` logical resolution
- **Crisp 16-bit pixel art** — animated 3-frame bird, stacked junk food towers, parallax clouds/city/hills, custom bitmap font, and twinkling stars
- **Smooth day → sunset → night → dawn sky cycle** as your score climbs
- **Retro 8-bit Web Audio SFX** (flap, point, hit, fall, medal) with mute toggle and subtle phone haptics
- **Arcade scoreboard** with Bronze (`10`), Silver (`20`), Gold (`30`), and Platinum (`40+`) medals, local high score persistence, and a flashing `NEW` badge
- **Offline ready** with a cache-first service worker and crisp pixel-art app icons

## Put It on Your Phone

Because installing a PWA requires **HTTPS**, the fastest ways are:

1. **Netlify Drop (30 seconds, no Git needed)**
   - Download/upload this `pixel-wing/` folder to `https://app.netlify.com/drop`
   - Open the generated HTTPS link on your phone

2. **GitHub Pages (free permanent URL)**
   - Push the contents of `pixel-wing/` to a GitHub repository
   - In repo **Settings → Pages**, deploy from the `main` branch root
   - Open `https://<your-username>.github.io/<repo-name>/` on your phone

### Install to Home Screen
- **iPhone (Safari):** Tap **Share → Add to Home Screen**
- **Android (Chrome):** Tap **⋮ Menu → Add to Home screen** (or **Install app**)

## Controls
- **Phone:** Tap anywhere to flap (top-right speaker icon toggles sound)
- **Desktop:** Click, `Space`, or `ArrowUp` to flap (`M` toggles sound)

## Run Locally
```bash
python3 -m http.server 8080
```
Then open `http://localhost:8080`.
