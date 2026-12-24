(() => {
  'use strict';

  // Logical classic arcade resolution (9:16 portrait)
  const W = 288;
  const H = 512;
  const GROUND_Y = 400;
  const GROUND_H = H - GROUND_Y;

  // Classic unforgiving Flappy Bird physics (scaled from 60fps reference to px/s)
  const GRAVITY = 900;       // 0.25 px/frame^2 * 3600
  const FLAP_VY = -276;      // -4.6 px/frame * 60
  const MAX_FALL_VY = 480;   // 8 px/frame * 60
  const PIPE_SPEED = 120;    // 2 px/frame * 60
  const PIPE_WIDTH = 52;
  const PIPE_GAP = 98;       // Authentic tight classic gap
  const PIPE_SPACING = 158;  // Horizontal distance between pipe left edges
  const PIPE_MIN_TOP = 54;
  const PIPE_MAX_TOP = GROUND_Y - PIPE_GAP - 58;
  const BIRD_X = 80;
  const BIRD_HIT_RX = 11;
  const BIRD_HIT_RY = 8.5;

  const MEDALS = [
    { name: 'PLATINUM', min: 40, base: '#d9edf5', light: '#ffffff', shade: '#8ab4c7', rim: '#5f8699', ribbon: '#3b82c4' },
    { name: 'GOLD',     min: 30, base: '#f7c934', light: '#fff2a6', shade: '#d48d1e', rim: '#9a5b14', ribbon: '#d9483b' },
    { name: 'SILVER',   min: 20, base: '#c9d2dc', light: '#f4f7fa', shade: '#8e9aa8', rim: '#5d6875', ribbon: '#3b82c4' },
    { name: 'BRONZE',   min: 10, base: '#d4894d', light: '#f2bd88', shade: '#9e5728', rim: '#6b3716', ribbon: '#4f8f4d' }
  ];

  const STORAGE_BEST_KEY = 'pixel_wing_best_v1';
  const STORAGE_MUTE_KEY = 'pixel_wing_muted_v1';

  const canvas = document.getElementById('game-canvas');
  const ctx = canvas.getContext('2d', { alpha: false });
  const muteBtn = document.getElementById('mute-btn');
  const metaTheme = document.querySelector('meta[name="theme-color"]');
  ctx.imageSmoothingEnabled = false;

  // Safe localStorage helpers
  function loadStorage(key, fallback) {
    try {
      const val = localStorage.getItem(key);
      return val === null ? fallback : val;
    } catch {
      return fallback;
    }
  }

  function saveStorage(key, val) {
    try {
      localStorage.setItem(key, String(val));
    } catch {
      // Ignore quota / privacy mode errors
    }
  }

  let bestScore = Math.max(0, parseInt(loadStorage(STORAGE_BEST_KEY, '0'), 10) || 0);
  let muted = loadStorage(STORAGE_MUTE_KEY, '0') === '1';

  function syncMuteUI() {
    if (muteBtn) {
      muteBtn.setAttribute('aria-pressed', muted ? 'true' : 'false');
      muteBtn.setAttribute('aria-label', muted ? 'Unmute sound' : 'Mute sound');
    }
  }
  syncMuteUI();

  // ---- Color helpers for smooth day -> sunset -> night -> dawn transitions ----
  function hexToRgb(hex) {
    const n = parseInt(hex.slice(1), 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpRgb(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t))
    ];
  }

  function rgbCss(c, alpha = 1) {
    return alpha >= 1
      ? `rgb(${c[0]},${c[1]},${c[2]})`
      : `rgba(${c[0]},${c[1]},${c[2]},${alpha})`;
  }

  function easeOutCubic(t) {
    return 1 - Math.pow(1 - t, 3);
  }

  function makePalette(p) {
    const out = {};
    for (const key of Object.keys(p)) {
      out[key] = typeof p[key] === 'string' ? hexToRgb(p[key]) : p[key];
    }
    return out;
  }

  const SKY_PALETTES = [
    // 0: Crisp Arcade Day (score 0-9)
    makePalette({
      skyTop: '#4ec0ca',
      skyMid: '#71d3dc',
      skyBot: '#b6f0f0',
      cloudTop: '#f5fcfc',
      cloudShade: '#c6eaed',
      cityFar: '#79c2cb',
      cityNear: '#5da6b2',
      windowGlow: '#95dde2',
      bushBack: '#78ce64',
      bushFront: '#5eb64b',
      groundTop: '#8cd644',
      groundMid: '#68b434',
      groundDark: '#4d8c2a',
      dirtA: '#ded08a',
      dirtB: '#cbb66e',
      pipeLight: '#9be858',
      pipeMid: '#72bf2e',
      pipeDark: '#4c8e22',
      pipeRim: '#2e1d11',
      starAlpha: 0,
      moonAlpha: 0,
      sunAlpha: 0.9,
      sunColor: '#fff5b8',
      sunY: 74,
      windowAlpha: 0
    }),
    // 1: Golden Sunset (score 10-19)
    makePalette({
      skyTop: '#4d5284',
      skyMid: '#cf6f5e',
      skyBot: '#ffcf7d',
      cloudTop: '#ffe3bd',
      cloudShade: '#e3967a',
      cityFar: '#7a4f66',
      cityNear: '#533852',
      windowGlow: '#ffd877',
      bushBack: '#4b7a4a',
      bushFront: '#385e3a',
      groundTop: '#7ea838',
      groundMid: '#598229',
      groundDark: '#3f5f20',
      dirtA: '#cfa66f',
      dirtB: '#b58a56',
      pipeLight: '#8ec950',
      pipeMid: '#639e2b',
      pipeDark: '#3d6f1f',
      pipeRim: '#281811',
      starAlpha: 0.25,
      moonAlpha: 0,
      sunAlpha: 1,
      sunColor: '#ffae52',
      sunY: 220,
      windowAlpha: 0.72
    }),
    // 2: Deep Night (score 20-29)
    makePalette({
      skyTop: '#101a36',
      skyMid: '#1d2f58',
      skyBot: '#314c7e',
      cloudTop: '#3e547d',
      cloudShade: '#263657',
      cityFar: '#1f2e4d',
      cityNear: '#152038',
      windowGlow: '#ffe082',
      bushBack: '#21483f',
      bushFront: '#173630',
      groundTop: '#3f7a44',
      groundMid: '#2a5a32',
      groundDark: '#1b3d22',
      dirtA: '#7a6f52',
      dirtB: '#635941',
      pipeLight: '#5fa87c',
      pipeMid: '#3d7d57',
      pipeDark: '#265339',
      pipeRim: '#111618',
      starAlpha: 1,
      moonAlpha: 1,
      sunAlpha: 0,
      sunColor: '#fff5b8',
      sunY: 270,
      windowAlpha: 0.96
    }),
    // 3: Rosy Dawn (score 30-39)
    makePalette({
      skyTop: '#3a5d96',
      skyMid: '#b57da3',
      skyBot: '#ffc98b',
      cloudTop: '#fff0e6',
      cloudShade: '#e3b2be',
      cityFar: '#6b648f',
      cityNear: '#4d4a73',
      windowGlow: '#ffe5a3',
      bushBack: '#5a9e60',
      bushFront: '#44804a',
      groundTop: '#84c94b',
      groundMid: '#60a635',
      groundDark: '#437d26',
      dirtA: '#d9be83',
      dirtB: '#c2a46a',
      pipeLight: '#94de5e',
      pipeMid: '#6ab534',
      pipeDark: '#448224',
      pipeRim: '#281912',
      starAlpha: 0.15,
      moonAlpha: 0.25,
      sunAlpha: 0.85,
      sunColor: '#ffe09c',
      sunY: 205,
      windowAlpha: 0.35
    })
  ];

  function clonePalette(p) {
    const out = {};
    for (const k of Object.keys(p)) {
      out[k] = Array.isArray(p[k]) ? p[k].slice() : p[k];
    }
    return out;
  }

  let currentPal = clonePalette(SKY_PALETTES[0]);
  let targetPhase = 0;

  function updatePalette(dt) {
    const desired = Math.floor(score / 10) % SKY_PALETTES.length;
    targetPhase = desired;
    const dst = SKY_PALETTES[targetPhase];
    const rate = 1 - Math.exp(-dt * 1.45);
    for (const k of Object.keys(currentPal)) {
      if (Array.isArray(currentPal[k])) {
        currentPal[k] = lerpRgb(currentPal[k], dst[k], rate);
      } else {
        currentPal[k] = lerp(currentPal[k], dst[k], rate);
      }
    }
    if (metaTheme) {
      const hex = '#' + currentPal.skyTop.map((v) => v.toString(16).padStart(2, '0')).join('');
      if (metaTheme.content !== hex) metaTheme.content = hex;
    }
  }

  // ---- Retro 8-bit Web Audio Synthesizer ----
  const audio = {
    ctx: null,
    unlock() {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        try {
          this.ctx = new AudioCtx();
        } catch {
          return null;
        }
      }
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return this.ctx;
    },
    tone(type, f0, f1, dur, gainVal, delay = 0) {
      if (muted) return;
      const ac = this.unlock();
      if (!ac) return;
      const now = ac.currentTime + delay;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f0, now);
      if (f1 !== f0) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), now + dur);
      }
      g.gain.setValueAtTime(0.0001, now);
      g.gain.linearRampToValueAtTime(gainVal, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    },
    noise(dur, gainVal, delay = 0) {
      if (muted) return;
      const ac = this.unlock();
      if (!ac) return;
      const len = Math.max(1, Math.floor(ac.sampleRate * dur));
      const buf = ac.createBuffer(1, len, ac.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      }
      const src = ac.createBufferSource();
      src.buffer = buf;
      const filter = ac.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      const g = ac.createGain();
      const now = ac.currentTime + delay;
      g.gain.setValueAtTime(gainVal, now);
      g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(ac.destination);
      src.start(now);
    },
    flap() {
      this.tone('triangle', 260, 560, 0.075, 0.14);
      this.tone('square', 190, 390, 0.045, 0.04);
    },
    point() {
      this.tone('square', 988, 988, 0.065, 0.07, 0);
      this.tone('square', 1319, 1319, 0.14, 0.07, 0.055);
    },
    hit() {
      this.noise(0.11, 0.18, 0);
      this.tone('sawtooth', 190, 55, 0.14, 0.12, 0);
    },
    die() {
      this.tone('triangle', 420, 95, 0.28, 0.11, 0);
    },
    thud() {
      this.noise(0.09, 0.14, 0);
      this.tone('triangle', 110, 42, 0.11, 0.13, 0);
    },
    medal() {
      this.tone('square', 523, 523, 0.07, 0.06, 0);
      this.tone('square', 659, 659, 0.07, 0.06, 0.075);
      this.tone('square', 784, 784, 0.16, 0.06, 0.15);
    },
    click() {
      this.tone('square', 660, 520, 0.04, 0.05, 0);
    }
  };

  function haptic(pattern) {
    try {
      if (navigator && typeof navigator.vibrate === 'function') {
        navigator.vibrate(pattern);
      }
    } catch {
      // Unsupported on some browsers/iOS
    }
  }

  // ---- Pixel Bitmap Font (5x7 uppercase + digits + punctuation) ----
  const FONT = {
    'A': ['01110','10001','10001','11111','10001','10001','10001'],
    'B': ['11110','10001','10001','11110','10001','10001','11110'],
    'C': ['01111','10000','10000','10000','10000','10000','01111'],
    'D': ['11110','10001','10001','10001','10001','10001','11110'],
    'E': ['11111','10000','10000','11110','10000','10000','11111'],
    'F': ['11111','10000','10000','11110','10000','10000','10000'],
    'G': ['01111','10000','10000','10111','10001','10001','01110'],
    'H': ['10001','10001','10001','11111','10001','10001','10001'],
    'I': ['11111','00100','00100','00100','00100','00100','11111'],
    'J': ['00111','00010','00010','00010','10010','10010','01100'],
    'K': ['10001','10010','10100','11000','10100','10010','10001'],
    'L': ['10000','10000','10000','10000','10000','10000','11111'],
    'M': ['10001','11011','10101','10101','10001','10001','10001'],
    'N': ['10001','11001','10101','10011','10001','10001','10001'],
    'O': ['01110','10001','10001','10001','10001','10001','01110'],
    'P': ['11110','10001','10001','11110','10000','10000','10000'],
    'Q': ['01110','10001','10001','10001','10101','10010','01101'],
    'R': ['11110','10001','10001','11110','10100','10010','10001'],
    'S': ['01111','10000','10000','01110','00001','00001','11110'],
    'T': ['11111','00100','00100','00100','00100','00100','00100'],
    'U': ['10001','10001','10001','10001','10001','10001','01110'],
    'V': ['10001','10001','10001','10001','10001','01010','00100'],
    'W': ['10001','10001','10001','10101','10101','11011','10001'],
    'X': ['10001','10001','01010','00100','01010','10001','10001'],
    'Y': ['10001','10001','01010','00100','00100','00100','00100'],
    'Z': ['11111','00001','00010','00100','01000','10000','11111'],
    '0': ['01110','10011','10101','10101','11001','10001','01110'],
    '1': ['00100','01100','00100','00100','00100','00100','01110'],
    '2': ['01110','10001','00001','00110','01000','10000','11111'],
    '3': ['11110','00001','00001','01110','00001','00001','11110'],
    '4': ['00010','00110','01010','10010','11111','00010','00010'],
    '5': ['11111','10000','11110','00001','00001','10001','01110'],
    '6': ['01110','10000','11110','10001','10001','10001','01110'],
    '7': ['11111','00001','00010','00100','01000','01000','01000'],
    '8': ['01110','10001','10001','01110','10001','10001','01110'],
    '9': ['01110','10001','10001','01111','00001','00010','01100'],
    '!': ['00100','00100','00100','00100','00100','00000','00100'],
    ':': ['00000','00100','00100','00000','00100','00100','00000'],
    '-': ['00000','00000','00000','11111','00000','00000','00000'],
    '.': ['00000','00000','00000','00000','00000','00000','00100'],
    ' ': ['00000','00000','00000','00000','00000','00000','00000']
  };

  function measureTextWidth(text, scale, gap = 1) {
    const s = String(text).toUpperCase();
    if (!s.length) return 0;
    return (s.length * 5 + (s.length - 1) * gap) * scale;
  }

  function drawPixelText(text, x, y, scale, color, opts = {}) {
    const s = String(text).toUpperCase();
    const gap = opts.gap ?? 1;
    const align = opts.align || 'center';
    const outline = opts.outline || null;
    const outlineW = opts.outlineW ?? Math.max(1, Math.floor(scale * 0.6));
    const shadow = opts.shadow || null;
    const shadowOff = opts.shadowOff ?? scale;

    const totalW = measureTextWidth(s, scale, gap);
    let startX = x;
    if (align === 'center') startX = Math.round(x - totalW / 2);
    else if (align === 'right') startX = Math.round(x - totalW);
    else startX = Math.round(x);
    const startY = Math.round(y);

    function stamp(colorStyle, ox, oy) {
      ctx.fillStyle = colorStyle;
      let cx = startX + ox;
      for (let i = 0; i < s.length; i++) {
        const glyph = FONT[s[i]] || FONT[' '];
        for (let r = 0; r < 7; r++) {
          const row = glyph[r];
          for (let c = 0; c < 5; c++) {
            if (row[c] === '1') {
              ctx.fillRect(cx + c * scale, startY + oy + r * scale, scale, scale);
            }
          }
        }
        cx += (5 + gap) * scale;
      }
    }

    if (shadow) stamp(shadow, shadowOff, shadowOff);
    if (outline) {
      stamp(outline, -outlineW, 0);
      stamp(outline, outlineW, 0);
      stamp(outline, 0, -outlineW);
      stamp(outline, 0, outlineW);
      stamp(outline, -outlineW, -outlineW);
      stamp(outline, outlineW, -outlineW);
      stamp(outline, -outlineW, outlineW);
      stamp(outline, outlineW, outlineW);
    }
    stamp(color, 0, 0);
  }

  // ---- Original 17x12 Retro Pixel Bird Sprites (3 wing frames + dizzy) ----
  const BIRD_PAL = {
    '.': null,
    'O': '#301e12',
    'H': '#fff08a',
    'B': '#f7c934',
    'Y': '#e09124',
    'L': '#fff7cf',
    'S': '#ebd48f',
    'W': '#ffffff',
    'E': '#1c1816',
    'R': '#f26538',
    'D': '#c74024'
  };

  const BIRD_FRAMES = [
    // Frame 0: wing UP
    [
      '......OOOOOO.....',
      '....OOHHHBOWWO...',
      '..OOOHBBBOWWWWO..',
      '.OLWWLOBBOWWWEWO.',
      '.OWWWLOBBOWWWEWO.',
      '..OSSLOBBBBOOWWOO',
      '...OOBBBBBORRRRRO',
      '...OOBBBBBOOOOOOO',
      '...OOBBYYODDDDDO.',
      '....OOBYYYOOOOO..',
      '.....OBBBBO......',
      '......OOOO.......'
    ],
    // Frame 1: wing MID
    [
      '......OOOOOO.....',
      '....OOHHHBOWWO...',
      '...OHHBBBOWWWWO..',
      '.OOOOBBBBOWWWEWO.',
      'OLWWLOBBBOWWWEWO.',
      'OWWWLOBBBBOOWWOO.',
      'OLLLLOBBBORRRRRRO',
      '.OOOBBBBBOOOOOOO.',
      '..OOBBBYYODDDDDO.',
      '...OOBYYYYOOOOO..',
      '....OOBBBBO......',
      '.....OOOOO.......'
    ],
    // Frame 2: wing DOWN
    [
      '......OOOOOO.....',
      '....OOHHHBOWWO...',
      '...OHHBBBOWWWWO..',
      '..OBBBBBBOWWWEWO.',
      '..OBBBBBBOWWWEWO.',
      '.OOOBBBBBBOOWWOO.',
      'OLWWLOBBBORRRRRRO',
      'OWWWLOBBBOOOOOOO.',
      'OSSSSOBYYODDDDDO.',
      '.OOOBYYYYYOOOOO..',
      '....OOBBBBO......',
      '.....OOOOO.......'
    ],
    // Frame 3: dizzy / X-eye on crash
    [
      '......OOOOOO.....',
      '....OOHHHBOWWO...',
      '...OHHBBBOWEWEO..',
      '.OOOOBBBBOWWOWWO.',
      'OLWWLOBBBOWEWEO..',
      'OWWWLOBBBBOOWWOO.',
      'OLLLLOBBBORRRRRRO',
      '.OOOBBBBBOOOOOOO.',
      '..OOBBBYYODDDDDO.',
      '...OOBYYYYOOOOO..',
      '....OOBBBBO......',
      '.....OOOOO.......'
    ]
  ];

  function bakeSprite(grid, scale = 2) {
    const h = grid.length;
    const w = grid[0].length;
    const c = document.createElement('canvas');
    c.width = w * scale;
    c.height = h * scale;
    const g = c.getContext('2d');
    g.imageSmoothingEnabled = false;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const col = BIRD_PAL[grid[y][x]];
        if (col) {
          g.fillStyle = col;
          g.fillRect(x * scale, y * scale, scale, scale);
        }
      }
    }
    return c;
  }

  const birdCanvases = BIRD_FRAMES.map((grid) => bakeSprite(grid, 2));

  // ---- Deterministic background scenery ----
  const stars = [];
  for (let i = 0; i < 36; i++) {
    stars.push({
      x: (i * 73 + 19) % W,
      y: (i * 41 + 11) % 210,
      size: i % 5 === 0 ? 2 : 1,
      phase: i * 1.3
    });
  }

  const clouds = [
    { x: 18,  y: 256, w: 48, h: 16 },
    { x: 96,  y: 238, w: 60, h: 18 },
    { x: 182, y: 262, w: 44, h: 15 },
    { x: 252, y: 244, w: 54, h: 17 }
  ];

  const cityFar = [
    { w: 18, h: 52 }, { w: 14, h: 38 }, { w: 22, h: 66 }, { w: 16, h: 46 },
    { w: 20, h: 74 }, { w: 14, h: 42 }, { w: 18, h: 58 }, { w: 22, h: 48 },
    { w: 16, h: 68 }, { w: 20, h: 40 }, { w: 16, h: 56 }
  ];
  const cityFarPeriod = cityFar.reduce((sum, b) => sum + b.w + 2, 0);

  const cityNear = [
    { w: 24, h: 42, wins: 3 }, { w: 20, h: 56, wins: 2 }, { w: 26, h: 36, wins: 3 },
    { w: 22, h: 64, wins: 2 }, { w: 28, h: 48, wins: 4 }, { w: 20, h: 38, wins: 2 },
    { w: 24, h: 58, wins: 3 }, { w: 22, h: 44, wins: 2 }
  ];
  const cityNearPeriod = cityNear.reduce((sum, b) => sum + b.w + 4, 0);

  // ---- Game State ----
  let state = 'title'; // 'title' | 'ready' | 'playing' | 'dying' | 'gameover'
  let time = 0;
  let score = 0;
  let displayScore = 0;
  let isNewBest = false;
  let earnedMedal = null;
  let medalSoundPlayed = false;

  let bird = {
    x: BIRD_X,
    y: 228,
    vy: 0,
    angle: 0,
    wingTimer: 0,
    wingIdx: 1,
    dead: false
  };

  let pipes = [];
  let particles = [];
  let scrollGround = 0;
  let scrollClouds = 0;
  let scrollFar = 0;
  let scrollNear = 0;

  let flashAlpha = 0;
  let shakeTimer = 0;
  let shakeAmp = 0;
  let hitStopTimer = 0;
  let swooshed = false;
  let groundThudPlayed = false;
  let deathElapsed = 0;
  let gameOverElapsed = 0;
  let scorePopTimer = 0;
  let restartLock = 0;

  // Interactive canvas button rects (logical coordinates)
  const PLAY_BTN_RECT = { x: W / 2 - 52, y: 298, w: 104, h: 36 };
  const RETRY_BTN_RECT = { x: W / 2 - 52, y: 318, w: 104, h: 36 };
  const MUTE_ICON_RECT = { x: W - 34, y: 12, w: 22, h: 20 };

  function resetBird(yPos) {
    bird.x = BIRD_X;
    bird.y = yPos;
    bird.vy = 0;
    bird.angle = 0;
    bird.wingTimer = 0;
    bird.wingIdx = 1;
    bird.dead = false;
  }

  function spawnParticles(x, y, count, colorList, speed, life, size = 2) {
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.4 + Math.random() * 0.75);
      particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd - 16,
        vy: Math.sin(ang) * spd - 20,
        life,
        maxLife: life,
        size: Math.random() > 0.5 ? size : size + 1,
        color: colorList[Math.floor(Math.random() * colorList.length)]
      });
    }
  }

  function spawnFlapFeathers() {
    for (let i = 0; i < 4; i++) {
      particles.push({
        x: bird.x - 10 + Math.random() * 6,
        y: bird.y + 4 + Math.random() * 6,
        vx: -40 - Math.random() * 45,
        vy: 18 + Math.random() * 38,
        life: 0.34 + Math.random() * 0.14,
        maxLife: 0.48,
        size: 2,
        color: i % 2 === 0 ? '#fff6c4' : '#f7c934'
      });
    }
  }

  function spawnPipeAt(x) {
    const topH = Math.round(PIPE_MIN_TOP + Math.random() * (PIPE_MAX_TOP - PIPE_MIN_TOP));
    pipes.push({
      x,
      topH,
      scored: false,
      seed: Math.floor(Math.random() * 100000)
    });
  }

  function goToReady() {
    state = 'ready';
    score = 0;
    displayScore = 0;
    isNewBest = false;
    earnedMedal = null;
    medalSoundPlayed = false;
    pipes = [];
    particles = [];
    flashAlpha = 0;
    shakeTimer = 0;
    hitStopTimer = 0;
    swooshed = false;
    groundThudPlayed = false;
    deathElapsed = 0;
    gameOverElapsed = 0;
    scorePopTimer = 0;
    currentPal = clonePalette(SKY_PALETTES[0]);
    resetBird(208);
  }

  function startPlayingWithFlap() {
    state = 'playing';
    pipes = [];
    spawnPipeAt(W + 96);
    doFlap();
  }

  function doFlap() {
    bird.vy = FLAP_VY;
    bird.wingIdx = 0;
    bird.wingTimer = 0;
    audio.flap();
    haptic(10);
    spawnFlapFeathers();
  }

  function getMedalForScore(s) {
    for (const m of MEDALS) {
      if (s >= m.min) return m;
    }
    return null;
  }

  function triggerCrash(hitGroundDirectly) {
    if (state === 'dying' || state === 'gameover') return;
    state = 'dying';
    bird.dead = true;
    deathElapsed = 0;
    flashAlpha = 0.85;
    shakeTimer = 0.24;
    shakeAmp = 5;
    hitStopTimer = hitGroundDirectly ? 0 : 0.095;
    swooshed = hitGroundDirectly;
    groundThudPlayed = hitGroundDirectly;
    if (hitGroundDirectly) {
      bird.y = GROUND_Y - BIRD_HIT_RY;
      bird.vy = 0;
      bird.angle = Math.PI / 2;
      audio.thud();
    } else {
      bird.vy = Math.min(bird.vy, -40);
      audio.hit();
    }
    haptic([28, 30, 50]);
    spawnParticles(
      bird.x + 6,
      bird.y,
      10,
      ['#fff6c4', '#f7c934', '#f26538', '#ffffff'],
      115,
      0.42,
      2
    );

    isNewBest = score > bestScore;
    if (isNewBest) {
      bestScore = score;
      saveStorage(STORAGE_BEST_KEY, bestScore);
    }
    earnedMedal = getMedalForScore(score);
  }

  function handlePrimaryAction() {
    audio.unlock();
    if (state === 'title') {
      audio.click();
      goToReady();
    } else if (state === 'ready') {
      startPlayingWithFlap();
    } else if (state === 'playing') {
      doFlap();
    } else if (state === 'gameover' && restartLock <= 0) {
      audio.click();
      goToReady();
    }
  }

  function toggleMute() {
    muted = !muted;
    saveStorage(STORAGE_MUTE_KEY, muted ? '1' : '0');
    syncMuteUI();
    if (!muted) {
      audio.unlock();
      audio.click();
    }
  }

  // ---- Input handlers ----
  function getCanvasCoords(ev) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((ev.clientX - rect.left) / rect.width) * W,
      y: ((ev.clientY - rect.top) / rect.height) * H
    };
  }

  function inRect(pt, r) {
    return pt.x >= r.x && pt.x <= r.x + r.w && pt.y >= r.y && pt.y <= r.y + r.h;
  }

  canvas.addEventListener('pointerdown', (ev) => {
    if (ev.button !== undefined && ev.button !== 0 && ev.pointerType === 'mouse') return;
    ev.preventDefault();
    const pt = getCanvasCoords(ev);
    if (pt.x >= MUTE_ICON_RECT.x - 10 && pt.y <= MUTE_ICON_RECT.y + MUTE_ICON_RECT.h + 10) {
      toggleMute();
      return;
    }
    if (state === 'title' && inRect(pt, PLAY_BTN_RECT)) {
      handlePrimaryAction();
      return;
    }
    if (state === 'gameover' && inRect(pt, RETRY_BTN_RECT) && restartLock <= 0) {
      handlePrimaryAction();
      return;
    }
    handlePrimaryAction();
  }, { passive: false });

  if (muteBtn) {
    muteBtn.addEventListener('pointerdown', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
      toggleMute();
    }, { passive: false });
    muteBtn.addEventListener('click', (ev) => {
      ev.preventDefault();
      ev.stopPropagation();
    });
  }

  window.addEventListener('keydown', (ev) => {
    if (ev.code === 'Space' || ev.code === 'ArrowUp' || ev.code === 'KeyW') {
      ev.preventDefault();
      if (!ev.repeat) handlePrimaryAction();
    } else if (ev.code === 'Enter') {
      if (state === 'title' || state === 'gameover' || state === 'ready') {
        ev.preventDefault();
        handlePrimaryAction();
      }
    } else if (ev.code === 'KeyM') {
      ev.preventDefault();
      toggleMute();
    }
  });

  // Prevent accidental pinch/double-tap scroll on iOS Safari
  document.addEventListener('gesturestart', (ev) => ev.preventDefault());

  // ---- Collision Check (AABB against pipes with fair inset hitbox) ----
  function checkCollisions() {
    const left = bird.x - BIRD_HIT_RX;
    const right = bird.x + BIRD_HIT_RX;
    const top = bird.y - BIRD_HIT_RY;
    const bottom = bird.y + BIRD_HIT_RY;

    if (bottom >= GROUND_Y) {
      triggerCrash(true);
      return;
    }

    for (const p of pipes) {
      const pLeft = p.x + 1;
      const pRight = p.x + PIPE_WIDTH - 1;
      if (right > pLeft && left < pRight) {
        if (top < p.topH || bottom > p.topH + PIPE_GAP) {
          triggerCrash(false);
          return;
        }
      }
    }
  }

  // ---- Update loop ----
  function update(dt) {
    time += dt;
    updatePalette(dt);

    if (flashAlpha > 0) flashAlpha = Math.max(0, flashAlpha - dt * 3.8);
    if (shakeTimer > 0) shakeTimer = Math.max(0, shakeTimer - dt);
    if (scorePopTimer > 0) scorePopTimer = Math.max(0, scorePopTimer - dt);

    // Update particles always
    for (let i = particles.length - 1; i >= 0; i--) {
      const pt = particles[i];
      pt.x += pt.vx * dt;
      pt.y += pt.vy * dt;
      pt.vy += 260 * dt;
      pt.life -= dt;
      if (pt.life <= 0) particles.splice(i, 1);
    }

    const worldScrolling = state === 'title' || state === 'ready' || state === 'playing';
    if (worldScrolling) {
      scrollGround = (scrollGround + PIPE_SPEED * dt) % 24;
      scrollClouds = (scrollClouds + 14 * dt) % W;
      scrollFar = (scrollFar + 22 * dt) % cityFarPeriod;
      scrollNear = (scrollNear + 38 * dt) % cityNearPeriod;
    }

    if (state === 'title') {
      bird.x = W / 2;
      bird.y = 228 + Math.sin(time * 4.2) * 7;
      bird.angle = Math.sin(time * 4.2) * 0.08;
      bird.wingTimer += dt;
      if (bird.wingTimer > 0.11) {
        bird.wingTimer = 0;
        bird.wingIdx = (bird.wingIdx + 1) % 3;
      }
    } else if (state === 'ready') {
      bird.x = BIRD_X;
      bird.y = 208 + Math.sin(time * 4.8) * 6;
      bird.angle = 0;
      bird.wingTimer += dt;
      if (bird.wingTimer > 0.1) {
        bird.wingTimer = 0;
        bird.wingIdx = (bird.wingIdx + 1) % 3;
      }
    } else if (state === 'playing') {
      bird.vy = Math.min(MAX_FALL_VY, bird.vy + GRAVITY * dt);
      bird.y += bird.vy * dt;

      // Ceiling clamp (prevents flying over pipes)
      if (bird.y < 12) {
        bird.y = 12;
        if (bird.vy < 0) bird.vy = 0;
      }

      // Authentic snappy pitch rotation
      if (bird.vy < 110) {
        const targetUp = -0.44;
        bird.angle += (targetUp - bird.angle) * Math.min(1, dt * 18);
      } else {
        const fallRatio = Math.min(1, (bird.vy - 110) / 280);
        const targetDown = -0.44 + fallRatio * (Math.PI / 2 + 0.44);
        bird.angle += (targetDown - bird.angle) * Math.min(1, dt * 12);
      }

      // Faster wingbeat while rising
      const wingPeriod = bird.vy < 40 ? 0.065 : 0.12;
      bird.wingTimer += dt;
      if (bird.wingTimer > wingPeriod) {
        bird.wingTimer = 0;
        bird.wingIdx = (bird.wingIdx + 1) % 3;
      }

      // Move pipes & check scoring
      for (let i = pipes.length - 1; i >= 0; i--) {
        const p = pipes[i];
        p.x -= PIPE_SPEED * dt;
        if (!p.scored && p.x + PIPE_WIDTH / 2 < bird.x) {
          p.scored = true;
          score += 1;
          scorePopTimer = 0.16;
          audio.point();
        }
        if (p.x + PIPE_WIDTH < -8) {
          pipes.splice(i, 1);
        }
      }

      // Spawn next pipe at exact spacing off-screen right
      if (pipes.length === 0 || pipes[pipes.length - 1].x <= W + 16 - PIPE_SPACING) {
        const lastX = pipes.length ? pipes[pipes.length - 1].x : W + 96 - PIPE_SPACING;
        spawnPipeAt(lastX + PIPE_SPACING);
      }

      checkCollisions();
    } else if (state === 'dying') {
      if (hitStopTimer > 0) {
        hitStopTimer -= dt;
        return;
      }
      if (!swooshed) {
        swooshed = true;
        audio.die();
      }
      bird.vy = Math.min(MAX_FALL_VY + 60, bird.vy + GRAVITY * 1.15 * dt);
      bird.y += bird.vy * dt;
      bird.angle = Math.min(Math.PI / 2, bird.angle + dt * 6.5);

      if (bird.y >= GROUND_Y - BIRD_HIT_RY) {
        bird.y = GROUND_Y - BIRD_HIT_RY;
        bird.vy = 0;
        bird.angle = Math.PI / 2;
        if (!groundThudPlayed) {
          groundThudPlayed = true;
          shakeTimer = 0.14;
          shakeAmp = 3;
          audio.thud();
        }
        deathElapsed += dt;
        if (deathElapsed >= 0.34) {
          state = 'gameover';
          gameOverElapsed = 0;
          restartLock = 0.48;
          displayScore = 0;
        }
      }
    } else if (state === 'gameover') {
      gameOverElapsed += dt;
      if (restartLock > 0) restartLock = Math.max(0, restartLock - dt);
      if (gameOverElapsed > 0.28) {
        const countDur = Math.max(0.22, Math.min(0.9, score * 0.03));
        const p = Math.min(1, (gameOverElapsed - 0.28) / countDur);
        displayScore = Math.round(score * p);
        if (p >= 1 && earnedMedal && !medalSoundPlayed) {
          medalSoundPlayed = true;
          audio.medal();
        }
      }
    }
  }

  // ---- Render helpers ----
  function drawSkyAndCelestials() {
    // Stepped retro arcade sky gradient bands
    const bandTop = rgbCss(currentPal.skyTop);
    const bandMid = rgbCss(currentPal.skyMid);
    const bandBot = rgbCss(currentPal.skyBot);
    const mid1 = rgbCss(lerpRgb(currentPal.skyTop, currentPal.skyMid, 0.5));
    const mid2 = rgbCss(lerpRgb(currentPal.skyMid, currentPal.skyBot, 0.5));

    ctx.fillStyle = bandTop;
    ctx.fillRect(0, 0, W, 92);
    ctx.fillStyle = mid1;
    ctx.fillRect(0, 92, W, 62);
    ctx.fillStyle = bandMid;
    ctx.fillRect(0, 154, W, 62);
    ctx.fillStyle = mid2;
    ctx.fillRect(0, 216, W, 56);
    ctx.fillStyle = bandBot;
    ctx.fillRect(0, 272, W, GROUND_Y - 272);

    // Twinkling pixel stars
    if (currentPal.starAlpha > 0.04) {
      for (const st of stars) {
        const twinkle = 0.55 + 0.45 * Math.sin(time * 3.2 + st.phase);
        ctx.fillStyle = `rgba(255,250,220,${(currentPal.starAlpha * twinkle).toFixed(2)})`;
        ctx.fillRect(st.x, st.y, st.size, st.size);
      }
    }

    // Pixel sun (during day / sunset / dawn)
    if (currentPal.sunAlpha > 0.04) {
      const sx = 228;
      const sy = Math.round(currentPal.sunY);
      ctx.fillStyle = rgbCss(currentPal.sunColor, currentPal.sunAlpha * 0.22);
      ctx.fillRect(sx - 20, sy - 20, 40, 40);
      ctx.fillStyle = rgbCss(currentPal.sunColor, currentPal.sunAlpha * 0.42);
      ctx.fillRect(sx - 14, sy - 14, 28, 28);
      ctx.fillStyle = rgbCss(currentPal.sunColor, currentPal.sunAlpha);
      ctx.fillRect(sx - 10, sy - 8, 20, 16);
      ctx.fillRect(sx - 8, sy - 10, 16, 20);
    }

    // Pixel crescent moon (during night / dawn)
    if (currentPal.moonAlpha > 0.04) {
      const mx = 224;
      const my = 66;
      ctx.fillStyle = `rgba(255,248,200,${(currentPal.moonAlpha * 0.16).toFixed(2)})`;
      ctx.fillRect(mx - 14, my - 14, 28, 28);
      ctx.fillStyle = `rgba(255,250,214,${currentPal.moonAlpha.toFixed(2)})`;
      ctx.fillRect(mx - 8, my - 6, 16, 12);
      ctx.fillRect(mx - 6, my - 8, 12, 16);
      // Carve crescent
      ctx.fillStyle = rgbCss(currentPal.skyTop, currentPal.moonAlpha);
      ctx.fillRect(mx - 2, my - 7, 10, 12);
      ctx.fillRect(mx - 4, my - 5, 10, 8);
    }
  }

  function drawClouds() {
    const topC = rgbCss(currentPal.cloudTop);
    const shC = rgbCss(currentPal.cloudShade);
    for (const cl of clouds) {
      const x = Math.round(((cl.x - scrollClouds) % W + W) % W) - 48;
      for (let rep = 0; rep < 2; rep++) {
        const cx = x + rep * W;
        if (cx > W + 10 || cx + cl.w < -10) continue;
        ctx.fillStyle = topC;
        ctx.fillRect(cx + 8, cl.y - 6, cl.w - 16, 6);
        ctx.fillRect(cx + 4, cl.y - 2, cl.w - 8, 6);
        ctx.fillRect(cx, cl.y + 3, cl.w, cl.h - 3);
        ctx.fillStyle = shC;
        ctx.fillRect(cx + 2, cl.y + cl.h - 4, cl.w - 4, 4);
      }
    }
  }

  function drawCityAndBushes() {
    // Far skyline
    const farC = rgbCss(currentPal.cityFar);
    let offset = -Math.round(scrollFar);
    while (offset < W) {
      let x = offset;
      for (const b of cityFar) {
        if (x + b.w > 0 && x < W) {
          ctx.fillStyle = farC;
          ctx.fillRect(x, GROUND_Y - 22 - b.h, b.w, b.h + 22);
        }
        x += b.w + 2;
      }
      offset += cityFarPeriod;
    }

    // Near skyline with windows glowing at sunset/night
    const nearC = rgbCss(currentPal.cityNear);
    const winA = currentPal.windowAlpha;
    const winC = rgbCss(currentPal.windowGlow, Math.max(0.22, winA));
    offset = -Math.round(scrollNear);
    while (offset < W) {
      let x = offset;
      for (let bi = 0; bi < cityNear.length; bi++) {
        const b = cityNear[bi];
        if (x + b.w > 0 && x < W) {
          const topY = GROUND_Y - 16 - b.h;
          ctx.fillStyle = nearC;
          ctx.fillRect(x, topY, b.w, b.h + 16);
          ctx.fillStyle = farC;
          ctx.fillRect(x + 2, topY + 2, b.w - 4, 2);

          // Tiny pixel windows
          const rows = Math.floor((b.h - 14) / 8);
          for (let r = 0; r < rows; r++) {
            for (let c = 0; c < b.wins; c++) {
              const lit = ((bi * 7 + r * 3 + c * 5) % 4) !== 0;
              if (lit || winA < 0.2) {
                ctx.fillStyle = winA > 0.25 ? winC : rgbCss(currentPal.windowGlow, 0.35);
                ctx.fillRect(x + 4 + c * 6, topY + 8 + r * 8, 3, 4);
              }
            }
          }
        }
        x += b.w + 4;
      }
      offset += cityNearPeriod;
    }

    // Layered pixel bushes
    const bBack = rgbCss(currentPal.bushBack);
    const bFront = rgbCss(currentPal.bushFront);
    const bushScroll = Math.round(scrollNear * 1.15) % 48;
    for (let x = -bushScroll - 48; x < W + 48; x += 48) {
      ctx.fillStyle = bBack;
      ctx.fillRect(x + 4, GROUND_Y - 24, 34, 24);
      ctx.fillRect(x + 10, GROUND_Y - 30, 22, 8);
      ctx.fillRect(x + 14, GROUND_Y - 33, 14, 4);
      ctx.fillStyle = bFront;
      ctx.fillRect(x + 24, GROUND_Y - 18, 28, 18);
      ctx.fillRect(x + 30, GROUND_Y - 23, 16, 6);
    }
  }

  function drawFoodBurger(x, y, h, rim) {
    // Bold espresso outline matching exact PIPE_WIDTH (52px)
    ctx.fillStyle = rim;
    ctx.fillRect(x, y, PIPE_WIDTH, h);

    // Top toasted sesame bun
    ctx.fillStyle = '#e09134';
    ctx.fillRect(x + 2, y + 2, PIPE_WIDTH - 4, 6);
    ctx.fillStyle = '#f5ba5b';
    ctx.fillRect(x + 4, y + 2, PIPE_WIDTH - 12, 3);
    ctx.fillStyle = '#c47420';
    ctx.fillRect(x + PIPE_WIDTH - 8, y + 2, 6, 6);
    // Sesame seeds
    ctx.fillStyle = '#fff4c9';
    ctx.fillRect(x + 8, y + 4, 3, 2);
    ctx.fillRect(x + 19, y + 3, 3, 2);
    ctx.fillRect(x + 31, y + 4, 3, 2);
    ctx.fillRect(x + 41, y + 3, 2, 2);

    // Crisp wavy lettuce
    ctx.fillStyle = '#5ab836';
    ctx.fillRect(x + 2, y + 8, PIPE_WIDTH - 4, 3);
    ctx.fillStyle = '#8ee052';
    ctx.fillRect(x + 4, y + 8, 8, 2);
    ctx.fillRect(x + 18, y + 8, 10, 2);
    ctx.fillRect(x + 35, y + 8, 9, 2);

    // Tomato red strip
    ctx.fillStyle = '#df3f2e';
    ctx.fillRect(x + 2, y + 11, PIPE_WIDTH - 4, 2);
    ctx.fillStyle = '#f76e57';
    ctx.fillRect(x + 5, y + 11, 14, 1);

    // Seared beef patty
    ctx.fillStyle = '#6b361e';
    ctx.fillRect(x + 2, y + 13, PIPE_WIDTH - 4, 5);
    ctx.fillStyle = '#8a4a2b';
    ctx.fillRect(x + 4, y + 14, PIPE_WIDTH - 14, 2);
    ctx.fillStyle = '#4a2312';
    ctx.fillRect(x + 12, y + 15, 4, 2);
    ctx.fillRect(x + 28, y + 14, 5, 2);

    // Melted cheddar cheese drape on top of patty
    ctx.fillStyle = '#fcd13a';
    ctx.fillRect(x + 4, y + 12, 10, 3);
    ctx.fillRect(x + 6, y + 15, 6, 2);
    ctx.fillRect(x + 20, y + 12, 12, 3);
    ctx.fillRect(x + 24, y + 15, 5, 3);
    ctx.fillRect(x + 39, y + 12, 8, 3);
    ctx.fillRect(x + 42, y + 15, 4, 2);

    // Bottom toasted bun
    ctx.fillStyle = '#e09134';
    ctx.fillRect(x + 2, y + 18, PIPE_WIDTH - 4, h - 20);
    ctx.fillStyle = '#f5ba5b';
    ctx.fillRect(x + 4, y + 18, PIPE_WIDTH - 16, 2);
    ctx.fillStyle = '#bd6f1c';
    ctx.fillRect(x + PIPE_WIDTH - 9, y + 18, 7, h - 20);
  }

  function drawFoodDonut(x, y, h, rim) {
    ctx.fillStyle = rim;
    ctx.fillRect(x, y, PIPE_WIDTH, h);

    // Fried golden dough base
    ctx.fillStyle = '#d99038';
    ctx.fillRect(x + 2, y + 2, PIPE_WIDTH - 4, h - 4);
    ctx.fillStyle = '#f2be6b';
    ctx.fillRect(x + 4, y + 11, PIPE_WIDTH - 14, 3);
    ctx.fillStyle = '#b56e21';
    ctx.fillRect(x + PIPE_WIDTH - 8, y + 2, 6, h - 4);

    // Strawberry pink glossy frosting with wavy drips
    ctx.fillStyle = '#f26ca7';
    ctx.fillRect(x + 2, y + 2, PIPE_WIDTH - 4, 8);
    ctx.fillRect(x + 5, y + 10, 7, 4);
    ctx.fillRect(x + 17, y + 10, 8, 5);
    ctx.fillRect(x + 31, y + 10, 7, 3);
    ctx.fillRect(x + 41, y + 10, 6, 4);
    // Gloss highlight
    ctx.fillStyle = '#ffb3d6';
    ctx.fillRect(x + 4, y + 3, PIPE_WIDTH - 16, 2);
    ctx.fillRect(x + 7, y + 5, 10, 1);

    // Rainbow sprinkles
    ctx.fillStyle = '#ffe94d';
    ctx.fillRect(x + 8, y + 6, 4, 2);
    ctx.fillRect(x + 36, y + 5, 4, 2);
    ctx.fillStyle = '#4be3e8';
    ctx.fillRect(x + 18, y + 5, 3, 2);
    ctx.fillRect(x + 43, y + 8, 3, 2);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 25, y + 8, 4, 2);
    ctx.fillRect(x + 11, y + 10, 2, 2);
    ctx.fillStyle = '#8ef04d';
    ctx.fillRect(x + 30, y + 6, 3, 2);

    // Glazed bottom stripe
    ctx.fillStyle = '#fff5d6';
    ctx.fillRect(x + 4, y + h - 5, PIPE_WIDTH - 10, 2);
  }

  function drawFoodPizza(x, y, h, rim) {
    ctx.fillStyle = rim;
    ctx.fillRect(x, y, PIPE_WIDTH, h);

    // Crust rim on left/right + bottom golden crust
    ctx.fillStyle = '#d48d3a';
    ctx.fillRect(x + 2, y + 2, PIPE_WIDTH - 4, h - 4);
    ctx.fillStyle = '#eda953';
    ctx.fillRect(x + 2, y + 2, PIPE_WIDTH - 8, 4);

    // Tomato sauce rim
    ctx.fillStyle = '#cf3827';
    ctx.fillRect(x + 4, y + 6, PIPE_WIDTH - 8, h - 10);

    // Bubbling mozzarella cheese
    ctx.fillStyle = '#fcdb4f';
    ctx.fillRect(x + 6, y + 7, PIPE_WIDTH - 12, h - 12);
    ctx.fillStyle = '#fff29c';
    ctx.fillRect(x + 8, y + 8, PIPE_WIDTH - 22, 2);
    // Melted cheese drips over sauce edge
    ctx.fillRect(x + 10, y + h - 6, 6, 3);
    ctx.fillRect(x + 26, y + h - 6, 8, 3);

    // Pepperoni discs
    const peps = [[9, 9], [22, 11], [35, 9]];
    for (const [px, py] of peps) {
      ctx.fillStyle = '#b82924';
      ctx.fillRect(x + px, y + py, 7, 5);
      ctx.fillStyle = '#e0463d';
      ctx.fillRect(x + px + 1, y + py + 1, 5, 3);
      ctx.fillStyle = '#ff9180';
      ctx.fillRect(x + px + 1, y + py + 1, 2, 1);
    }
    // Basil herb flecks
    ctx.fillStyle = '#3b8c2a';
    ctx.fillRect(x + 18, y + 9, 2, 2);
    ctx.fillRect(x + 31, y + 14, 2, 2);
    ctx.fillRect(x + 43, y + 12, 2, 2);
  }

  function drawFoodFries(x, y, h, rim) {
    ctx.fillStyle = rim;
    ctx.fillRect(x, y, PIPE_WIDTH, h);

    // Background dark inside carton top
    ctx.fillStyle = '#5c1f16';
    ctx.fillRect(x + 2, y + 2, PIPE_WIDTH - 4, 11);

    // Golden crispy salted french fries filling full top row cleanly
    const fries = [
      [3, 2, 5], [9, 3, 4], [14, 2, 5], [20, 4, 5],
      [26, 2, 5], [32, 3, 4], [37, 2, 5], [43, 3, 6]
    ];
    for (const [fx, fy, fw] of fries) {
      ctx.fillStyle = '#f5be2c';
      ctx.fillRect(x + fx, y + fy, fw, 11 - fy + 2);
      ctx.fillStyle = '#ffe570';
      ctx.fillRect(x + fx, y + fy, Math.max(1, fw - 2), 9 - fy + 2);
      ctx.fillStyle = '#cf8c17';
      ctx.fillRect(x + fx + fw - 1, y + fy, 1, 11 - fy + 2);
    }

    // Classic red fast-food carton
    ctx.fillStyle = '#d93226';
    ctx.fillRect(x + 2, y + 11, PIPE_WIDTH - 4, h - 13);
    ctx.fillStyle = '#f25746';
    ctx.fillRect(x + 4, y + 12, 9, h - 15);
    ctx.fillStyle = '#9e1f16';
    ctx.fillRect(x + PIPE_WIDTH - 9, y + 11, 7, h - 13);
    // Curved golden trim lip
    ctx.fillStyle = '#ffd138';
    ctx.fillRect(x + 2, y + 11, PIPE_WIDTH - 4, 2);
    // Crisp golden pixel arch badge in center
    ctx.fillRect(x + 19, y + 15, 3, 6);
    ctx.fillRect(x + 24, y + 16, 3, 5);
    ctx.fillRect(x + 29, y + 15, 3, 6);
    ctx.fillRect(x + 21, y + 14, 9, 2);
  }

  function drawFoodCake(x, y, h, rim) {
    ctx.fillStyle = rim;
    ctx.fillRect(x, y, PIPE_WIDTH, h);

    // Whipped vanilla frosting top with cherry specks
    ctx.fillStyle = '#fff5e6';
    ctx.fillRect(x + 2, y + 2, PIPE_WIDTH - 4, 5);
    ctx.fillStyle = '#ffe2e8';
    ctx.fillRect(x + 4, y + 5, PIPE_WIDTH - 8, 2);
    // Cherries
    ctx.fillStyle = '#d92836';
    ctx.fillRect(x + 11, y + 3, 4, 3);
    ctx.fillRect(x + 24, y + 3, 4, 3);
    ctx.fillRect(x + 37, y + 3, 4, 3);
    ctx.fillStyle = '#ff9ea6';
    ctx.fillRect(x + 12, y + 3, 1, 1);
    ctx.fillRect(x + 25, y + 3, 1, 1);
    ctx.fillRect(x + 38, y + 3, 1, 1);

    // Upper chocolate sponge
    ctx.fillStyle = '#5c311d';
    ctx.fillRect(x + 2, y + 7, PIPE_WIDTH - 4, 5);
    ctx.fillStyle = '#754026';
    ctx.fillRect(x + 4, y + 8, PIPE_WIDTH - 14, 3);

    // Strawberry jam + cream middle layer
    ctx.fillStyle = '#e84162';
    ctx.fillRect(x + 2, y + 12, PIPE_WIDTH - 4, 2);
    ctx.fillStyle = '#fff3d9';
    ctx.fillRect(x + 2, y + 14, PIPE_WIDTH - 4, 3);

    // Lower chocolate sponge
    ctx.fillStyle = '#5c311d';
    ctx.fillRect(x + 2, y + 17, PIPE_WIDTH - 4, h - 19);
    ctx.fillStyle = '#3f2012';
    ctx.fillRect(x + PIPE_WIDTH - 8, y + 7, 6, h - 9);
  }

  function drawFoodSoda(x, y, h, rim) {
    ctx.fillStyle = rim;
    ctx.fillRect(x, y, PIPE_WIDTH, h);

    // Crisp silver/white lid rim
    ctx.fillStyle = '#edf4f7';
    ctx.fillRect(x + 2, y + 2, PIPE_WIDTH - 4, 4);
    ctx.fillStyle = '#b9cbd4';
    ctx.fillRect(x + 2, y + 5, PIPE_WIDTH - 4, 2);

    // Retro red & white vertical striped soda cup
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x + 2, y + 7, PIPE_WIDTH - 4, h - 9);
    ctx.fillStyle = '#e0362f';
    for (let sx = 4; sx < PIPE_WIDTH - 4; sx += 10) {
      ctx.fillRect(x + sx, y + 7, 5, h - 9);
    }
    // Ice sparkle highlight left + shadow right
    ctx.fillStyle = 'rgba(255,255,255,0.45)';
    ctx.fillRect(x + 5, y + 8, 4, h - 11);
    ctx.fillStyle = 'rgba(46,29,17,0.22)';
    ctx.fillRect(x + PIPE_WIDTH - 9, y + 7, 7, h - 9);

    // Little red bubble/drop stripe
    ctx.fillStyle = '#d93226';
    ctx.fillRect(x + 2, y + Math.floor(h / 2) + 1, PIPE_WIDTH - 4, 3);
    ctx.fillStyle = '#ffd633';
    ctx.fillRect(x + 14, y + Math.floor(h / 2) + 1, 24, 3);
  }

  const JUNK_FOODS = [
    { h: 24, draw: drawFoodBurger },
    { h: 22, draw: drawFoodDonut },
    { h: 22, draw: drawFoodPizza },
    { h: 26, draw: drawFoodFries },
    { h: 24, draw: drawFoodCake },
    { h: 26, draw: drawFoodSoda }
  ];

  function drawJunkStack(x, edgeY, dir, limitY, seed, rim) {
    // dir = -1 builds UP from top gap edge to 0; dir = +1 builds DOWN from bottom gap edge to GROUND_Y
    ctx.save();
    ctx.beginPath();
    if (dir < 0) {
      ctx.rect(x - 1, 0, PIPE_WIDTH + 2, Math.max(0, edgeY));
    } else {
      ctx.rect(x - 1, edgeY, PIPE_WIDTH + 2, Math.max(0, limitY - edgeY));
    }
    ctx.clip();

    let cursorY = edgeY;
    let idx = 0;
    while (dir < 0 ? cursorY > 0 : cursorY < limitY) {
      const pick = (seed + idx * 5 + Math.floor(idx / 2)) % JUNK_FOODS.length;
      const food = JUNK_FOODS[pick];
      const fy = dir < 0 ? cursorY - food.h : cursorY;
      food.draw(x, fy, food.h, rim);
      // Subtle ambient depth shadow between stacked foods
      ctx.fillStyle = 'rgba(46,29,17,0.22)';
      if (dir < 0) {
        ctx.fillRect(x + 2, fy + 1, PIPE_WIDTH - 4, 2);
      } else {
        ctx.fillRect(x + 2, fy + food.h - 2, PIPE_WIDTH - 4, 2);
      }
      cursorY += dir * food.h;
      idx++;
    }

    // Subtle atmospheric night tint so stacks sit naturally in sunset/night skies
    if (currentPal.starAlpha > 0.08) {
      const tintA = Math.min(0.28, currentPal.starAlpha * 0.24);
      ctx.fillStyle = `rgba(18, 28, 58, ${tintA.toFixed(2)})`;
      if (dir < 0) ctx.fillRect(x, 0, PIPE_WIDTH, edgeY);
      else ctx.fillRect(x, edgeY, PIPE_WIDTH, limitY - edgeY);
    }

    ctx.restore();
  }

  function drawPipe(p) {
    const x = Math.round(p.x);
    const rim = rgbCss(currentPal.pipeRim);
    const seed = p.seed ?? 0;

    // Top stack (builds UP from gap edge)
    drawJunkStack(x, p.topH, -1, 0, seed, rim);

    // Bottom stack (builds DOWN from gap edge)
    const botY = p.topH + PIPE_GAP;
    drawJunkStack(x, botY, 1, GROUND_Y, seed + 3, rim);
  }

  function drawGround() {
    const rim = rgbCss(currentPal.pipeRim);
    const gTop = rgbCss(currentPal.groundTop);
    const gMid = rgbCss(currentPal.groundMid);
    const gDark = rgbCss(currentPal.groundDark);
    const dA = rgbCss(currentPal.dirtA);
    const dB = rgbCss(currentPal.dirtB);

    // Top outline
    ctx.fillStyle = rim;
    ctx.fillRect(0, GROUND_Y, W, 2);

    // Grass band with classic diagonal pixel chevrons
    ctx.fillStyle = gTop;
    ctx.fillRect(0, GROUND_Y + 2, W, 3);
    ctx.fillStyle = gMid;
    ctx.fillRect(0, GROUND_Y + 5, W, 11);

    const off = Math.round(scrollGround);
    for (let x = -off - 24; x < W + 24; x += 24) {
      ctx.fillStyle = gTop;
      ctx.fillRect(x + 2, GROUND_Y + 5, 10, 4);
      ctx.fillRect(x + 5, GROUND_Y + 9, 9, 3);
      ctx.fillStyle = gDark;
      ctx.fillRect(x + 14, GROUND_Y + 12, 10, 4);
    }

    // Bottom turf border + divider
    ctx.fillStyle = gDark;
    ctx.fillRect(0, GROUND_Y + 16, W, 3);
    ctx.fillStyle = rim;
    ctx.fillRect(0, GROUND_Y + 19, W, 2);

    // Sandy retro dirt base
    ctx.fillStyle = dA;
    ctx.fillRect(0, GROUND_Y + 21, W, GROUND_H - 21);
    ctx.fillStyle = dB;
    for (let y = GROUND_Y + 25; y < H; y += 16) {
      for (let x = -off - 24; x < W + 24; x += 24) {
        ctx.fillRect(x + ((y >> 4) % 2) * 10, y, 8, 4);
        ctx.fillRect(x + 12 + ((y >> 4) % 2) * 10, y + 6, 4, 3);
      }
    }
    // Subtle dark shade strip right below grass rim
    ctx.fillStyle = dB;
    ctx.fillRect(0, GROUND_Y + 21, W, 3);
  }

  function drawBird() {
    const sprite = bird.dead ? birdCanvases[3] : birdCanvases[bird.wingIdx];
    ctx.save();
    ctx.translate(Math.round(bird.x), Math.round(bird.y));
    ctx.rotate(bird.angle);
    ctx.drawImage(sprite, -sprite.width / 2, -sprite.height / 2);
    ctx.restore();
  }

  function drawParticles() {
    for (const pt of particles) {
      ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
      ctx.fillStyle = pt.color;
      ctx.fillRect(Math.round(pt.x), Math.round(pt.y), pt.size, pt.size);
    }
    ctx.globalAlpha = 1;
  }

  function drawMuteIcon() {
    const x = MUTE_ICON_RECT.x;
    const y = MUTE_ICON_RECT.y;
    // Translucent dark badge for high contrast across Day / Sunset / Night
    ctx.fillStyle = 'rgba(24, 18, 12, 0.55)';
    ctx.fillRect(x - 1, y - 1, 24, 22);
    ctx.fillStyle = '#2e1d11';
    ctx.fillRect(x, y, 22, 20);
    ctx.fillStyle = '#ded49c';
    ctx.fillRect(x + 1, y + 1, 20, 18);
    ctx.fillStyle = '#f5ecc4';
    ctx.fillRect(x + 1, y + 1, 20, 2);

    // Speaker silhouette
    ctx.fillStyle = '#2e1d11';
    ctx.fillRect(x + 4, y + 7, 4, 6);
    ctx.fillRect(x + 8, y + 5, 2, 10);
    ctx.fillRect(x + 10, y + 4, 1, 12);

    if (muted) {
      ctx.fillStyle = '#d9483b';
      ctx.fillRect(x + 13, y + 6, 2, 2);
      ctx.fillRect(x + 15, y + 8, 2, 2);
      ctx.fillRect(x + 17, y + 6, 2, 2);
      ctx.fillRect(x + 13, y + 12, 2, 2);
      ctx.fillRect(x + 15, y + 10, 2, 2);
      ctx.fillRect(x + 17, y + 12, 2, 2);
    } else {
      ctx.fillStyle = '#3d8e2e';
      ctx.fillRect(x + 13, y + 8, 2, 4);
      ctx.fillRect(x + 16, y + 6, 2, 8);
    }
  }

  function drawPixelButton(r, label, pressed = false) {
    const py = pressed ? r.y + 2 : r.y;
    // Drop shadow
    ctx.fillStyle = '#2e1d11';
    ctx.fillRect(r.x, r.y + 4, r.w, r.h);
    // Outer frame
    ctx.fillStyle = '#2e1d11';
    ctx.fillRect(r.x, py, r.w, r.h);
    // Bright arcade cream border
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(r.x + 2, py + 2, r.w - 4, r.h - 4);
    // Inner orange-amber fill
    ctx.fillStyle = '#e86f2c';
    ctx.fillRect(r.x + 4, py + 4, r.w - 8, r.h - 8);
    // Top gloss strip
    ctx.fillStyle = '#f5a142';
    ctx.fillRect(r.x + 4, py + 4, r.w - 8, 5);
    // Bottom shade strip
    ctx.fillStyle = '#bd4a1b';
    ctx.fillRect(r.x + 4, py + r.h - 8, r.w - 8, 4);

    drawPixelText(label, r.x + r.w / 2, py + 11, 2, '#ffffff', {
      outline: '#2e1d11',
      outlineW: 1
    });
  }

  function drawMedal(cx, cy, medal) {
    // Empty recessed slot
    ctx.fillStyle = '#b9a66b';
    ctx.fillRect(cx - 18, cy - 16, 36, 32);
    ctx.fillRect(cx - 16, cy - 18, 32, 36);
    ctx.fillStyle = '#cbb87c';
    ctx.fillRect(cx - 16, cy - 14, 32, 30);
    ctx.fillRect(cx - 14, cy - 16, 28, 34);

    if (!medal) return;

    // Tiny medal ribbon tails at top
    ctx.fillStyle = '#2e1d11';
    ctx.fillRect(cx - 10, cy - 23, 8, 9);
    ctx.fillRect(cx + 2, cy - 23, 8, 9);
    ctx.fillStyle = medal.ribbon;
    ctx.fillRect(cx - 8, cy - 21, 5, 7);
    ctx.fillRect(cx + 3, cy - 21, 5, 7);

    // Coin silhouette
    ctx.fillStyle = '#2e1d11';
    ctx.fillRect(cx - 18, cy - 14, 36, 28);
    ctx.fillRect(cx - 14, cy - 18, 28, 36);
    ctx.fillRect(cx - 16, cy - 16, 32, 32);

    ctx.fillStyle = medal.rim;
    ctx.fillRect(cx - 16, cy - 12, 32, 24);
    ctx.fillRect(cx - 12, cy - 16, 24, 32);
    ctx.fillRect(cx - 14, cy - 14, 28, 28);

    ctx.fillStyle = medal.base;
    ctx.fillRect(cx - 14, cy - 10, 28, 20);
    ctx.fillRect(cx - 10, cy - 14, 20, 28);
    ctx.fillRect(cx - 12, cy - 12, 24, 24);

    // Inner beveled face
    ctx.fillStyle = medal.shade;
    ctx.fillRect(cx - 9, cy - 9, 18, 18);
    ctx.fillStyle = medal.base;
    ctx.fillRect(cx - 7, cy - 7, 14, 14);
    ctx.fillStyle = medal.light;
    ctx.fillRect(cx - 10, cy - 11, 8, 4);
    ctx.fillRect(cx - 11, cy - 9, 4, 8);

    // Winged star emblem inside medal
    ctx.fillStyle = medal.light;
    ctx.fillRect(cx - 1, cy - 5, 2, 10);
    ctx.fillRect(cx - 5, cy - 1, 10, 2);
    ctx.fillStyle = medal.rim;
    ctx.fillRect(cx - 1, cy + 4, 2, 2);

    // Animated pixel twinkle sparkle
    const sp = (time * 2.2) % 2;
    if (sp < 0.75) {
      const sx = sp < 0.38 ? cx + 10 : cx - 10;
      const sy = sp < 0.38 ? cy - 10 : cy + 8;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(sx - 3, sy, 7, 1);
      ctx.fillRect(sx, sy - 3, 1, 7);
    }
  }

  function drawTapCue() {
    const cx = W / 2;
    const cy = 266;
    const pulse = Math.sin(time * 7) > 0;

    // Stylized little pixel hand/pointer tapping
    ctx.fillStyle = '#2e1d11';
    ctx.fillRect(cx - 6, cy - 16, 12, 20);
    ctx.fillRect(cx - 10, cy - 8, 20, 12);
    ctx.fillStyle = '#fff5d1';
    ctx.fillRect(cx - 4, cy - 14, 8, 16);
    ctx.fillRect(cx - 8, cy - 6, 16, 8);

    // Tap ripple brackets
    if (pulse) {
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 12, cy - 18, 4, 2);
      ctx.fillRect(cx + 8, cy - 18, 4, 2);
      ctx.fillRect(cx - 16, cy - 12, 2, 4);
      ctx.fillRect(cx + 14, cy - 12, 2, 4);
    }

    drawPixelText('TAP TO FLAP', cx, cy + 20, 2, '#ffffff', {
      outline: '#2e1d11',
      outlineW: 1
    });
  }

  function drawTitleOverlay() {
    const bob = Math.round(Math.sin(time * 3.8) * 3);
    drawPixelText('HEALTHY', W / 2, 96 + bob, 5, '#8ee856', {
      outline: '#2e1d11',
      outlineW: 3,
      shadow: 'rgba(0,0,0,0.28)',
      shadowOff: 4
    });
    drawPixelText('BIRD', W / 2, 140 + bob, 5, '#ffffff', {
      outline: '#2e1d11',
      outlineW: 3,
      shadow: 'rgba(0,0,0,0.28)',
      shadowOff: 4
    });

    if (bestScore > 0) {
      drawPixelText(`BEST ${bestScore}`, W / 2, 268, 2, '#ffe052', {
        outline: '#2e1d11',
        outlineW: 1
      });
    }

    drawPixelButton(PLAY_BTN_RECT, 'PLAY');
  }

  function drawScoreHeader() {
    const pop = scorePopTimer > 0 ? 1 + (scorePopTimer / 0.16) * 0.25 : 1;
    ctx.save();
    ctx.translate(W / 2, 54);
    ctx.scale(pop, pop);
    drawPixelText(String(score), 0, -14, 5, '#ffffff', {
      outline: '#2e1d11',
      outlineW: 3,
      shadow: 'rgba(0,0,0,0.28)',
      shadowOff: 3
    });
    ctx.restore();
  }

  function drawGameOverOverlay() {
    const slideT = Math.min(1, gameOverElapsed / 0.34);
    const eased = easeOutCubic(slideT);
    const cardW = 228;
    const cardH = 122;
    const cardX = Math.round((W - cardW) / 2);
    const targetCardY = 178;
    const cardY = Math.round(lerp(H + 16, targetCardY, eased));

    // Header
    const headAlpha = Math.min(1, gameOverElapsed / 0.2);
    ctx.globalAlpha = headAlpha;
    drawPixelText('GAME OVER', W / 2, 114, 4, '#ffae42', {
      outline: '#2e1d11',
      outlineW: 2,
      shadow: 'rgba(0,0,0,0.32)',
      shadowOff: 3
    });
    ctx.globalAlpha = 1;

    // Scoreboard card (retro parchment + wooden bevel)
    ctx.fillStyle = '#2e1d11';
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.fillStyle = '#d9c67c';
    ctx.fillRect(cardX + 3, cardY + 3, cardW - 6, cardH - 6);
    ctx.fillStyle = '#f5ecc0';
    ctx.fillRect(cardX + 3, cardY + 3, cardW - 6, 4);
    ctx.fillStyle = '#b9a35f';
    ctx.fillRect(cardX + 3, cardY + cardH - 7, cardW - 6, 4);
    // Inner face
    ctx.fillStyle = '#e8d899';
    ctx.fillRect(cardX + 6, cardY + 8, cardW - 12, cardH - 16);

    // Medal column
    drawPixelText('MEDAL', cardX + 50, cardY + 18, 2, '#9c6c31');
    drawMedal(cardX + 50, cardY + 68, displayScore >= (earnedMedal ? earnedMedal.min : 9999) ? earnedMedal : null);

    // Vertical divider
    ctx.fillStyle = '#c4b072';
    ctx.fillRect(cardX + 94, cardY + 18, 2, cardH - 36);

    // Score & Best values
    drawPixelText('SCORE', cardX + cardW - 18, cardY + 18, 2, '#9c6c31', { align: 'right' });
    drawPixelText(String(displayScore), cardX + cardW - 18, cardY + 36, 3, '#ffffff', {
      align: 'right',
      outline: '#2e1d11',
      outlineW: 2
    });

    drawPixelText('BEST', cardX + cardW - 18, cardY + 68, 2, '#9c6c31', { align: 'right' });
    drawPixelText(String(bestScore), cardX + cardW - 18, cardY + 86, 3, '#ffffff', {
      align: 'right',
      outline: '#2e1d11',
      outlineW: 2
    });

    // Flashing red NEW badge
    if (isNewBest && Math.floor(time * 6) % 2 === 0) {
      const bx = cardX + 106;
      const by = cardY + 66;
      ctx.fillStyle = '#2e1d11';
      ctx.fillRect(bx, by, 38, 15);
      ctx.fillStyle = '#e33b2e';
      ctx.fillRect(bx + 1, by + 1, 36, 13);
      drawPixelText('NEW', bx + 19, by + 4, 1, '#ffffff', { gap: 1 });
    }

    // Retry button appears once card has nearly settled
    if (slideT > 0.72) {
      drawPixelButton(RETRY_BTN_RECT, 'RETRY');
    }
  }

  function render() {
    ctx.save();
    if (shakeTimer > 0) {
      const mag = shakeAmp * (shakeTimer / 0.24);
      const sx = Math.round((Math.random() * 2 - 1) * mag);
      const sy = Math.round((Math.random() * 2 - 1) * mag);
      ctx.translate(sx, sy);
    }

    drawSkyAndCelestials();
    drawClouds();
    drawCityAndBushes();

    for (const p of pipes) {
      drawPipe(p);
    }

    drawGround();
    drawParticles();
    drawBird();

    if (state === 'title') {
      drawTitleOverlay();
    } else if (state === 'ready') {
      drawScoreHeader();
      drawPixelText('GET READY', W / 2, 118, 4, '#8ee856', {
        outline: '#2e1d11',
        outlineW: 2,
        shadow: 'rgba(0,0,0,0.28)',
        shadowOff: 3
      });
      drawTapCue();
    } else if (state === 'playing' || state === 'dying') {
      drawScoreHeader();
    } else if (state === 'gameover') {
      drawGameOverOverlay();
    }

    drawMuteIcon();

    // Hit flash overlay
    if (flashAlpha > 0) {
      ctx.fillStyle = `rgba(255,255,255,${flashAlpha.toFixed(2)})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  // ---- Main fixed-capped animation loop ----
  let lastTs = 0;
  function loop(ts) {
    if (!lastTs) lastTs = ts;
    const rawDt = (ts - lastTs) / 1000;
    lastTs = ts;
    const dt = Math.min(0.05, Math.max(0, rawDt));

    update(dt);
    render();
    requestAnimationFrame(loop);
  }

  // Boot directly on Title
  resetBird(228);
  render();
  requestAnimationFrame(loop);
})();
