const { hsvToRgb, lerpColor, scaleColor, rgbToHue } = require('../color');
const { LED_COUNT } = require('../device');
const { AudioCapture } = require('../audio/capture');

const BLACK = [0, 0, 0];
const AUDIO_BANDS = 16;

function makeStatic(params, positions) {
  const color = params.color || [159, 0, 194];
  return () => positions.map((p) => (p ? color : BLACK));
}

function makeStaticPerKey(params, positions) {
  const colors = params.colors || {};
  const fallback = params.fallbackColor || BLACK;
  return () => positions.map((p, i) => (p ? colors[i] || fallback : BLACK));
}

function makeBreathing(params, positions) {
  const color = params.color || [159, 0, 194];
  const speed = params.speed ?? 1.2;
  return (t) => {
    const b = (Math.sin(t * speed) + 1) / 2;
    const c = scaleColor(color, 0.05 + 0.95 * b);
    return positions.map((p) => (p ? c : BLACK));
  };
}

function makeColorCycle(params, positions) {
  const speed = params.speed ?? 40;
  return (t) => {
    const hue = (t * speed) % 360;
    const c = hsvToRgb(hue, 1, 1);
    return positions.map((p) => (p ? c : BLACK));
  };
}

function makeColorWheel(params, positions) {
  const speed = params.speed ?? 15;
  return (t) => {
    return positions.map((p) => {
      if (!p) return BLACK;
      const dx = p.nx - 0.5;
      const dy = p.ny - 0.5;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
      const hue = (angle + t * speed) % 360;
      return hsvToRgb(hue, 1, 1);
    });
  };
}

function makeSinewave(params, positions) {
  const speed = params.speed ?? 2;
  const freq = params.freq ?? 6;
  const hue = params.hue ?? 280;
  return (t) => {
    return positions.map((p) => {
      if (!p) return BLACK;
      const v = (Math.sin(p.nx * freq + t * speed) + 1) / 2;
      return hsvToRgb(hue, 1, 0.1 + 0.9 * v);
    });
  };
}

function makeColorWindmill(params, positions) {
  const speed = params.speed ?? 60;
  const blades = params.blades ?? 6;
  return (t) => {
    return positions.map((p) => {
      if (!p) return BLACK;
      const dx = p.nx - 0.5;
      const dy = p.ny - 0.5;
      const angle = (Math.atan2(dy, dx) * 180) / Math.PI + t * speed;
      const slice = ((angle * blades) / 360) % 1;
      const v = slice > 0.5 ? 1 : 0.15;
      const hue = (t * 20) % 360;
      return hsvToRgb(hue, 1, v);
    });
  };
}

function makeColorWaterfall(params, positions) {
  const speed = params.speed ?? 0.6;
  return (t) => {
    return positions.map((p) => {
      if (!p) return BLACK;
      const hue = ((p.ny * 180 - t * speed * 360) % 360 + 360) % 360;
      return hsvToRgb(hue, 1, 1);
    });
  };
}

function makeRaindrops(params, positions, state) {
  const color = params.color || null;
  const spawnChance = params.spawnChance ?? 0.08;
  const fadeMs = params.fadeMs ?? 900;
  if (!state.drops) state.drops = [];
  return (t, dtMs) => {
    if (Math.random() < spawnChance) {
      const candidates = positions.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
      const idx = candidates[Math.floor(Math.random() * candidates.length)];
      const c = color || hsvToRgb(Math.random() * 360, 0.8, 1);
      state.drops.push({ idx, color: c, age: 0 });
    }
    state.drops.forEach((d) => { d.age += dtMs; });
    state.drops = state.drops.filter((d) => d.age < fadeMs);
    const out = positions.map(() => BLACK);
    for (const d of state.drops) {
      out[d.idx] = scaleColor(d.color, fadeLevel(d.age, fadeMs, false));
    }
    return out;
  };
}

function makeTwinklingStars(params, positions, state) {
  const spawnChance = params.spawnChance ?? 0.12;
  const fadeMs = params.fadeMs ?? 500;
  if (!state.stars) state.stars = [];
  return (t, dtMs) => {
    if (Math.random() < spawnChance) {
      const candidates = positions.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
      const idx = candidates[Math.floor(Math.random() * candidates.length)];
      state.stars.push({ idx, age: 0 });
    }
    state.stars.forEach((s) => { s.age += dtMs; });
    state.stars = state.stars.filter((s) => s.age < fadeMs);
    const out = positions.map(() => BLACK);
    for (const s of state.stars) {
      const k = 1 - s.age / fadeMs;
      out[s.idx] = scaleColor([255, 255, 255], k);
    }
    return out;
  };
}

function makeRetroSnake(params, positions, state) {
  const speed = params.speed ?? 6;
  const tailLen = params.tailLen ?? 8;
  const hue = params.hue ?? 120;
  const order = positions.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
  return (t) => {
    const head = Math.floor(t * speed) % order.length;
    const out = positions.map(() => BLACK);
    for (let k = 0; k < tailLen; k++) {
      const pos = (head - k + order.length * 10) % order.length;
      const idx = order[pos];
      const bright = 1 - k / tailLen;
      out[idx] = hsvToRgb(hue, 1, bright);
    }
    return out;
  };
}

function makeNeonStream(params, positions) {
  const speed = params.speed ?? 0.8;
  const width = params.width ?? 0.25;
  return (t) => {
    const center = (t * speed) % 1.6 - 0.3;
    return positions.map((p) => {
      if (!p) return BLACK;
      const d = Math.abs(p.nx - center);
      const v = Math.max(0, 1 - d / width);
      const hue = (p.nx * 120 + t * 40) % 360;
      return hsvToRgb(hue, 1, v);
    });
  };
}

function makeBlossom(params, positions) {
  const speed = params.speed ?? 0.5;
  const rings = params.rings ?? 4;
  return (t) => {
    return positions.map((p) => {
      if (!p) return BLACK;
      const dx = p.nx - 0.5;
      const dy = p.ny - 0.5;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const phase = (dist * rings * 2 - t * speed) % 1;
      const v = (Math.sin(phase * Math.PI * 2) + 1) / 2;
      const hue = (dist * 360 + t * 20) % 360;
      return hsvToRgb(hue, 1, 0.1 + 0.9 * v);
    });
  };
}

function makeOff(params, positions) {
  return () => positions.map(() => BLACK);
}

function bandAvg(bands, lo, hi) {
  let sum = 0;
  let n = 0;
  for (let i = lo; i <= hi && i < bands.length; i++) {
    sum += bands[i];
    n++;
  }
  return n > 0 ? sum / n : 0;
}

function getLevel(params, audio) {
  const bands = audio.getBands();
  switch (params.reactTo) {
    case 'bass': return Math.min(1, bandAvg(bands, 0, 2) * 1.3);
    case 'mid': return Math.min(1, bandAvg(bands, 5, 9) * 1.3);
    case 'treble': return Math.min(1, bandAvg(bands, 11, 15) * 1.3);
    case 'volume':
    case 'beat':
    default: return Math.min(1, audio.getVolume() * 9);
  }
}

function detectTransient(state, level, dtMs) {
  if (state._tAvg == null) { state._tAvg = 0.05; state._tCooldown = 0; }
  state._tCooldown = Math.max(0, state._tCooldown - dtMs);
  const fired = level > state._tAvg * 1.6 && level > 0.08 && state._tCooldown <= 0;
  state._tAvg = state._tAvg * 0.97 + level * 0.03;
  if (fired) state._tCooldown = 150;
  return fired;
}

function resolveColor(params, level, huePhase, t) {
  const mode = params.colorMode || (params.multicolor ? 'multicolor' : 'static');
  const brightness = 0.04 + 0.96 * level;
  if (mode === 'reactiveHue') {
    const hue = 230 - 230 * level;
    return hsvToRgb(hue, 1, brightness);
  }
  if (mode === 'rainbow') {
    const speed = params.rainbowSpeed ?? 90;
    const hue = (((t ?? 0) * speed + (huePhase || 0)) % 360 + 360) % 360;
    return hsvToRgb(hue, 1, brightness);
  }
  if (mode === 'multicolor') {
    return hsvToRgb(((huePhase % 360) + 360) % 360, 1, brightness);
  }
  const color = params.color || [159, 0, 194];
  return scaleColor(color, brightness);
}

function fadeLevel(age, fadeMs, direct) {
  const tt = Math.max(0, Math.min(1, age / fadeMs));
  if (direct) return 1 - tt;
  return (Math.cos(tt * Math.PI) + 1) / 2;
}

function makeAudioDance(params, positions, state, audio) {
  return (t) => {
    const level = getLevel(params, audio);
    const c = resolveColor(params, level, t * 60);
    return positions.map((p) => (p ? c : BLACK));
  };
}

function makeLightField(params, positions, state, audio) {
  return (t) => {
    const level = getLevel(params, audio);
    const speed = 0.4 + level * 1.6;
    return positions.map((p) => {
      if (!p) return BLACK;
      const phase = p.nx * 2 - t * speed;
      const wave = (Math.sin(phase * Math.PI * 2) + 1) / 2;
      const boosted = Math.min(1, wave * (0.3 + level * 1.2));
      return resolveColor(params, boosted, p.nx * 360 + t * 60);
    });
  };
}

function makeSpectrumSweep(params, positions, state, audio) {
  return (t) => {
    const bands = audio.getBands();
    return positions.map((p) => {
      if (!p) return BLACK;
      const bandIdx = Math.min(bands.length - 1, Math.floor(p.nx * bands.length));
      const v = Math.min(1, bands[bandIdx] * 1.2);
      const mode = params.colorMode || (params.multicolor ? 'multicolor' : 'static');
      if (mode === 'multicolor') {
        const hue = 130 - bandIdx * (130 / bands.length);
        return hsvToRgb(hue, 1, 0.02 + 0.98 * v);
      }
      return resolveColor(params, v, t * 60);
    });
  };
}

function makePearlRain(params, positions, state, audio) {
  const fadeMs = params.fadeMs ?? 350;
  if (!state.sparks) state.sparks = [];
  const order = positions.map((p, i) => (p ? i : -1)).filter((i) => i >= 0);
  return (t, dtMs) => {
    const level = getLevel(params, audio);
    if (detectTransient(state, level, dtMs)) {
      const idx = order[Math.floor(Math.random() * order.length)];
      state.sparks.push({ idx, age: 0, huePhase: t * 60 + Math.random() * 60 });
    }
    state.sparks.forEach((s) => { s.age += dtMs; });
    state.sparks = state.sparks.filter((s) => s.age < fadeMs);
    const out = positions.map(() => BLACK);
    for (const s of state.sparks) {
      out[s.idx] = resolveColor(params, fadeLevel(s.age, fadeMs, false), s.huePhase, t);
    }
    return out;
  };
}

function makeRipple(params, positions, state, audio) {
  if (!state.ripples) state.ripples = [];
  return (t, dtMs) => {
    const level = getLevel(params, audio);
    if (detectTransient(state, level, dtMs)) {
      state.ripples.push({ age: 0, huePhase: t * 60 + Math.random() * 60 });
    }
    state.ripples.forEach((r) => { r.age += dtMs; });
    state.ripples = state.ripples.filter((r) => r.age < 900);
    return positions.map((p) => {
      if (!p) return BLACK;
      let best = 0;
      for (const r of state.ripples) {
        const radius = (r.age / 900) * 0.9;
        const dx = p.nx - 0.5;
        const dy = p.ny - 0.5;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const ringDist = Math.abs(dist - radius);
        const v = Math.max(0, 1 - ringDist * 6) * (1 - r.age / 900);
        if (v > best) best = v;
      }
      if (best <= 0.015) return BLACK;
      return resolveColor(params, best, state.ripples.length ? state.ripples[state.ripples.length - 1].huePhase : 0);
    });
  };
}

function makeDestinyFlash(params, positions, state, audio) {
  if (!state.flash) state.flash = 0;
  if (state.huePhase == null) state.huePhase = Math.random() * 360;
  return (t, dtMs) => {
    const level = getLevel(params, audio);
    if (detectTransient(state, level, dtMs)) {
      state.flash = 1;
      state.huePhase = Math.random() * 360;
    } else {
      state.flash = Math.max(0, state.flash - dtMs / 260);
    }
    const c = resolveColor(params, state.flash, state.huePhase);
    return positions.map((p) => (p ? c : BLACK));
  };
}

function makeMountainFlow(params, positions, state, audio) {
  return (t) => {
    const level = getLevel(params, audio);
    const speed = 0.25 + level * 1.0;
    return positions.map((p) => {
      if (!p) return BLACK;
      const flow = ((p.ny - t * speed) % 1 + 1) % 1;
      const v = Math.min(1, (1 - flow) * (0.3 + level * 1.0));
      return resolveColor(params, v, p.ny * 200 + t * 40);
    });
  };
}

function makeGamer(params, positions, state, audio) {
  const targets = new Set(params.ledTargets || []);
  return (t) => {
    const level = getLevel(params, audio);
    const c = resolveColor(params, level, t * 60);
    return positions.map((p, i) => (p && targets.has(i) ? c : BLACK));
  };
}

function makeSelective(params, positions, state, audio) {
  const maxRadius = params.maxRadius ?? 0.55;
  const edgeSoft = 0.06;
  return (t) => {
    const centerIdx = params.centerLedIndex;
    const center = centerIdx != null ? positions[centerIdx] : null;
    const level = getLevel(params, audio);
    const radius = level * maxRadius;
    if (!center || radius <= 0.002) return positions.map(() => BLACK);
    const c = resolveColor(params, 1, t * 60);
    return positions.map((p) => {
      if (!p) return BLACK;
      const dx = p.nx - center.nx;
      const dy = p.ny - center.ny;
      const dist = Math.sqrt(dx * dx + dy * dy);
      if (dist > radius + edgeSoft) return BLACK;
      const v = dist <= radius ? 1 : Math.max(0, 1 - (dist - radius) / edgeSoft);
      return scaleColor(c, v);
    });
  };
}

function makeRaining(params, positions, state, audio) {
  if (!state.drops) state.drops = [];
  if (!state.columns) {
    const cols = new Map();
    positions.forEach((p, i) => {
      if (!p) return;
      const col = Math.round(p.nx * 20);
      if (!cols.has(col)) cols.set(col, []);
      cols.get(col).push(i);
    });
    state.columns = Array.from(cols.values());
  }
  return (t, dtMs) => {
    const level = getLevel(params, audio);
    const spawnChance = 0.02 + level * 0.3;
    if (Math.random() < spawnChance && state.columns.length) {
      const col = state.columns[Math.floor(Math.random() * state.columns.length)];
      const idx = col[Math.floor(Math.random() * col.length)];
      state.drops.push({ idx, age: 0, huePhase: t * 60 });
    }
    const fadeMs = 500;
    state.drops.forEach((d) => { d.age += dtMs; });
    state.drops = state.drops.filter((d) => d.age < fadeMs);
    const out = positions.map(() => BLACK);
    for (const d of state.drops) {
      out[d.idx] = resolveColor(params, 1 - d.age / fadeMs, d.huePhase);
    }
    return out;
  };
}

function makeCloudDrift(params, positions, state, audio) {
  return (t) => {
    const level = getLevel(params, audio);
    const cx = 0.5 + Math.sin(t * 0.3) * 0.35;
    const cy = 0.5 + Math.cos(t * 0.21) * 0.3;
    const radius = 0.25 + level * 0.35;
    return positions.map((p) => {
      if (!p) return BLACK;
      const dx = p.nx - cx;
      const dy = p.ny - cy;
      const dist = Math.sqrt(dx * dx + dy * dy);
      const v = Math.max(0, 1 - dist / radius);
      if (v <= 0.02) return BLACK;
      return resolveColor(params, Math.min(1, v), t * 40);
    });
  };
}

function makeLyricsWord(params, positions, state) {
  state.current = [];
  state.fading = [];
  state.currentElapsed = 0;
  state.sinceRefresh = 0;
  state.lastWordText = null;

  const fadeMs = params.fadeMs ?? 700;
  const holdGraceMs = params.holdGraceMs ?? 350;
  const stagger = params.staggerMs ?? 60;
  const map = params.letterToLed || {};

  state.pushWord = (word) => {
    if (word === state.lastWordText) {
      state.sinceRefresh = 0;
      return;
    }
    state.fading.push(...state.current.map((l) => ({ ...l, fadeAge: 0 })));
    const letters = word.toUpperCase().split('').filter((ch) => map[ch] != null);
    state.current = letters
      .map((ch, i) => ({ ledIndex: map[ch], appearAt: i * stagger, huePhase: Math.random() * 360 }))
      .filter((l) => l.ledIndex != null);
    state.currentElapsed = 0;
    state.sinceRefresh = 0;
    state.lastWordText = word;
  };

  return (t, dtMs) => {
    state.currentElapsed += dtMs;
    state.sinceRefresh += dtMs;
    if (state.current.length && state.sinceRefresh > holdGraceMs) {
      state.fading.push(...state.current.map((l) => ({ ...l, fadeAge: 0 })));
      state.current = [];
      state.lastWordText = null;
    }

    state.fading.forEach((l) => { l.fadeAge += dtMs; });
    state.fading = state.fading.filter((l) => l.fadeAge < fadeMs);

    const out = positions.map(() => BLACK);
    for (const l of state.current) {
      if (state.currentElapsed < l.appearAt) continue;
      out[l.ledIndex] = resolveColor(params, 1, l.huePhase, t);
    }
    for (const l of state.fading) {
      const v = fadeLevel(l.fadeAge, fadeMs, params.directFade);
      out[l.ledIndex] = resolveColor(params, v, l.huePhase, t);
    }
    return out;
  };
}

function makeKeyTrail(params, positions, state) {
  state.active = [];
  const fadeMs = params.fadeMs ?? 1200;
  const vkToLed = params.vkToLed || {};

  state.pushKey = (vk) => {
    const ledIndex = vkToLed[vk];
    if (ledIndex == null) return;
    const existing = state.active.find((a) => a.ledIndex === ledIndex);
    if (existing) {
      existing.age = 0;
      return;
    }
    state.active.push({ ledIndex, age: 0, huePhase: Math.random() * 360 });
  };

  return (t, dtMs) => {
    state.active.forEach((a) => { a.age += dtMs; });
    state.active = state.active.filter((a) => a.age < fadeMs);
    const out = positions.map(() => BLACK);
    for (const a of state.active) {
      out[a.ledIndex] = resolveColor(params, fadeLevel(a.age, fadeMs, params.directFade), a.huePhase, t);
    }
    return out;
  };
}

function makeKeyRipple(params, positions, state) {
  state.waves = [];
  const fadeMs = params.fadeMs ?? 900;
  const vkToLed = params.vkToLed || {};

  state.pushKey = (vk) => {
    const ledIndex = vkToLed[vk];
    const p = ledIndex != null ? positions[ledIndex] : null;
    if (!p) return;
    state.waves.push({ cx: p.nx, cy: p.ny, age: 0, huePhase: Math.random() * 360 });
  };

  return (t, dtMs) => {
    state.waves.forEach((w) => { w.age += dtMs; });
    state.waves = state.waves.filter((w) => w.age < fadeMs);
    return positions.map((p) => {
      if (!p) return BLACK;
      let best = 0;
      let bestHue = 0;
      for (const w of state.waves) {
        const radius = (w.age / fadeMs) * 1.3;
        const dx = p.nx - w.cx;
        const dy = p.ny - w.cy;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const ringDist = Math.abs(dist - radius);
        const envelope = fadeLevel(w.age, fadeMs, params.directFade);
        const v = Math.max(0, 1 - ringDist * 5) * envelope;
        if (v > best) {
          best = v;
          bestHue = w.huePhase;
        }
      }
      if (best <= 0) return BLACK;
      return resolveColor(params, best, bestHue, t);
    });
  };
}

function makeKeyRow(params, positions, state) {
  state.waves = [];
  const fadeMs = params.fadeMs ?? 900;
  const spreadSpeed = params.spreadSpeed ?? 3;
  const vkToLed = params.vkToLed || {};
  const rowOf = params.rowOf || {};
  const maxAge = fadeMs + (1 / spreadSpeed) * 1000;

  state.pushKey = (vk) => {
    const ledIndex = vkToLed[vk];
    if (ledIndex == null) return;
    const row = rowOf[ledIndex];
    const p = positions[ledIndex];
    if (row == null || !p) return;
    const existing = state.waves.find((w) => w.row === row);
    if (existing) {
      existing.age = 0;
      existing.originNx = p.nx;
      return;
    }
    state.waves.push({ row, originNx: p.nx, age: 0, huePhase: Math.random() * 360 });
  };

  return (t, dtMs) => {
    state.waves.forEach((w) => { w.age += dtMs; });
    state.waves = state.waves.filter((w) => w.age < maxAge);
    const out = positions.map(() => BLACK);
    positions.forEach((p, i) => {
      if (!p) return;
      const row = rowOf[i];
      const wave = state.waves.find((w) => w.row === row);
      if (!wave) return;
      const dist = Math.abs(p.nx - wave.originNx);
      const arriveMs = (dist / spreadSpeed) * 1000;
      const localAge = wave.age - arriveMs;
      if (localAge < 0) return;
      const level = fadeLevel(localAge, fadeMs, params.directFade);
      if (level <= 0) return;
      out[i] = resolveColor(params, level, wave.huePhase, t);
    });
    return out;
  };
}

function makeDiagonalSlash(params, positions) {
  const speed = params.speed ?? 0.8;
  const width = params.width ?? 0.18;
  return (t) => {
    const band = ((t * speed) % 1.6) - 0.3;
    return positions.map((p) => {
      if (!p) return BLACK;
      const d = (p.nx + p.ny) / 2;
      const dist = Math.abs(d - band);
      const v = Math.max(0, 1 - dist / width);
      if (v <= 0) return BLACK;
      return resolveColor(params, v, t * 60, t);
    });
  };
}

function makeGameName(params, positions, state) {
  state.current = [];
  state.fading = [];
  state.currentElapsed = 0;
  state.lastWordText = null;

  const fadeMs = params.fadeMs ?? 600;
  const stagger = params.staggerMs ?? 40;
  const map = params.letterToLed || {};

  state.pushWord = (word) => {
    if (word === state.lastWordText) return;
    state.fading.push(...state.current.map((l) => ({ ...l, fadeAge: 0 })));
    if (!word) {
      state.current = [];
      state.lastWordText = null;
      return;
    }
    const letters = word.toUpperCase().split('').filter((ch) => map[ch] != null);
    state.current = letters
      .map((ch, i) => ({ ledIndex: map[ch], appearAt: i * stagger, huePhase: Math.random() * 360 }))
      .filter((l) => l.ledIndex != null);
    state.currentElapsed = 0;
    state.lastWordText = word;
  };

  return (t, dtMs) => {
    state.currentElapsed += dtMs;
    state.fading.forEach((l) => { l.fadeAge += dtMs; });
    state.fading = state.fading.filter((l) => l.fadeAge < fadeMs);

    const out = positions.map(() => BLACK);
    for (const l of state.current) {
      if (state.currentElapsed < l.appearAt) continue;
      out[l.ledIndex] = resolveColor(params, 1, l.huePhase, t);
    }
    for (const l of state.fading) {
      const v = fadeLevel(l.fadeAge, fadeMs, params.directFade);
      out[l.ledIndex] = resolveColor(params, v, l.huePhase, t);
    }
    return out;
  };
}

function applyIntensityReactive(colors, params, audio) {
  const level = Math.max(0.12, getLevel(params, audio));
  const hueShift = level * 70;
  return colors.map((c) => {
    if (!c || (c[0] === 0 && c[1] === 0 && c[2] === 0)) return c;
    const hue = (rgbToHue(c) + hueShift) % 360;
    const brightness = 0.25 + 0.75 * level;
    return scaleColor(hsvToRgb(hue, 1, 1), brightness);
  });
}

const EFFECT_FACTORIES = {
  off: makeOff,
  lyricsWord: makeLyricsWord,
  static: makeStatic,
  staticPerKey: makeStaticPerKey,
  breathing: makeBreathing,
  colorCycle: makeColorCycle,
  colorWheel: makeColorWheel,
  sinewave: makeSinewave,
  colorWindmill: makeColorWindmill,
  colorWaterfall: makeColorWaterfall,
  raindrops: makeRaindrops,
  twinklingStars: makeTwinklingStars,
  retroSnake: makeRetroSnake,
  neonStream: makeNeonStream,
  blossom: makeBlossom,
  keyTrail: makeKeyTrail,
  keyRipple: makeKeyRipple,
  keyRow: makeKeyRow,
  diagonalSlash: makeDiagonalSlash,
  gameName: makeGameName,
};

const KEY_TRIGGERED_EFFECTS = new Set(['keyTrail', 'keyRipple', 'keyRow']);

const AUDIO_EFFECT_FACTORIES = {
  audioDance: makeAudioDance,
  destinyFlash: makeDestinyFlash,
  lightField: makeLightField,
  ripple: makeRipple,
  pearlRain: makePearlRain,
  cloudDrift: makeCloudDrift,
  mountainFlow: makeMountainFlow,
  raining: makeRaining,
  spectrumSweep: makeSpectrumSweep,
  gamer: makeGamer,
  selective: makeSelective,
};

class LightEngine {
  constructor(device, positions) {
    this.device = device;
    this.positions = positions;
    this.timer = null;
    this.startTime = Date.now();
    this.lastTick = Date.now();
    this.effectName = 'off';
    this.effectParams = {};
    this.effectState = {};
    this.tickFn = makeOff({}, positions);
    this.audio = new AudioCapture(AUDIO_BANDS);
    this.audioError = null;
  }

  setEffect(name, params = {}) {
    const isAudio = !!AUDIO_EFFECT_FACTORIES[name];
    const factory = isAudio ? AUDIO_EFFECT_FACTORIES[name] : EFFECT_FACTORIES[name];
    if (!factory) throw new Error(`unknown effect: ${name}`);

    const needsAudio = isAudio || !!params.intensityReactive;

    if (needsAudio) {
      const wantDeviceId = params.audioDeviceId || '';
      if (!this.audio.isRunning() || this.audio.requestedDeviceId !== wantDeviceId) {
        try {
          this.audio.start(wantDeviceId);
          this.audioError = null;
        } catch (e) {
          this.audioError = e.message;
          throw e;
        }
      }
    } else if (this.audio.isRunning()) {
      this.audio.stop();
    }

    this.effectName = name;
    this.effectParams = params;
    this.effectState = {};
    this.tickFn = factory(params, this.positions, this.effectState, this.audio);
  }

  listAudioEffects() {
    return Object.keys(AUDIO_EFFECT_FACTORIES);
  }

  getAudioStatus() {
    return { running: this.audio.isRunning(), device: this.audio.deviceName, error: this.audioError || this.audio.lastError };
  }

  listAudioDevices() {
    try {
      return this.audio.listDevices();
    } catch (e) {
      return [];
    }
  }

  getAudioDebug() {
    const bands = this.audio.getBands();
    return {
      volume: this.audio.getVolume(),
      bass: bandAvg(bands, 0, 2),
      mid: bandAvg(bands, 5, 9),
      treble: bandAvg(bands, 11, 15),
    };
  }

  updateParams(params) {
    this.setEffect(this.effectName, { ...this.effectParams, ...params });
  }

  pushLyricWord(text) {
    if (this.effectName === 'lyricsWord' && this.effectState && this.effectState.pushWord) {
      this.effectState.pushWord(text);
    }
  }

  pushGameWord(text) {
    if (this.effectName === 'gameName' && this.effectState && this.effectState.pushWord) {
      this.effectState.pushWord(text);
    }
  }

  pushKeyDown(vk) {
    if (KEY_TRIGGERED_EFFECTS.has(this.effectName) && this.effectState && this.effectState.pushKey) {
      this.effectState.pushKey(vk);
    }
  }

  start(fps = 30, onFrame = null) {
    this.stop();
    this.onFrame = onFrame;
    this.startTime = Date.now();
    this.lastTick = Date.now();
    this.timer = setInterval(() => {
      const now = Date.now();
      const dtMs = now - this.lastTick;
      this.lastTick = now;
      const t = (now - this.startTime) / 1000;
      let colors = this.tickFn(t, dtMs);
      if (this.effectParams.intensityReactive && this.audio.isRunning()) {
        colors = applyIntensityReactive(colors, this.effectParams, this.audio);
      }
      if (this.device.isConnected()) {
        try {
          this.device.setLiveFrame(colors);
        } catch (e) {}
      }
      if (this.onFrame) this.onFrame(colors);
    }, Math.round(1000 / fps));
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  listEffects() {
    return Object.keys(EFFECT_FACTORIES);
  }
}

module.exports = { LightEngine, EFFECT_FACTORIES };
