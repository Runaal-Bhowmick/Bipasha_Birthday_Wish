# Happy Birthday, Bipasha 🎂✨

A phone-first, interactive 15-scene birthday surprise written in **plain HTML, CSS, and vanilla JavaScript** — zero frameworks, zero build step.

From pulling the cord in a moonlit dark room to building a layered birthday cake, lighting candles with a dragged matchstick, releasing a wish lantern, wiping frost off a snowy window, and unwrapping the final video gift, every scene turns the page into a tactile celebration.

---

## 📸 Screenshots

| Light the Room | Spin the Record | 2026 Flip Calendar |
| :---: | :---: | :---: |
| <img src="assets/screenshots/scene-dark.png" alt="Scene 2 - Pull the cord in the dark room" width="230"> | <img src="assets/screenshots/scene-record.png" alt="Scene 3 - Vinyl record player on wooden table" width="230"> | <img src="assets/screenshots/scene-calendar.png" alt="Scene 4 - 2026 flip calendar stopping on December 28" width="230"> |
| *Pull the brass cord to turn on the string lights.* | *Needle drop starts the soundtrack & vinyl spin.* | *Flips through 2026 and circles December 28.* |

| Wish Lantern | Name in Lights & Cake | Steamy Fog Window | Birthday Gift |
| :---: | :---: | :---: | :---: |
| <img src="assets/screenshots/scene-lantern.png" alt="Scene 6 - Glowing sky lantern with wish input" width="185"> | <img src="assets/screenshots/scene-peak.png" alt="Scene 8 - Happy Birthday Bipasha marquee and sliced cake" width="185"> | <img src="assets/screenshots/scene-fog.png" alt="Scene 12 - Wipe frost off the night window" width="185"> | <img src="assets/screenshots/scene-gift.png" alt="Scene 14 - Gift box reveal" width="185"> |
| *Type a wish onto the paper lantern and release it into the sky.* | *Glowing marquee sign, sliced cake & birthday kitty mascot.* | *Wipe condensation off the glass to peek at the photo.* | *Tap the gift box to unwrap and play the fullscreen video.* |

---

## 🎬 Scene Flow (15 Scenes)

1. **`headphones`** — Headphones & 50% volume check with compulsory fullscreen prompt before starting.
2. **`dark`** — Moonlit room with a hanging brass cord to drag down or tap to switch on the string lights.
3. **`record`** — Three-quarter vinyl turntable that drops its tonearm and starts `hbd.mp3` with crackle audio.
4. **`calendar`** — Animated 2026 flip calendar accelerating through the year and settling on Monday, December 28.
5. **`projector`** — Vintage slide projector displaying configured photos without cropping.
6. **`lantern`** — Starry night sky where you write a wish onto a hovering paper lantern and watch it float upward.
7. **`cake`** — Interactive cake station: stack the layers one by one, rub the matchstick on the matchbox, light each candle, interact with the birthday kitty & pets, and press-and-hold to blow the candles out.
8. **`peak`** — Neon `"Happy birthday, BIPASHA"` marquee lighting up above the sliced birthday cake with confetti bursts.
9. **`card`** — Swipeable stack of cue cards with keyboard and touch gestures.
10. **`river`** — Night river of floating paper lanterns carrying wishes/blessings when tapped.
11. **`curtain`** — Quiet curtain-call reflection scene.
12. **`fog`** — Snowy night window covered in condensation that clears as you drag across the glass and slowly refogs when you pause.
13. **`sleigh`** — Animated reindeer sleigh crossing the sky and parachuting `"Bipasha's birthday: priority delivery"` into the center of the screen.
14. **`gift`** — Curtains unveil the gift box; tapping it pops open **Play** for the fullscreen birthday video (or fallback link).
15. **`ending`** — Closing keepsake screen after the gift concludes.

---

## ✨ Highlights

- **Phone-First Craft**: Built around `100dvh`, safe-area insets, large touch targets (`>= 48px`), mobile keyboard avoidance (`visualViewport` handling in `lantern`), and `prefers-reduced-motion` support.
- **Zero Dependencies in Production**: Vanilla ES5/ES6 modules namespaced cleanly under `window.BDAY` with custom Web Animations (`WAAPI`), `<canvas>` particle effects, procedural SVG props, and CSS custom property lighting cues.
- **One-File Configuration**: Names, photos, cake layer count/colors, cards, music timings, gift video/link, and every visible UI string live in `config.js`.
- **Countdown Lock & Rehearsal Modes**: Optional `birthdayDate` midnight countdown gate, bypassed automatically with `?preview`.

---

## 🛠️ Customization (`config.js`)

All personalization lives in [`config.js`](config.js):

- **Recipient & Gift**: `name`, `nickname`, `lights`, `portrait`, `giftVideo`, `giftLink`
- **Cake Setup**: `age` (number candles) or `candles`, `cakeLayers` (`3`–`6`), `cakeColors`
- **Photos & Fog Reveal**: `photos` (`assets/images/...`) and `fogPhoto`
- **Music Sync**: `music.src`, `music.volume`, `music.nameAt`, `music.beat`, `music.songLength`
- **Cue Cards & UI Copy**: `message`, `blankCards`, and `ui.*`

---

## 🚀 Running Locally

Because browsers restrict audio autoplay and local media loading on `file://`, serve the folder over a local static HTTP server:

```bash
# Option 1: Python
python -m http.server 8081

# Option 2: Included http-server script
npm run server-node
```

Then open `http://localhost:8081` in your browser.

### Helpful Query Parameters

| URL Parameter | Behavior |
| :--- | :--- |
| `?preview` | Skips any countdown lock and enables preview checks |
| `?scene=<id>` | Jumps directly to a scene (e.g., `?scene=cake&preview`, `?scene=fog&preview`) |
| `?fast` | Speeds up scene transitions and animation timers to 25% duration |

---

## 📁 Project Structure

```text
Bipasha_Birthday_Wish/
├── index.html               # App shell, fonts, preloader & scene roots
├── config.js                # Single configuration file for copy, media & timing
├── package.json             # Optional http-server helper
├── assets/
│   ├── audio/               # Soundtrack (hbd.mp3)
│   ├── Gift2/               # Fullscreen birthday video
│   ├── images/              # Portrait & gallery photos
│   └── screenshots/         # README preview captures
├── css/
│   ├── tokens.css           # Color palette, type scale, spacing & motion tokens
│   ├── base.css             # Room lighting layers, festoon lights, dock & paper UI
│   └── scenes/              # Per-scene stylesheets
└── js/
    ├── core/                # Bootloader, audio, FX canvas, room cues, director & UI helpers
    └── scenes/              # Individual scene controllers (dark, record, cake, fog, etc.)
```
