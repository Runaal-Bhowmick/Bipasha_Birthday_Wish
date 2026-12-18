/* =========================================================================
   config.js  ·  "Your Name in Lights"  ·  Birthday-Website V3
   -------------------------------------------------------------------------
   EVERYTHING you can change lives in this one file: her name, your photos,
   the song, your message and every word on the screen. You never need to
   touch any other file.

   How to edit safely (no coding needed):
   1. Change only the words between the quote marks "like this".
      Apostrophes are fine inside them:  "I'm here"  works.
   2. Keep the commas at the ends of lines exactly where they are.
   3. Your message (part 7) sits between two backticks  `  ...  `
      Type it line by line. Leave ONE empty line to start a new card.
      Never type a backtick inside it.
   4. Save, then open  index.html?preview  in your browser. It skips the
      countdown and lists "rehearsal notes" if anything needs fixing.
   5. Lines that start with // are notes for you. The page ignores them.
   ========================================================================= */
window.BDAY_CONFIG = {

  /* ---------- 1. Who it's for --------------------------------------------- */
  name: "Bipasha",       // her name, the way you'd write it in a sentence
  nickname: "Bipasha",   // what you call her. "" = use her name instead
  lights: "",            // what the sign spells at the big moment.
                         // "" = her name. Up to 20 letters; spaces allowed.
                         // Examples: "BIPASHA", "HBD BIPASHA". Two words can wrap to two lines.
  portrait: "assets/images/Bipasha Images/Projector Images/Bipasha (7).jpg",   // her picture for the "Starring" slide. "" = none

  /* ---------- 2. Who it's from -------------------------------------------- */
  from: "",              // your name. "" = your name is never shown anywhere
  replyLink: "",         // optional: a link she can tap at the very end to message you,
                         // e.g. "https://wa.me/6281234567890". "" = no button
  giftVideo: "assets/Gift2/Birthday_Gift_2.mp4", // local video played fullscreen when she taps "Play"
  giftLink: "https://youtu.be/zEenUSNHwaU",       // fallback link if giftVideo is ""

  /* ---------- 3. Dates and clocks ----------------------------------------- */
  birthdayDate: "2026-12-28", // optional, written "YYYY-MM-DD", e.g. "2026-12-01".
                         // Before midnight of that day the page stays locked and shows
                         // a countdown. "" = never locked.
                         // Testing? Open index.html?preview to skip the lock.
  lockScreen: {
    enabled: true,
    unlockAt: "2026-12-28T00:00:00",   // 28 Dec 2026, 12:00 AM (Unlock Gift stays locked before this)
    revealAt: "2026-12-28T00:02:00",   // 28 Dec 2026, 12:02 AM (curtains part & reveal full website)
    devBypass: true,                   // temporary developer preview button (set false to remove)
    devPassword: "HBB"                 // password required by the developer bypass button
  },
  locale: "en-US",       // how dates are written: "en-US", "en-GB", "id-ID", ...
  clock: "12h",          // "12h" shows 12:03 AM, "24h" shows 00:03

  /* ---------- 4. The cake -------------------------------------------------- */
  age: null,             // optional. A number like 24 puts number candles "2" and "4"
                         // on the cake. null = plain candles instead
  candles: 5,            // how many plain candles when age is null (1 to 9)
  cakeLayers: 4,         // number of cake layers to stack (3 to 6)
  cakeColors: [],        // optional list of layer colours, e.g. ["#E3A27A", "#F6DDB8"] ([] = default)

  /* ---------- 5. Photos (1 to 12, any shape) ------------------------------- */
  // Every photo is shown whole, never cropped. "caption" is optional: "" = none.
  // Only photo1.jpg and photo2.jpg are listed: photo3.jpg to photo5.jpg in the
  // folder are copies of them. To add a photo, put it in assets/images, copy the
  // example line below, remove the // in front of it and change the file name.
  // To remove a photo, delete its line.
  photos: [
    { src: "assets/images/Bipasha Images/Projector Images/Bipasha (1).jpg", caption: "" },
    { src: "assets/images/Bipasha Images/Projector Images/Bipasha (3).jpg", caption: "" },
    { src: "assets/images/Bipasha Images/Projector Images/Bipasha (13).jpg", caption: "" },
    { src: "assets/images/Bipasha Images/Projector Images/Bipasha (17).jpg", caption: "" },
  ],
  fogPhoto: "assets/images/Fog_Collage.jpg",   // picture hidden under the steamy fog window
  asciiPortrait: {                             // living ASCII portrait scene (after projector)
    src: "assets/images/Bipasha Images/ASCII Image/Bipasha (7).jpg",
    eyes: [
      { x: 0.432, y: 0.405, w: 0.038, h: 0.022 },
      { x: 0.495, y: 0.394, w: 0.038, h: 0.022 }
    ],
    face: { x: 0.464, y: 0.405, w: 0.12, h: 0.145 },
    wind: { x: 0.85, y: -0.1 },
    mask: { top: 0.25, bottom: 0.94, headRx: 0.16, torsoRx: 0.28, torsoY: 0.60, torsoCx: 0.48 },
    body: [
      [[0.16, 0.56], [0.76, 0.54], [0.80, 0.98], [0.12, 0.98]]
    ],
    hand: [],
    fingers: []
  },

  /* ---------- 6. Music ----------------------------------------------------- */
  music: {
    src: "assets/audio/hbd.mp3",   // "" = no music at all
    volume: 0.9,                   // 0 (silent) to 1 (full)
    // At the big moment the room sings "happy birthday dear ..." and her name
    // lights up exactly on the name. These three numbers fit hbd.mp3 only.
    // Using another song? Leave them alone: when your song is a different
    // length, the page notices and restarts your song from the top instead.
    nameAt: 50.36,                 // the second where hbd.mp3 sings the name
    beat: 0.673,                   // seconds per beat (89 beats a minute)
    songLength: 77.45              // how long hbd.mp3 is, in seconds
  },

  /* ---------- 7. Your message ---------------------------------------------- */
  // One line here = one line on a card. An EMPTY line starts the next card.
  // Up to 5 lines fit on a card; a longer card is split into smaller cards for you.
  // No empty lines at all? Then the lines are grouped into cards of about 3.
  // Every word is shown exactly as you type it.
  message: "",
  blankCards: 15,        // when message is "", show this many blank cue cards instead of skipping cards

  /* ---------- 8. Analytics (optional) -------------------------------------- */
  googleAnalyticsId: "G-8SQ2H9J48M",   // "" = no tracking script is loaded at all

  /* ---------- 9. Every word on the screen ---------------------------------- */
  // Reword or translate anything below. Words in {curly braces} are filled in
  // for you, so keep them as they are:
  //   {name} {nickname} {from} {lights} {age} {time} {date} {n} {total}
  // A line that uses {from} is simply not shown while "from" (part 2) is "".
  ui: {
    meta: {
      title: "Happy birthday, {name}"                     // the browser tab
    },
    chrome: {                                             // the thin bar at the top
      slate: "Scene {n} of {total}",
      soundHint: "(Sound on, if you can)",
      pauseMusic: "Pause music",
      playMusic: "Play music"
    },
    lock: {                                               // opening curtain lock screen before Dec 28 12:00 AM
      kicker: "OPENING NIGHT · DECEMBER 28, 2026",
      title: "For {name}, at midnight.",
      subtitle: "The curtains stay sealed until 28th December, 12:00 AM.",
      subtitleUnlocked: "It’s 12:00 AM! Tap Unlock Gift — or wait till 12:02 AM for the curtains to part.",
      subtitleRevealing: "It’s 12:02 AM — curtains up!",
      unlockBtn: "Unlock Gift",
      unlockReadyBtn: "Open the Curtains",
      daysLabel: "Days",
      hoursLabel: "Hours",
      minsLabel: "Mins",
      secsLabel: "Secs",
      targetNote: "Unlocks at 12:00 AM · Full reveal at 12:02 AM",
      revealCountdown: "Curtains open automatically in {countdown}",
      devBypass: "Dev Preview · Bypass Lock",
      devPlaceholder: "Developer password",
      devSubmit: "Go",
      devWrong: "Wrong password.",
      hurryMessages: [
        "Why such a hurry, {name}? Great surprises take a little midnight suspense!",
        "Whoa, hold on! It’s not 28th December 12:00 AM yet — no peeking behind the curtains!",
        "Easy there! Someone’s still lighting the candles behind these curtains.",
        "Nice try! This golden lock refuses to budge before midnight.",
        "Patience! Still {countdown} left until the gift can be unlocked.",
        "Attempting early entry? The magic bow just tied itself tighter until 12:00 AM!",
        "Even the delivery sleigh won’t land before December 28 hits 12:00 AM!",
        "Keep tapping if you want, {name} — this lock only listens to the clock!"
      ]
    },
    countdown: {                                          // only if birthdayDate is in the future
      slug: "INT. A DARK ROOM — NOT YET",
      lead: "Not yet, {nickname}.",
      line: "This room opens at midnight on your birthday.",
      oneDay: "{n} DAY",                                  // shown before the clock: 1 DAY 03:14:09
      manyDays: "{n} DAYS",                               // 2 DAYS 03:14:09
      hint: "(Leave this open. It starts by itself.)",
      timerLabel: "Time left until midnight"              // read aloud by screen readers
    },
    headphones: {                                         // pre-show: headphones & 50% volume check
      kicker: "Before we begin",
      title: "Put on your headphones or earphones",
      volumeLabel: "Volume",
      volumeLevel: "Keep volume around 50%",
      fullscreenReq: "Full screen mode is required for a good experience.",
      fullscreenWait: "(Tap “Enter full screen” above to continue.)",
      note: "(Music, soft crackles & little details sound best that way.)",
      fullscreen: "Enter full screen",
      fullscreenOn: "Full screen on ✓",
      ready: "I’m ready"
    },
    dark: {                                               // scene 1: the dark room
      slug: "INT. A DARK ROOM — {time}",
      leadOfficial: "It’s officially your birthday, {name}.",   // first hour of the day
      leadToday: "It’s your birthday, {name}.",                 // later on the birthday
      leadDefault: "Happy birthday, {name}.",                   // any other time
      line: "Every light in here is yours to turn on.",
      cordLabel: "Pull for the lights",
      cordAria: "Pull the cord to turn on the lights",
      cordHint: "(A tap works too.)",
      lightsUp: "(Lights up. It’s all for you.)",
      midnight: "(You came at midnight. Of course you did.)",
      playRecord: "Put the record on"
    },
    record: {                                             // scene 2: the record player
      playing: "(It’s your song today.)",
      blocked: "(No sound? Tap Play music, up top.)",
      missing: "(The record’s quiet tonight. The show goes on.)",
      toCalendar: "Check the calendar",
      projectorOn: "Turn on the projector"
    },
    calendar: {                                           // scene 3: 2026 flip calendar
      intro: "Let’s see how long this year has been…",
      mondayJoke: "On a Monday, but we’re not working today.",
      birthday: "Finally… it’s your birthday! 🎉",
      celebrate: "Let’s celebrate",
      captions: [
        "Jan: new year, same us",
        "Feb: short & sweet",
        "Mar: spring sneaking in",
        "Apr: chasing little laughs",
        "May: warmer evenings",
        "Jun: half the year gone",
        "Jul: mid-year memories",
        "Aug: late-night talks",
        "Sep: autumn getting close",
        "Oct: spooky season",
        "Nov: almost countdown time",
        "Dec: almost there…"
      ]
    },
    fog: {                                                // scene 10: snowy fog window
      prompt: "Drag your finger across the window to wipe away the fog.",
      hint: "(Keep wiping to see the picture — stop and it’ll fog back over.)",
      toGift: "A gift for you",
      toProjector: "Turn on the projector",
      windowAria: "Snowy, steamy window. Drag to wipe away the fog."
    },
    sleigh: {                                             // scene 11: sleigh delivery
      note: "(Special delivery incoming...)",
      label: "Bipasha's birthday: priority delivery",
      landed: "(Delivered!)",
      toGift: "A gift for you"
    },
    projector: {                                          // scene 3: the photos
      starring: "STARRING",
      portraitAlt: "{name}",
      next: "Next photo",
      back: "Back",
      skip: "Skip to the wish",
      counter: "Photo {n} / {total}",
      photoAlt: "Photo {n} of {total}",
      captionHint: "(add a caption in config.js)",        // only seen with ?preview
      toAscii: "See you in lights",
      toLantern: "Release a wish lantern",
      bringCake: "Bring out the cake"
    },
    ascii: {                                              // scene 6: animated ASCII portrait
      prompt: "Every pixel made of light — move across or tap to ripple.",
      replay: "Replay",
      paperMode: "Paper look",
      darkMode: "Dark glow",
      toLantern: "Release a wish lantern",
      canvasAria: "Animated ASCII portrait of {name}"
    },
    lantern: {                                            // scene 4: wish lantern
      prompt: "Write a wish for the night sky.",
      placeholder: "Type your wish here...",
      needWish: "(Write a wish in the box first!)",
      release: "Release the lantern",
      rising: "(Up it goes into the night sky...)",
      released: "(Your wish is in the stars, {name}.)",
      toLily: "Watch something bloom",
      bringCake: "Bring out the cake",
      inputAria: "Write your wish for the lantern"
    },
    lily: {                                               // scene 8: 3D neon purple lily bouquet
      replay: "Replay",
      bringCake: "Bring out the cake",
      canvasAria: "3D animated neon purple Oriental lily bouquet"
    },
    cake: {                                               // scene 4: build cake, strike match, light candles, wish
      buildLine: "Let’s build it first.",
      addLayer: "Add a layer",
      layerCounter: "Layer {n} of {total}",
      buildHint: "(Tap “Add a layer” to stack each piece.)",
      enter: "Hold the matchstick and rub it across the matchbox to light it.",
      strike: "Strike a match",
      strikeHint: "(Press and drag the match across the purple box.)",
      light: "Light the candles",
      lightGuide: "Slide the lit match to each candle, one at a time.",
      lightHint: "(Hold anywhere and move the flame onto each wick.)",
      counter: "{n} of {total} lit",
      candleAria: "Light candle {n} of {total}",
      wish: "Make a wish. Take your time.",
      hold: "Hold to blow out the candles",
      holdLonger: "Hold it a little longer.",
      useMic: "or blow into your mic",
      micNote: "(Nothing is recorded.)",
      listening: "Blow now. I’m listening.",
      micFailed: "Couldn’t hear you. Hold the label instead."
    },
    mascot: {                                             // little kitty on the cake table
      aria: "Birthday kitty on the table. Tap for a reaction.",
      say: "Happy birthday, Bipasha!",
      blush: "Happy birthday, Bipasha! ♥",
      dance: "Happy birthday, Bipasha!",
      cheer: "Happy birthday, Bipasha! ✨"
    },
    peak: {                                               // scene 5: your name in lights
      title: "Happy birthday,",
      wishMade: "(Wish made at {time}. Don’t tell anyone.)",
      openCard: "Open your card",
      encore: "Light your name again",
      sr: "Happy birthday, {name}. Your name is in lights.",
      srCustom: "Happy birthday, {name}. The sign says {lights}."
    },
    card: {                                               // scene 7: the cue cards
      next: "Next card",
      back: "Back",
      counter: "{n} / {total}",
      swipeHint: "(Swipe card left or right)",
      cardLabel: "Card {n} of {total}",
      toRiver: "Float your blessings",
      lightsOff: "Turn off the lights",
      readAll: "Read it all at once"
    },
    river: {                                              // scene 8: lantern river
      note: "(Tap any paper boat to read its blessing for the year.)",
      lightsOff: "Turn off the lights",
      blessings: [
        "Peace in every morning",
        "Laughter that stays",
        "Brave new adventures",
        "Gentle days ahead",
        "Dreams that bloom",
        "Always feeling loved",
        "Bright skies all year"
      ]
    },
    gift: {                                               // gift scene: unwrap & play
      closedNote: "(Tap on the gift to open it.)",
      open: "Open your gift",
      openAria: "Tap to open your gift",
      openedNote: "(This one’s for you, {name}.)",
      play: "Play",
      toEnding: "One last thing",
      playMissing: "(Add giftVideo or giftLink in config.js)",
      closeVideo: "Close"
    },
    ending: {                                             // final scene: after the gift
      kicker: "THE END · UNTIL NEXT YEAR",
      title: "Happy birthday, {name}.",
      line1: "Every song, lantern, photo and wish in here was made just to see you smile.",
      line2: "May this year bring you gentle mornings, loud laughs and everything your heart hopes for.",
      signoff: "Always cheering for you — {from}",
      signoffNoName: "Wishing you the brightest year ahead.",
      stamp: "Celebrated on {date} · {time}"
    },
    letter: {                                             // the whole message on one page
      heading: "For {nickname}",
      stamp: "({date} · {time})",
      signoff: "— {from}",
      save: "Save it as a picture",
      saved: "(Saved. Look in your downloads.)",
      savedIos: "(Press and hold the picture to keep it.)",
      close: "Close",
      fileName: "a-letter-for-{name}"
    },
    curtain: {                                            // scene 9: one light stays on
      direction: "(The show’s over. One light stays on for you.)",
      title: "Happy birthday, {name}.",
      playbill: "Opening night · {date} · {time}",
      credit: "Lights, music and words by {from}.",
      toFog: "Look out the window",
      toGift: "A gift for you",
      replay: "Start from the top",
      relight: "or light the candles again",
      reply: "Write back to {from}",
      replyNoName: "Write back"
    },
    rehearsal: {                                          // notes for YOU, only with ?preview
      heading: "REHEARSAL NOTES",
      start: "(Tap anywhere to start the show.)",
      roll: "(Rehearsal: {scene}. Tap anywhere to roll.)",
      photoFailed: "{file} didn’t load, so it’s skipped.",
      tooManyPhotos: "Only the first 12 photos are shown.",
      portraitFailed: "{file} didn’t load. The Starring slide shows the name only.",
      musicFailed: "{file} didn’t load. The show runs without music.",
      songSync: "Your song isn’t {seconds} seconds long, so the big moment restarts it from the top.",
      signTrimmed: "The sign fits 20 characters, so it shows “{lights}”.",
      signEmoji: "The sign can’t light up emoji (a heart works), so it shows “{lights}”.",
      signSmall: "On phones the sign comes out small. A shorter word, or two words, reads bigger.",
      cakeLayersInvalid: "cakeLayers must be 3 to 6, so it’s clamped to {value}.",
      dateInvalid: "birthdayDate “{value}” isn’t a date like 2026-12-01, so there’s no countdown.",
      cardSplit: "A card had more than 5 lines, so it was split to fit.",
      replyRefused: "replyLink should start with https://, so the Write back button is hidden.",
      giftRefused: "giftLink should start with https://, so it was skipped.",
      missingText: "Some words are missing in config.js: {key}.",
      unknownWord: "{key} has {word}, which the page doesn’t know, so it’s left out. Check the spelling."
    }
  }
};
