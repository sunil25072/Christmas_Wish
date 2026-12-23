/* ==========================================================================
   CHRISTMAS STORY FOR ROSE — 9:16 Vertical Story / Reel Engine
   ========================================================================== */

(function () {
  'use strict';

  const SLIDE_DURATION = 6.5; // seconds per story slide
  const TOTAL_SLIDES = 6;
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Playback state declared FIRST (zero TDZ errors!) */
  let started = false;
  let paused = false;
  let muted = false;
  let slideIdx = 0;
  let slideElapsed = 0;
  let lastTick = 0;
  let rafId = null;
  let bubbleTimers = {};
  let holdTimer = null;
  let held = false;

  const slideMeta = [
    { label: '01 · Surprise Drop', mochi: 'Hi Rose!', chintu: 'Wiggle ON!', flying: false, gadget: '🎁', lanterns: false, sleigh: false },
    { label: '02 · Live Sighting', mochi: 'Copter mode!', chintu: 'Grab cake!!', flying: true, gadget: '⭐', lanterns: false, sleigh: true },
    { label: '03 · Main Character', mochi: 'For you!', chintu: 'Ooh iconic!', flying: false, gadget: '🌹', lanterns: false, sleigh: false },
    { label: '04 · Wish Poll', mochi: 'Pick one!', chintu: '100 pizzas!', flying: true, gadget: '🏮', lanterns: true, sleigh: false },
    { label: '05 · Holiday Check', mochi: 'Snacks ready!', chintu: 'Disco time!', flying: false, gadget: '🍰', lanterns: false, sleigh: false },
    { label: '06 · Grand Finale', mochi: 'Merry Xmas!!', chintu: 'BOOM!! 🎉', flying: false, gadget: '🎉', lanterns: false, sleigh: false },
  ];

  const gadgets = ['🎁', '🍰', '🍬', '🌹', '🎄', '⭐', '🧸', '🍪', '🎉', '🍫'];
  const mochiLines = ['Pocket power!', 'Ta-daaa!', 'For Rose!', 'Shiny!!', 'Boing!'];
  const chintuLines = ['Eyebrow dance!', 'Hehe!', 'Cake where?', 'So cool!', 'Yippee!'];

  /* DOM refs */
  const viewport = document.getElementById('storyViewport');
  const openGate = document.getElementById('openGate');
  const openStoryBtn = document.getElementById('openStoryBtn');
  const segFills = Array.from(document.querySelectorAll('.seg-fill'));
  const bgSlides = Array.from(document.querySelectorAll('.bg-slide'));
  const slides = Array.from(document.querySelectorAll('.slide'));
  const slideLabel = document.getElementById('slideLabel');
  const playPauseBtn = document.getElementById('playPauseBtn');
  const ppIcon = document.getElementById('ppIcon');
  const soundBtn = document.getElementById('soundBtn');
  const soundIcon = document.getElementById('soundIcon');
  const tapPrev = document.getElementById('tapPrev');
  const tapNext = document.getElementById('tapNext');

  const storyLanterns = document.getElementById('storyLanterns');
  const storySleigh = document.getElementById('storySleigh');
  const charMochi = document.getElementById('charMochi');
  const mochiBubble = document.getElementById('mochiBubble');
  const gadgetFloat = document.getElementById('gadgetFloat');
  const charChintu = document.getElementById('charChintu');
  const chintuBubble = document.getElementById('chintuBubble');
  const reactionStream = document.getElementById('reactionStream');
  const replayBtn = document.getElementById('replayBtn');
  const fireworksBtn = document.getElementById('fireworksBtn');
  const pollSticker = document.getElementById('pollSticker');
  const pollHint = document.getElementById('pollHint');

  /* Populate lanterns for Slide 4 */
  for (let i = 0; i < 12; i++) {
    const l = document.createElement('span');
    l.className = 's-lantern';
    const w = 14 + Math.random() * 14;
    l.style.width = `${w}px`;
    l.style.height = `${w * 1.28}px`;
    l.style.left = `${8 + Math.random() * 84}%`;
    l.style.setProperty('--dx', `${(Math.random() > 0.5 ? 1 : -1) * (12 + Math.random() * 24)}px`);
    l.style.animationDuration = `${6 + Math.random() * 5}s`;
    l.style.animationDelay = `${-Math.random() * 8}s`;
    storyLanterns.appendChild(l);
  }

  /* ------------------------------------------------------------------------
     Canvas FX (Snow + Fireworks inside the 9:16 card)
     ------------------------------------------------------------------------ */
  const canvas = document.getElementById('storyCanvas');
  const ctx = canvas.getContext('2d');
  let cw = 360, ch = 640;
  const snow = [];
  const sparks = [];

  function resizeCanvas() {
    const rect = viewport.getBoundingClientRect();
    cw = rect.width || 360;
    ch = rect.height || 640;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(cw * dpr);
    canvas.height = Math.floor(ch * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function seedSnow() {
    snow.length = 0;
    for (let i = 0; i < 42; i++) {
      snow.push({
        x: Math.random() * cw,
        y: Math.random() * ch,
        r: Math.random() * 2.1 + 0.7,
        vy: Math.random() * 0.9 + 0.35,
        p: Math.random() * Math.PI * 2,
        a: Math.random() * 0.55 + 0.25,
      });
    }
  }

  function burstFirework(x, y, count = 34) {
    if (prefersReducedMotion) return;
    const cols = ['#fff6d8', '#ffd93b', '#ff5d78', '#33b5ff', '#8af5d6'];
    for (let i = 0; i < count; i++) {
      const a = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.35;
      const spd = Math.random() * 4.4 + 1.2;
      sparks.push({
        x, y,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 0.8,
        r: Math.random() * 2.6 + 1,
        life: 1,
        decay: Math.random() * 0.02 + 0.012,
        color: cols[i % cols.length],
      });
    }
  }

  function launchSalvo(waves = 4) {
    for (let i = 0; i < waves; i++) {
      setTimeout(() => {
        burstFirework(cw * (0.2 + Math.random() * 0.6), ch * (0.18 + Math.random() * 0.32), 34);
        playBell(784 + (i % 4) * 110, 0.7, 0.025);
      }, i * 280);
    }
  }

  let ph = 0;
  function drawFx() {
    ctx.clearRect(0, 0, cw, ch);
    ph += 0.02;

    for (const s of snow) {
      if (!paused) { s.y += s.vy; s.x += Math.sin(ph + s.p) * 0.35; }
      if (s.y > ch + 6) { s.y = -6; s.x = Math.random() * cw; }
      ctx.fillStyle = `rgba(244, 249, 255, ${s.a})`;
      ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.fill();
    }

    for (let i = sparks.length - 1; i >= 0; i--) {
      const sp = sparks[i];
      if (!paused) { sp.x += sp.vx; sp.y += sp.vy; sp.vy += 0.04; sp.vx *= 0.98; sp.life -= sp.decay; }
      if (sp.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, sp.life);
      ctx.fillStyle = sp.color;
      ctx.shadowColor = sp.color;
      ctx.shadowBlur = 10;
      ctx.beginPath(); ctx.arc(sp.x, sp.y, sp.r, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }

    if (!prefersReducedMotion) requestAnimationFrame(drawFx);
  }

  resizeCanvas();
  seedSnow();
  drawFx();
  window.addEventListener('resize', () => { resizeCanvas(); seedSnow(); });

  /* ------------------------------------------------------------------------
     Upbeat Jingle Bells Web Audio Synth
     ------------------------------------------------------------------------ */
  let audioCtx = null, masterGain = null, audioReady = false, musicTimer = null, step = 0;
  const jingle = [
    [659.25, 0.5], [659.25, 0.5], [659.25, 1],
    [659.25, 0.5], [659.25, 0.5], [659.25, 1],
    [659.25, 0.5], [783.99, 0.5], [523.25, 0.75], [587.33, 0.25], [659.25, 1.5], [0, 0.5],
    [698.46, 0.5], [698.46, 0.5], [698.46, 0.75], [698.46, 0.25],
    [698.46, 0.5], [659.25, 0.5], [659.25, 0.5], [659.25, 0.25], [659.25, 0.25],
    [659.25, 0.5], [587.33, 0.5], [587.33, 0.5], [659.25, 0.5], [587.33, 1], [783.99, 1],
  ];

  function initAudio() {
    if (audioReady) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    audioCtx = new AC();
    masterGain = audioCtx.createGain();
    masterGain.gain.value = muted ? 0 : 0.85;
    masterGain.connect(audioCtx.destination);
    audioReady = true;
  }

  function playBell(freq, dur = 0.75, vol = 0.045) {
    if (!audioReady || muted || freq <= 0) return;
    const now = audioCtx.currentTime;
    const o = audioCtx.createOscillator(), g = audioCtx.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    o.connect(g); g.connect(masterGain);
    o.start(now); o.stop(now + dur + 0.03);
  }

  function tickMusic() {
    if (!started || paused) return;
    const [hz, beats] = jingle[step % jingle.length];
    if (hz > 0) playBell(hz, 0.75, 0.045);
    step++;
    musicTimer = setTimeout(tickMusic, beats * 410);
  }

  function startMusic() { clearTimeout(musicTimer); if (audioReady) { if (audioCtx.state === 'suspended') audioCtx.resume(); tickMusic(); } }
  function stopMusic() { clearTimeout(musicTimer); }

  /* ------------------------------------------------------------------------
     Helpers: Bubbles, Gadgets, Floating Reactions
     ------------------------------------------------------------------------ */
  function showBubble(key, el, text, ms = 2600) {
    el.textContent = text;
    el.classList.add('show');
    clearTimeout(bubbleTimers[key]);
    bubbleTimers[key] = setTimeout(() => el.classList.remove('show'), ms);
  }

  function popGadget(emoji) {
    gadgetFloat.textContent = emoji;
    gadgetFloat.classList.remove('pop');
    void gadgetFloat.offsetWidth;
    gadgetFloat.classList.add('pop');
  }

  function spawnReaction(emoji, xPct = null) {
    const el = document.createElement('span');
    el.className = 'float-emoji';
    el.textContent = emoji;
    el.style.left = `${xPct !== null ? xPct : 18 + Math.random() * 64}%`;
    el.style.setProperty('--drift', `${(Math.random() - 0.5) * 60}px`);
    reactionStream.appendChild(el);
    setTimeout(() => el.remove(), 1650);
  }

  /* ------------------------------------------------------------------------
     Story Slide Controller
     ------------------------------------------------------------------------ */
  function showSlide(index, { resetProgress = true } = {}) {
    slideIdx = Math.max(0, Math.min(TOTAL_SLIDES - 1, index));
    if (resetProgress) slideElapsed = 0;

    bgSlides.forEach((b, i) => b.classList.toggle('active', i === slideIdx));
    slides.forEach((s, i) => s.classList.toggle('active', i === slideIdx));

    const meta = slideMeta[slideIdx];
    slideLabel.textContent = meta.label;
    storyLanterns.classList.toggle('on', !!meta.lanterns);

    storySleigh.classList.remove('fly');
    if (meta.sleigh) { void storySleigh.offsetWidth; storySleigh.classList.add('fly'); }

    charMochi.classList.toggle('flying', !!meta.flying);

    if (started) {
      showBubble('mochi', mochiBubble, meta.mochi, 2800);
      setTimeout(() => showBubble('chintu', chintuBubble, meta.chintu, 2600), 380);
      if (meta.gadget) setTimeout(() => popGadget(meta.gadget), 450);
      playBell(slideIdx === 5 ? 1046.5 : 880, 0.55, 0.032);
      if (slideIdx === 5) launchSalvo(5);
    }

    updateBars();
  }

  function updateBars() {
    segFills.forEach((fill, i) => {
      if (i < slideIdx) fill.style.width = '100%';
      else if (i > slideIdx) fill.style.width = '0%';
      else fill.style.width = `${Math.min(100, (slideElapsed / SLIDE_DURATION) * 100).toFixed(1)}%`;
    });
  }

  function loop(now) {
    if (!started || paused) return;
    if (!lastTick) lastTick = now;
    const dt = Math.min(0.1, (now - lastTick) / 1000);
    lastTick = now;

    slideElapsed += dt;
    if (slideElapsed >= SLIDE_DURATION) {
      if (slideIdx < TOTAL_SLIDES - 1) {
        showSlide(slideIdx + 1);
      } else {
        slideElapsed = SLIDE_DURATION;
        updateBars();
        setPaused(true);
        return;
      }
    }
    updateBars();
    rafId = requestAnimationFrame(loop);
  }

  function setPaused(next) {
    paused = next;
    document.body.classList.toggle('story-paused', paused);
    ppIcon.textContent = paused ? '▶' : '❚❚';
    if (paused) { stopMusic(); cancelAnimationFrame(rafId); }
    else if (started) { lastTick = 0; startMusic(); rafId = requestAnimationFrame(loop); }
  }

  function startStory() {
    initAudio();
    started = true;
    openGate.classList.add('hidden');
    document.body.classList.remove('story-locked');
    setPaused(false);
    showSlide(0);
    launchSalvo(2);
    spawnReaction('🎄', 26);
    spawnReaction('✨', 74);
  }

  /* ------------------------------------------------------------------------
     Event Listeners
     ------------------------------------------------------------------------ */
  openStoryBtn.addEventListener('click', startStory);

  tapPrev.addEventListener('click', () => { if (!started || held) return; showSlide(Math.max(0, slideIdx - 1)); });
  tapNext.addEventListener('click', () => {
    if (!started || held) return;
    if (slideIdx < TOTAL_SLIDES - 1) showSlide(slideIdx + 1);
    else launchSalvo(3);
  });

  // Press & hold to pause (just like Instagram Stories!)
  [tapPrev, tapNext].forEach((zone) => {
    zone.addEventListener('pointerdown', () => {
      held = false;
      holdTimer = setTimeout(() => { held = true; if (started && !paused) setPaused(true); }, 200);
    });
    zone.addEventListener('pointerup', () => {
      clearTimeout(holdTimer);
      if (held && started && paused) setPaused(false);
      setTimeout(() => { held = false; }, 40);
    });
  });

  playPauseBtn.addEventListener('click', () => {
    if (!started) { startStory(); return; }
    if (slideIdx === TOTAL_SLIDES - 1 && slideElapsed >= SLIDE_DURATION) { showSlide(0); setPaused(false); return; }
    setPaused(!paused);
  });

  soundBtn.addEventListener('click', () => {
    initAudio();
    muted = !muted;
    if (masterGain) masterGain.gain.setTargetAtTime(muted ? 0 : 0.85, audioCtx.currentTime, 0.05);
    soundIcon.textContent = muted ? '🔇' : '🔊';
    soundBtn.setAttribute('aria-pressed', String(muted));
  });

  charMochi.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    playBell(784, 0.4, 0.05);
    setTimeout(() => playBell(1046.5, 0.45, 0.05), 70);
    charMochi.classList.remove('boing'); void charMochi.offsetWidth; charMochi.classList.add('boing');
    popGadget(gadgets[Math.floor(Math.random() * gadgets.length)]);
    showBubble('mochi', mochiBubble, mochiLines[Math.floor(Math.random() * mochiLines.length)], 2000);
    spawnReaction('✨', 22);
    burstFirework(cw * 0.25, ch * 0.72, 18);
  });

  charChintu.addEventListener('click', (e) => {
    e.stopPropagation();
    initAudio();
    playBell(659, 0.35, 0.05);
    setTimeout(() => playBell(988, 0.4, 0.05), 70);
    charChintu.classList.remove('boing'); void charChintu.offsetWidth; charChintu.classList.add('boing');
    showBubble('chintu', chintuBubble, chintuLines[Math.floor(Math.random() * chintuLines.length)], 2000);
    spawnReaction('😂', 78);
    burstFirework(cw * 0.75, ch * 0.72, 18);
  });

  // Reaction emoji bar
  document.querySelectorAll('.react-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      initAudio();
      const emoji = btn.dataset.emoji;
      for (let i = 0; i < 3; i++) setTimeout(() => spawnReaction(emoji), i * 110);
      playBell(880 + Math.random() * 260, 0.35, 0.035);
    });
  });

  // Interactive Wish Poll Sticker (Slide 4)
  document.querySelectorAll('.poll-opt').forEach((opt) => {
    opt.addEventListener('click', (e) => {
      e.stopPropagation();
      initAudio();
      pollSticker.classList.add('voted');
      document.querySelectorAll('.poll-opt').forEach((o) => {
        o.classList.toggle('chosen', o === opt);
        o.querySelector('.poll-bar').style.width = `${o.dataset.pct}%`;
      });
      pollHint.textContent = 'Wish locked in! May it come true ✨';
      launchSalvo(3);
      for (let i = 0; i < 4; i++) setTimeout(() => spawnReaction('🏮'), i * 120);
    });
  });

  replayBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    pollSticker.classList.remove('voted');
    document.querySelectorAll('.poll-opt').forEach((o) => {
      o.classList.remove('chosen');
      o.querySelector('.poll-bar').style.width = '0%';
    });
    pollHint.textContent = 'Tap one to launch wish lanterns!';
    showSlide(0);
    setPaused(false);
  });

  fireworksBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    launchSalvo(5);
    spawnReaction('🎆', 35);
    spawnReaction('🎉', 65);
  });

  window.addEventListener('keydown', (e) => {
    if (!started) { if (e.code === 'Space' || e.code === 'Enter') startStory(); return; }
    if (e.code === 'ArrowRight') showSlide(Math.min(TOTAL_SLIDES - 1, slideIdx + 1));
    else if (e.code === 'ArrowLeft') showSlide(Math.max(0, slideIdx - 1));
    else if (e.code === 'Space') { e.preventDefault(); setPaused(!paused); }
    else if (e.key.toLowerCase() === 'm') soundBtn.click();
  });
})();
