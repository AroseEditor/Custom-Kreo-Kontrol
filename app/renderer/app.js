import { LiquidGlass } from '../node_modules/apple-liquid-glass-webgl/src/index.js';

const VK_NAMES = {
  0x08: 'Backspace', 0x09: 'Tab', 0x0d: 'Enter', 0x14: 'CapsLock', 0x1b: 'Escape',
  0x20: 'Space', 0x21: 'PageUp', 0x22: 'PageDown', 0x23: 'End', 0x24: 'Home',
  0x25: 'Left', 0x26: 'Up', 0x27: 'Right', 0x28: 'Down', 0x2e: 'Delete',
  0x5b: 'LWin', 0xa0: 'LShift', 0xa1: 'RShift', 0xa2: 'LCtrl', 0xa3: 'RCtrl',
  0xa4: 'LAlt', 0xa5: 'RAlt', 0xfa: 'Fn',
  0xba: ';', 0xbb: '=', 0xbc: ',', 0xbd: '-', 0xbe: '.', 0xbf: '/',
  0xc0: '`', 0xdb: '[', 0xdc: '\\', 0xdd: ']', 0xde: "'",
};
for (let i = 0; i < 26; i++) VK_NAMES[0x41 + i] = String.fromCharCode(65 + i);
for (let i = 0; i < 10; i++) VK_NAMES[0x30 + i] = String(i);
for (let i = 1; i <= 12; i++) VK_NAMES[0x6f + i] = `F${i}`;

function vkName(vk) { return VK_NAMES[vk] ?? `0x${vk.toString(16)}`; }

const bgCanvas = document.getElementById('bg-canvas');
let glassInstances = [];

function initGlass() {
  const cards = document.querySelectorAll('.glass-card');
  glassInstances.forEach((g) => g.destroy());
  glassInstances = [];
  cards.forEach((card) => {
    try {
      const g = new LiquidGlass(card, { tint: '#ffffff10', frost: 0.12, dispersion: 1.6 });
      glassInstances.push(g);
    } catch (e) {}
  });
}

function setupNav() {
  const buttons = document.querySelectorAll('.nav-btn');
  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.page').forEach((p) => p.classList.remove('active'));
      document.getElementById(`page-${btn.dataset.page}`).classList.add('active');
      setTimeout(initGlass, 30);
    });
  });
}

async function refreshDeviceStatus() {
  const status = await window.kreo.deviceStatus();
  const pill = document.getElementById('device-pill');
  pill.textContent = status.connected ? `${status.model} — connected` : 'keyboard not found';
  pill.className = `device-pill ${status.connected ? 'connected' : 'disconnected'}`;
  document.getElementById('info-model').textContent = status.model;
  document.getElementById('info-fw').textContent = status.firmware;
  document.getElementById('info-sw').textContent = status.software;
}

async function setupGlobalPage() {
  const settings = await window.kreo.getSettings();
  const autorunToggle = document.getElementById('autorun-toggle');
  autorunToggle.checked = settings.autorun;
  autorunToggle.addEventListener('change', () => window.kreo.setAutorun(autorunToggle.checked));

  document.querySelectorAll('input[name="exit"]').forEach((r) => {
    r.checked = r.value === settings.exitBehavior;
    r.addEventListener('change', () => { if (r.checked) window.kreo.setExitBehavior(r.value); });
  });

  const tapToggle = document.getElementById('tap-toggle');
  tapToggle.checked = settings.tap.enabled;
  tapToggle.addEventListener('change', () => window.kreo.setSetting('tap.enabled', tapToggle.checked));

  const tapSlider = document.getElementById('tap-sensitivity');
  const tapVal = document.getElementById('tap-sensitivity-val');
  tapSlider.value = settings.tap.sensitivityMs;
  tapVal.textContent = `${settings.tap.sensitivityMs} ms`;
  tapSlider.addEventListener('input', () => {
    tapVal.textContent = `${tapSlider.value} ms`;
    window.kreo.setSetting('tap.sensitivityMs', Number(tapSlider.value));
  });

  document.getElementById('btn-reset').addEventListener('click', async () => {
    await window.kreo.setSetting('light', { effect: 'static', params: { color: [159, 0, 194] } });
    await window.kreo.setSetting('profiles.list', [{ id: 'profile1', name: 'Profile1', remap: {}, macros: [] }]);
    alert('Local app settings reset.');
  });
}

const SVG_NS = 'http://www.w3.org/2000/svg';

function layoutKeyboard(container, profile, onClick) {
  container.innerHTML = '';
  let maxX = 0, maxY = 0;
  for (const k of Object.values(profile.keys)) {
    maxX = Math.max(maxX, k.x2);
    maxY = Math.max(maxY, k.y2);
  }
  const pad = 14;
  const svg = document.createElementNS(SVG_NS, 'svg');
  svg.setAttribute('viewBox', `0 0 ${maxX + pad * 2} ${maxY + pad * 2}`);

  const plate = document.createElementNS(SVG_NS, 'rect');
  plate.setAttribute('class', 'kb-plate');
  plate.setAttribute('x', 0);
  plate.setAttribute('y', 0);
  plate.setAttribute('width', maxX + pad * 2);
  plate.setAttribute('height', maxY + pad * 2);
  plate.setAttribute('rx', 10);
  svg.appendChild(plate);

  const keyEls = {};
  for (const [id, k] of Object.entries(profile.keys)) {
    if (k.x2 === 0 && k.y2 === 0) continue;
    const w = k.x2 - k.x1 - 3;
    const h = k.y2 - k.y1 - 3;
    const g = document.createElementNS(SVG_NS, 'g');
    g.setAttribute('class', 'kb-key-group');
    g.dataset.keyId = id;

    const rect = document.createElementNS(SVG_NS, 'rect');
    rect.setAttribute('class', 'kb-key-rect');
    rect.setAttribute('x', pad + k.x1 + 1.5);
    rect.setAttribute('y', pad + k.y1 + 1.5);
    rect.setAttribute('width', Math.max(w, 2));
    rect.setAttribute('height', Math.max(h, 2));
    rect.setAttribute('rx', 4);
    g.appendChild(rect);

    const label = document.createElementNS(SVG_NS, 'text');
    label.setAttribute('class', 'kb-key-label');
    label.setAttribute('x', pad + k.x1 + w / 2 + 1.5);
    label.setAttribute('y', pad + k.y1 + h / 2 + 1.5);
    label.textContent = k.name ?? '';
    g.appendChild(label);

    if (onClick) g.addEventListener('click', () => onClick(id, k, g));
    svg.appendChild(g);
    keyEls[id] = g;
  }
  container.appendChild(svg);
  return keyEls;
}

async function setupKeysPage(profile) {
  const settings = await window.kreo.getSettings();
  const profileState = settings.profiles.list.find((p) => p.id === settings.profiles.activeId);
  let selectedKeyId = null;

  const select = document.getElementById('remap-select');
  select.innerHTML = '';
  Object.entries(VK_NAMES).forEach(([vk, name]) => {
    const opt = document.createElement('option');
    opt.value = vk;
    opt.textContent = name;
    select.appendChild(opt);
  });

  function applyRemapHighlight(keyEls) {
    Object.entries(profileState.remap || {}).forEach(([id, _toVk]) => {
      if (keyEls[id]) keyEls[id].classList.add('remapped');
    });
  }

  const container = document.getElementById('keyboard-vis');
  const keyEls = layoutKeyboard(container, profile, (id, k, el) => {
    if (k.vk == null) return;
    Object.values(keyEls).forEach((e) => e.classList.remove('selected'));
    el.classList.add('selected');
    selectedKeyId = id;
    document.getElementById('remap-picker').style.display = 'flex';
    document.getElementById('remap-picker-label').textContent = `${k.name} →`;
    const existing = profileState.remap[id];
    select.value = existing != null ? String(existing) : String(k.vk);
  });
  applyRemapHighlight(keyEls);

  document.getElementById('remap-set').addEventListener('click', async () => {
    if (!selectedKeyId) return;
    profileState.remap[selectedKeyId] = Number(select.value);
    await window.kreo.setSetting('profiles.list', settings.profiles.list);
    keyEls[selectedKeyId].classList.add('remapped');
  });

  document.getElementById('remap-clear-one').addEventListener('click', async () => {
    if (!selectedKeyId) return;
    delete profileState.remap[selectedKeyId];
    await window.kreo.setSetting('profiles.list', settings.profiles.list);
    keyEls[selectedKeyId].classList.remove('remapped');
  });

  document.getElementById('remap-apply').addEventListener('click', async () => {
    const pairs = Object.entries(profileState.remap).map(([id, toVk]) => {
      const fromVk = profile.keys[id].vk;
      return [fromVk, toVk];
    });
    document.getElementById('remap-apply').textContent = 'Applying (check for a UAC prompt)…';
    try {
      await window.kreo.applyRemap(pairs);
      document.getElementById('remap-apply').textContent = 'Applied — sign out to take effect';
    } catch (e) {
      document.getElementById('remap-apply').textContent = 'Failed — see console';
      console.error(e);
    }
  });

  document.getElementById('remap-clear-all').addEventListener('click', async () => {
    profileState.remap = {};
    await window.kreo.setSetting('profiles.list', settings.profiles.list);
    Object.values(keyEls).forEach((e) => e.classList.remove('remapped'));
    await window.kreo.clearRemap();
  });

  document.querySelectorAll('.layer-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.layer-tab').forEach((t) => t.classList.remove('active'));
      tab.classList.add('active');
    });
  });
}

const AUDIO_EFFECT_LABELS = {
  audioDance: 'Audio Dance',
  destinyFlash: 'Destiny',
  lightField: 'Light Field Change',
  ripple: 'Blooming',
  pearlRain: 'Pearl Falling Jade',
  cloudDrift: 'Cloud Follow the Wind',
  mountainFlow: 'Mountains and Flowing',
  raining: 'Raining',
  spectrumSweep: 'Spectrum Sweep',
  gamer: 'Gamer',
  selective: 'Selective',
};

const GAMER_KEY_NAMES = ['W', 'A', 'S', 'D', 'Space', 'Up', 'Down', 'Left', 'Right'];

const REACT_TO_LABELS = {
  volume: 'Overall Volume',
  bass: 'Bass',
  mid: 'Vocal / Mids',
  treble: 'Treble',
};

const COLOR_MODE_LABELS = {
  static: 'Static color',
  multicolor: 'Random (multicolor)',
  rainbow: 'Rainbow (cycling)',
  reactiveHue: 'Reacts with intensity',
};

let liveLightKeyEls = null;
let liveLightLedToId = null;

function installLightFrameMirror() {
  window.kreo.onLightFrame((colors) => {
    if (!liveLightKeyEls || !liveLightLedToId) return;
    if (!document.getElementById('page-light').classList.contains('active')) return;
    colors.forEach((c, ledIndex) => {
      const id = liveLightLedToId[ledIndex];
      if (!id) return;
      const g = liveLightKeyEls[id];
      if (!g) return;
      g.querySelector('.kb-key-rect').style.fill = `rgb(${c[0]},${c[1]},${c[2]})`;
    });
  });
}

const EFFECT_LABELS = {
  off: 'Off',
  static: 'Static',
  staticPerKey: 'Static Per Key',
  breathing: 'Breathing',
  colorCycle: 'Color Cycle',
  colorWheel: 'Color Wheel',
  sinewave: 'Sinewave',
  colorWindmill: 'Color Windmill',
  colorWaterfall: 'Color Waterfall',
  raindrops: 'Raindrops',
  twinklingStars: 'Twinkling Stars',
  retroSnake: 'Retro Snake',
  neonStream: 'Neon Stream',
  blossom: 'Blossom',
  keyTrail: 'Key Trail',
  keyRipple: 'Key Ripple',
  keyRow: 'Key Row',
  diagonalSlash: 'Diagonal Slash',
  gameName: 'Current Game Name',
};

const FADE_EFFECTS = new Set(['keyTrail', 'keyRipple', 'keyRow']);
const SPEED_CONFIG = {
  colorCycle: { min: 5, max: 150, step: 1, default: 40 },
  colorWheel: { min: 2, max: 60, step: 1, default: 15 },
  sinewave: { min: 0.2, max: 8, step: 0.1, default: 2 },
  colorWindmill: { min: 10, max: 200, step: 1, default: 60 },
  colorWaterfall: { min: 0.1, max: 2, step: 0.05, default: 0.6 },
  diagonalSlash: { min: 0.1, max: 3, step: 0.05, default: 0.8 },
  retroSnake: { min: 1, max: 30, step: 1, default: 6 },
  neonStream: { min: 0.1, max: 3, step: 0.05, default: 0.8 },
  blossom: { min: 0.05, max: 3, step: 0.05, default: 0.5 },
};
const BREATHING_SPEED_CONFIG = { min: 0.1, max: 5, step: 0.1, default: 1.2 };
const SPAWN_CONFIG = {
  raindrops: { min: 0.02, max: 0.4, step: 0.01, default: 0.08 },
  twinklingStars: { min: 0.02, max: 0.5, step: 0.01, default: 0.12 },
};

function appendColorModeRow(container, defaultVal, onChange) {
  const row = document.createElement('div');
  row.className = 'slider-row';
  const label = document.createElement('span');
  label.textContent = 'Color: ';
  const select = document.createElement('select');
  select.id = 'light-colormode';
  Object.entries(COLOR_MODE_LABELS).forEach(([val, text]) => {
    const opt = document.createElement('option');
    opt.value = val;
    opt.textContent = text;
    if (val === defaultVal) opt.selected = true;
    select.appendChild(opt);
  });
  row.appendChild(label);
  row.appendChild(select);
  container.appendChild(row);
  select.addEventListener('change', onChange);
  return select;
}

function appendSpeedRow(container, labelText, cfg, onChange) {
  const row = document.createElement('div');
  row.className = 'slider-row';
  const label = document.createElement('span');
  label.textContent = labelText;
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = 'light-speed';
  slider.min = cfg.min;
  slider.max = cfg.max;
  slider.step = cfg.step ?? 1;
  slider.value = cfg.default;
  const val = document.createElement('b');
  val.textContent = `${slider.value}`;
  slider.addEventListener('input', async () => {
    val.textContent = `${slider.value}`;
    await onChange();
  });
  row.appendChild(label);
  row.appendChild(slider);
  row.appendChild(val);
  container.appendChild(row);
  return slider;
}

function rgbToHex([r, g, b]) {
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

async function setupLightPage(profile) {
  const settings = await window.kreo.getSettings();
  const list = document.getElementById('effect-list');
  const audioList = document.getElementById('audio-effect-list');
  const audioStatusEl = document.getElementById('audio-status');
  const effects = await window.kreo.listEffects();
  const audioEffects = await window.kreo.listAudioEffects();
  const keyEls = layoutKeyboard(document.getElementById('keyboard-vis-light'), profile, (id, k) => {
    onLightKeyClick(id, k);
  });

  liveLightKeyEls = keyEls;
  liveLightLedToId = {};
  Object.entries(profile.keys).forEach(([id, k]) => {
    if (k.ledIndex != null) liveLightLedToId[k.ledIndex] = id;
  });

  let currentEffect = settings.light.effect;
  let perKeyColors = { ...(settings.light.params.colors || {}) };
  let multicolor = Object.keys(perKeyColors).length > 0;
  let selectedKeyLed = null;

  function allChips() {
    return [...document.querySelectorAll('#effect-list .effect-chip'), ...document.querySelectorAll('#audio-effect-list .effect-chip')];
  }

  list.innerHTML = '';
  effects.forEach((name) => {
    const chip = document.createElement('button');
    chip.className = `effect-chip ${currentEffect === name ? 'active' : ''}`;
    chip.textContent = EFFECT_LABELS[name] ?? name;
    chip.addEventListener('click', async () => {
      allChips().forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      currentEffect = name;
      audioStatusEl.textContent = '';
      document.getElementById('audio-controls').innerHTML = '';
      renderControls();
      await applyCurrentEffect();
    });
    list.appendChild(chip);
  });

  const deviceSelect = document.getElementById('audio-device-select');
  const audioDevices = await window.kreo.listAudioDevices();
  let selectedAudioDeviceId = settings.light.params.audioDeviceId || '';
  deviceSelect.innerHTML = '';
  const defaultOpt = document.createElement('option');
  defaultOpt.value = '';
  defaultOpt.textContent = 'System default';
  deviceSelect.appendChild(defaultOpt);
  audioDevices.forEach((d) => {
    const opt = document.createElement('option');
    opt.value = d.id;
    opt.textContent = d.isDefault ? `${d.name} (default)` : d.name;
    deviceSelect.appendChild(opt);
  });
  deviceSelect.value = selectedAudioDeviceId;
  deviceSelect.addEventListener('change', async () => {
    selectedAudioDeviceId = deviceSelect.value;
    if (AUDIO_EFFECT_LABELS[currentEffect]) {
      const result = await window.kreo.setLightEffect(currentEffect, { audioDeviceId: selectedAudioDeviceId });
      await refreshAudioStatus();
      if (!result.ok) {
        audioStatusEl.textContent = result.error;
        audioStatusEl.className = 'audio-status error';
      }
    }
  });

  const audioControls = document.getElementById('audio-controls');
  const audioPresetState = {};
  const gamerLedTargets = Object.values(profile.keys)
    .filter((k) => GAMER_KEY_NAMES.includes(k.name))
    .map((k) => k.ledIndex)
    .filter((i) => i != null);
  audioEffects.forEach((name) => {
    const saved = name === settings.light.effect ? settings.light.params : {};
    audioPresetState[name] = {
      reactTo: saved.reactTo || 'volume',
      colorMode: saved.colorMode || 'multicolor',
      colorHex: saved.colorHex || '#9f00c2',
      centerLedIndex: saved.centerLedIndex ?? null,
      centerKeyLabel: saved.centerKeyLabel || '',
    };
  });

  async function applyAudioPreset(name) {
    const st = audioPresetState[name];
    const extra = {};
    if (name === 'gamer') extra.ledTargets = gamerLedTargets;
    if (name === 'selective') {
      extra.centerLedIndex = st.centerLedIndex;
      extra.centerKeyLabel = st.centerKeyLabel;
    }
    const result = await window.kreo.setLightEffect(name, {
      audioDeviceId: selectedAudioDeviceId,
      reactTo: st.reactTo,
      colorMode: st.colorMode,
      colorHex: st.colorHex,
      ...extra,
    });
    await refreshAudioStatus();
    if (!result.ok) {
      audioStatusEl.textContent = result.error;
      audioStatusEl.className = 'audio-status error';
    }
    return result;
  }

  function renderAudioControls() {
    audioControls.innerHTML = '';
    if (!AUDIO_EFFECT_LABELS[currentEffect]) return;
    const st = audioPresetState[currentEffect];

    const reactRow = document.createElement('div');
    reactRow.className = 'slider-row';
    const reactLabel = document.createElement('span');
    reactLabel.textContent = 'Reacts to: ';
    const reactSelect = document.createElement('select');
    Object.entries(REACT_TO_LABELS).forEach(([val, label]) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      if (val === st.reactTo) opt.selected = true;
      reactSelect.appendChild(opt);
    });
    reactRow.appendChild(reactLabel);
    reactRow.appendChild(reactSelect);
    audioControls.appendChild(reactRow);

    const colorModeRow = document.createElement('div');
    colorModeRow.className = 'slider-row';
    const colorModeLabel = document.createElement('span');
    colorModeLabel.textContent = 'Color: ';
    const colorModeSelect = document.createElement('select');
    Object.entries(COLOR_MODE_LABELS).forEach(([val, label]) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      if (val === st.colorMode) opt.selected = true;
      colorModeSelect.appendChild(opt);
    });
    colorModeRow.appendChild(colorModeLabel);
    colorModeRow.appendChild(colorModeSelect);
    audioControls.appendChild(colorModeRow);

    const colorRow = document.createElement('label');
    colorRow.textContent = 'Pick color: ';
    colorRow.style.display = st.colorMode === 'static' ? '' : 'none';
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.value = st.colorHex;
    colorRow.appendChild(colorInput);
    audioControls.appendChild(colorRow);

    reactSelect.addEventListener('change', async () => {
      st.reactTo = reactSelect.value;
      await applyAudioPreset(currentEffect);
    });
    colorModeSelect.addEventListener('change', async () => {
      st.colorMode = colorModeSelect.value;
      colorRow.style.display = st.colorMode === 'static' ? '' : 'none';
      await applyAudioPreset(currentEffect);
    });
    colorInput.addEventListener('input', async () => {
      st.colorHex = colorInput.value;
      await applyAudioPreset(currentEffect);
    });

    if (currentEffect === 'selective') {
      const hint = document.createElement('p');
      hint.className = 'hint';
      hint.textContent = st.centerLedIndex != null
        ? `Circle centered on: ${st.centerKeyLabel}. Click another key on the keyboard above to move it.`
        : 'Click a key on the keyboard above to center the circle on it.';
      audioControls.appendChild(hint);
    }
  }

  audioList.innerHTML = '';
  audioEffects.forEach((name) => {
    const chip = document.createElement('button');
    chip.className = `effect-chip ${currentEffect === name ? 'active' : ''}`;
    chip.textContent = AUDIO_EFFECT_LABELS[name] ?? name;
    chip.addEventListener('click', async () => {
      allChips().forEach((c) => c.classList.remove('active'));
      chip.classList.add('active');
      currentEffect = name;
      document.getElementById('light-controls').innerHTML = '';
      setKeyboardPreview(false);
      renderAudioControls();
      const result = await applyAudioPreset(name);
      if (!result.ok) chip.classList.remove('active');
    });
    audioList.appendChild(chip);
  });

  if (AUDIO_EFFECT_LABELS[currentEffect]) renderAudioControls();
  if (currentEffect === 'selective' && audioPresetState.selective.centerLedIndex != null) {
    const match = Object.entries(profile.keys).find(([, k]) => k.ledIndex === audioPresetState.selective.centerLedIndex);
    if (match && keyEls[match[0]]) keyEls[match[0]].classList.add('selected');
  }

  async function refreshAudioStatus() {
    const status = await window.kreo.getAudioStatus();
    if (status.running) {
      audioStatusEl.textContent = `Listening on: ${status.device}`;
      audioStatusEl.className = 'audio-status ok';
    } else if (status.error) {
      audioStatusEl.textContent = status.error;
      audioStatusEl.className = 'audio-status error';
    } else {
      audioStatusEl.textContent = '';
    }
  }

  const audioDebugEl = document.getElementById('audio-debug');
  setInterval(async () => {
    if (!AUDIO_EFFECT_LABELS[currentEffect]) { audioDebugEl.textContent = ''; return; }
    if (!document.getElementById('page-light').classList.contains('active')) return;
    const d = await window.kreo.getAudioDebug();
    audioDebugEl.textContent = `volume ${d.volume.toFixed(3)} | bass ${d.bass.toFixed(2)} | mid ${d.mid.toFixed(2)} | treble ${d.treble.toFixed(2)}`;
  }, 250);

  const controls = document.getElementById('light-controls');

  function setKeyboardPreview(active) {
    Object.entries(keyEls).forEach(([id, g]) => {
      const k = profile.keys[id];
      const rect = g.querySelector('.kb-key-rect');
      if (!active) {
        rect.style.fill = '';
        return;
      }
      const c = perKeyColors[k.ledIndex];
      rect.style.fill = c ? rgbToHex(c) : '#f3f0f5';
    });
  }

  async function onLightKeyClick(id, k) {
    if (currentEffect === 'selective') {
      if (k.ledIndex == null) return;
      const st = audioPresetState.selective;
      st.centerLedIndex = k.ledIndex;
      st.centerKeyLabel = k.name || `key ${k.ledIndex}`;
      Object.values(keyEls).forEach((g) => g.classList.remove('selected'));
      keyEls[id].classList.add('selected');
      renderAudioControls();
      await applyAudioPreset('selective');
      return;
    }
    if (currentEffect !== 'staticPerKey') return;
    if (!multicolor) {
      multicolor = true;
      renderControls();
      await applyCurrentEffect();
    }
    Object.values(keyEls).forEach((g) => g.classList.remove('selected'));
    keyEls[id].classList.add('selected');
    selectedKeyLed = k.ledIndex;
    const picker = controls.querySelector('#light-color-key');
    if (picker) {
      const existing = perKeyColors[k.ledIndex];
      picker.value = existing ? rgbToHex(existing) : '#ffffff';
    }
  }

  let intensityReactive = settings.light.params.intensityReactive || false;
  let intensityReactTo = settings.light.params.reactTo || 'volume';

  function withIntensity(p) {
    return { ...p, intensityReactive, reactTo: intensityReactTo, audioDeviceId: selectedAudioDeviceId };
  }

  async function applyCurrentEffect() {
    if (currentEffect === 'static' || currentEffect === 'breathing') {
      setKeyboardPreview(false);
      const extra = { colorHex: controls.querySelector('#light-color')?.value ?? '#9f00c2' };
      if (currentEffect === 'breathing') {
        extra.speed = Number(controls.querySelector('#light-speed')?.value ?? BREATHING_SPEED_CONFIG.default);
      }
      await window.kreo.setLightEffect(currentEffect, withIntensity(extra));
    } else if (currentEffect === 'staticPerKey') {
      if (!multicolor) {
        setKeyboardPreview(false);
        const hex = controls.querySelector('#light-color-single')?.value ?? '#9f00c2';
        await window.kreo.setLightEffect('static', withIntensity({ colorHex: hex }));
      } else {
        setKeyboardPreview(true);
        await window.kreo.setLightEffect('staticPerKey', withIntensity({
          colors: perKeyColors,
          fallbackColor: [255, 255, 255],
        }));
      }
    } else if (FADE_EFFECTS.has(currentEffect)) {
      setKeyboardPreview(false);
      const extra = {
        colorHex: controls.querySelector('#light-color')?.value ?? '#9f00c2',
        colorMode: controls.querySelector('#light-colormode')?.value ?? 'static',
        fadeMs: Number(controls.querySelector('#light-fade')?.value ?? 900),
        directFade: !!controls.querySelector('#light-direct-fade')?.checked,
      };
      if (currentEffect === 'keyRow') {
        extra.spreadSpeed = Number(controls.querySelector('#light-speed')?.value ?? 3);
      }
      await window.kreo.setLightEffect(currentEffect, withIntensity(extra));
    } else if (SPEED_CONFIG[currentEffect]) {
      setKeyboardPreview(false);
      const extra = {
        speed: Number(controls.querySelector('#light-speed')?.value ?? SPEED_CONFIG[currentEffect].default),
      };
      if (currentEffect === 'diagonalSlash') {
        extra.colorHex = controls.querySelector('#light-color')?.value ?? '#9f00c2';
        extra.colorMode = controls.querySelector('#light-colormode')?.value ?? 'rainbow';
      }
      await window.kreo.setLightEffect(currentEffect, withIntensity(extra));
    } else if (SPAWN_CONFIG[currentEffect]) {
      setKeyboardPreview(false);
      await window.kreo.setLightEffect(currentEffect, withIntensity({
        spawnChance: Number(controls.querySelector('#light-speed')?.value ?? SPAWN_CONFIG[currentEffect].default),
      }));
    } else {
      setKeyboardPreview(false);
      await window.kreo.setLightEffect(currentEffect, withIntensity({}));
    }
  }

  function renderIntensityControls() {
    const wrap = document.createElement('div');
    wrap.style.marginTop = '14px';
    wrap.style.paddingTop = '12px';
    wrap.style.borderTop = '1px solid rgba(255,255,255,0.08)';

    const row = document.createElement('label');
    row.className = 'switch-row';
    row.innerHTML = '<span>React to music intensity</span>';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.checked = intensityReactive;
    const sw = document.createElement('span');
    sw.className = 'switch';
    row.appendChild(input);
    row.appendChild(sw);
    wrap.appendChild(row);

    const reactRow = document.createElement('div');
    reactRow.className = 'slider-row';
    reactRow.style.display = intensityReactive ? '' : 'none';
    const reactLabel = document.createElement('span');
    reactLabel.textContent = 'Reacts to: ';
    const reactSelect = document.createElement('select');
    Object.entries(REACT_TO_LABELS).forEach(([val, label]) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      if (val === intensityReactTo) opt.selected = true;
      reactSelect.appendChild(opt);
    });
    reactRow.appendChild(reactLabel);
    reactRow.appendChild(reactSelect);
    wrap.appendChild(reactRow);

    input.addEventListener('change', async () => {
      intensityReactive = input.checked;
      reactRow.style.display = intensityReactive ? '' : 'none';
      await applyCurrentEffect();
    });
    reactSelect.addEventListener('change', async () => {
      intensityReactTo = reactSelect.value;
      await applyCurrentEffect();
    });

    controls.appendChild(wrap);
  }

  function renderControls() {
    controls.innerHTML = '';

    if (currentEffect === 'static' || currentEffect === 'breathing') {
      const row = document.createElement('label');
      row.textContent = 'Color: ';
      const input = document.createElement('input');
      input.type = 'color';
      input.id = 'light-color';
      input.value = '#9f00c2';
      input.addEventListener('input', applyCurrentEffect);
      row.appendChild(input);
      controls.appendChild(row);
      if (currentEffect === 'breathing') {
        appendSpeedRow(controls, 'Speed', BREATHING_SPEED_CONFIG, applyCurrentEffect);
      }
      renderIntensityControls();
      return;
    }

    if (currentEffect === 'staticPerKey') {
      const multiRow = document.createElement('label');
      multiRow.className = 'switch-row';
      multiRow.innerHTML = '<span>Multicolor (per-key)</span>';
      const multiInput = document.createElement('input');
      multiInput.type = 'checkbox';
      multiInput.checked = multicolor;
      const multiSwitch = document.createElement('span');
      multiSwitch.className = 'switch';
      multiRow.appendChild(multiInput);
      multiRow.appendChild(multiSwitch);
      multiInput.addEventListener('change', async () => {
        multicolor = multiInput.checked;
        renderControls();
        await applyCurrentEffect();
      });
      controls.appendChild(multiRow);

      if (!multicolor) {
        const row = document.createElement('label');
        row.textContent = 'Color: ';
        const input = document.createElement('input');
        input.type = 'color';
        input.id = 'light-color-single';
        input.value = '#9f00c2';
        input.addEventListener('input', applyCurrentEffect);
        row.appendChild(input);
        controls.appendChild(row);
      } else {
        const hint = document.createElement('p');
        hint.className = 'hint';
        hint.textContent = 'Click a key on the keyboard above, then pick its color below.';
        controls.appendChild(hint);

        const row = document.createElement('div');
        row.className = 'slider-row';
        const label = document.createElement('span');
        label.textContent = 'Selected key color: ';
        const input = document.createElement('input');
        input.type = 'color';
        input.id = 'light-color-key';
        input.value = '#ffffff';
        input.addEventListener('input', async () => {
          if (selectedKeyLed == null) return;
          perKeyColors[selectedKeyLed] = hexToRgbLocal(input.value);
          setKeyboardPreview(true);
          await window.kreo.setLightEffect('staticPerKey', withIntensity({
            colors: perKeyColors,
            fallbackColor: [255, 255, 255],
          }));
        });
        row.appendChild(label);
        row.appendChild(input);
        controls.appendChild(row);

        const clearBtn = document.createElement('button');
        clearBtn.className = 'btn';
        clearBtn.textContent = 'Clear all key colors';
        clearBtn.addEventListener('click', async () => {
          perKeyColors = {};
          setKeyboardPreview(true);
          await window.kreo.setLightEffect('staticPerKey', withIntensity({
            colors: perKeyColors,
            fallbackColor: [255, 255, 255],
          }));
        });
        controls.appendChild(clearBtn);
      }
      renderIntensityControls();
      return;
    }

    if (FADE_EFFECTS.has(currentEffect)) {
      const colorRow = document.createElement('label');
      colorRow.textContent = 'Color: ';
      const colorInput = document.createElement('input');
      colorInput.type = 'color';
      colorInput.id = 'light-color';
      colorInput.value = '#9f00c2';
      colorInput.addEventListener('input', applyCurrentEffect);
      colorRow.appendChild(colorInput);
      controls.appendChild(colorRow);

      const modeSelect = appendColorModeRow(controls, 'static', applyCurrentEffect);
      colorRow.style.display = modeSelect.value === 'static' ? '' : 'none';
      modeSelect.addEventListener('change', () => {
        colorRow.style.display = modeSelect.value === 'static' ? '' : 'none';
      });

      const fadeRow = document.createElement('div');
      fadeRow.className = 'slider-row';
      const fadeLabel = document.createElement('span');
      fadeLabel.textContent = 'Fade duration';
      const fadeSlider = document.createElement('input');
      fadeSlider.type = 'range';
      fadeSlider.id = 'light-fade';
      fadeSlider.min = 200;
      fadeSlider.max = 2500;
      fadeSlider.value = 900;
      const fadeVal = document.createElement('b');
      fadeVal.textContent = `${fadeSlider.value} ms`;
      fadeSlider.addEventListener('input', async () => {
        fadeVal.textContent = `${fadeSlider.value} ms`;
        await applyCurrentEffect();
      });
      fadeRow.appendChild(fadeLabel);
      fadeRow.appendChild(fadeSlider);
      fadeRow.appendChild(fadeVal);
      controls.appendChild(fadeRow);

      if (currentEffect === 'keyRow') {
        appendSpeedRow(controls, 'Spread speed', { min: 0.5, max: 10, step: 0.5, default: 3 }, applyCurrentEffect);
      }

      const directRow = document.createElement('label');
      directRow.className = 'switch-row';
      directRow.innerHTML = '<span>Direct fade (instant cut instead of smooth opacity fade)</span>';
      const directInput = document.createElement('input');
      directInput.type = 'checkbox';
      directInput.id = 'light-direct-fade';
      directInput.checked = false;
      const directSwitch = document.createElement('span');
      directSwitch.className = 'switch';
      directRow.appendChild(directInput);
      directRow.appendChild(directSwitch);
      directInput.addEventListener('change', applyCurrentEffect);
      controls.appendChild(directRow);

      const hint = document.createElement('p');
      hint.className = 'hint';
      hint.textContent = currentEffect === 'keyTrail'
        ? 'Press any key — it leaves color behind at that key, fading out over the duration above.'
        : currentEffect === 'keyRipple'
          ? 'Press any key — a circular wave spreads out from it across the keyboard.'
          : 'Press any key — the whole row lights up key by key, spreading out from where you pressed.';
      controls.appendChild(hint);

      renderIntensityControls();
      return;
    }

    if (SPEED_CONFIG[currentEffect]) {
      const cfg = SPEED_CONFIG[currentEffect];
      if (currentEffect === 'diagonalSlash') {
        const colorRow = document.createElement('label');
        colorRow.textContent = 'Color: ';
        const colorInput = document.createElement('input');
        colorInput.type = 'color';
        colorInput.id = 'light-color';
        colorInput.value = '#9f00c2';
        colorInput.addEventListener('input', applyCurrentEffect);
        colorRow.appendChild(colorInput);
        controls.appendChild(colorRow);

        const modeSelect = appendColorModeRow(controls, 'rainbow', applyCurrentEffect);
        colorRow.style.display = modeSelect.value === 'static' ? '' : 'none';
        modeSelect.addEventListener('change', () => {
          colorRow.style.display = modeSelect.value === 'static' ? '' : 'none';
        });
      }
      appendSpeedRow(controls, 'Speed', cfg, applyCurrentEffect);
      renderIntensityControls();
      return;
    }

    if (SPAWN_CONFIG[currentEffect]) {
      appendSpeedRow(controls, 'Spawn rate', SPAWN_CONFIG[currentEffect], applyCurrentEffect);
      renderIntensityControls();
      return;
    }

    if (currentEffect === 'gameName') {
      const hint = document.createElement('p');
      hint.className = 'hint';
      hint.textContent = 'Automatically lights up the name of a supported game while it is running (Valorant, CS2, CSGO, Apex, Fortnite, League, Dota 2, Rainbow Six, PUBG, Overwatch, Destiny 2, Elden Ring, GTA 5).';
      controls.appendChild(hint);
      renderIntensityControls();
      return;
    }

    renderIntensityControls();
  }

  function hexToRgbLocal(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
    if (!m) return [255, 255, 255];
    return [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
  }

  renderControls();
  if (currentEffect === 'staticPerKey' && multicolor) setKeyboardPreview(true);
  await refreshAudioStatus();
}

function setupGameModePage() {
  const toggle = document.getElementById('gamemode-toggle');
  window.kreo.getSettings().then((s) => { toggle.checked = s.gameMode.enabled; });
  toggle.addEventListener('change', async () => {
    const VK_LWIN = 0x5b;
    if (toggle.checked) {
      await window.kreo.applyRemap([[VK_LWIN, 0]]);
    } else {
      await window.kreo.clearRemap();
    }
    await window.kreo.setSetting('gameMode.enabled', toggle.checked);
  });
}

let recording = false;
let recordStart = 0;
let recordedSteps = [];
let recordKeydownHandler = null;
let recordKeyupHandler = null;

async function setupMacroPage() {
  const settings = await window.kreo.getSettings();
  const profileState = settings.profiles.list.find((p) => p.id === settings.profiles.activeId);

  function renderList() {
    const list = document.getElementById('macro-list');
    list.innerHTML = '';
    profileState.macros.forEach((m, i) => {
      const item = document.createElement('div');
      item.className = 'macro-item';
      item.innerHTML = `<span>${m.name}</span><span>${m.steps.length} steps</span>`;
      item.addEventListener('click', () => openEditor(i));
      list.appendChild(item);
    });
  }

  function openEditor(index) {
    const editor = document.getElementById('macro-editor');
    editor.style.display = 'flex';
    const m = profileState.macros[index];
    document.getElementById('macro-name').value = m.name;
    renderSteps(m.steps);
    document.getElementById('macro-save').onclick = async () => {
      m.name = document.getElementById('macro-name').value;
      m.steps = recordedSteps.length ? recordedSteps : m.steps;
      await window.kreo.setSetting('profiles.list', settings.profiles.list);
      renderList();
    };
  }

  function renderSteps(steps) {
    document.getElementById('macro-steps').textContent = steps
      .map((s) => `${s.type} ${vkName(s.vk)} @${s.t}ms`)
      .join('\n');
  }

  document.getElementById('macro-new').addEventListener('click', () => {
    profileState.macros.push({ name: `Macro ${profileState.macros.length + 1}`, steps: [] });
    renderList();
    openEditor(profileState.macros.length - 1);
  });

  document.getElementById('macro-record').addEventListener('click', () => {
    const btn = document.getElementById('macro-record');
    if (!recording) {
      recording = true;
      recordedSteps = [];
      recordStart = performance.now();
      btn.textContent = 'Stop recording';
      recordKeydownHandler = (ev) => {
        recordedSteps.push({ type: 'down', vk: ev.keyCode, t: Math.round(performance.now() - recordStart) });
      };
      recordKeyupHandler = (ev) => {
        recordedSteps.push({ type: 'up', vk: ev.keyCode, t: Math.round(performance.now() - recordStart) });
      };
      window.addEventListener('keydown', recordKeydownHandler);
      window.addEventListener('keyup', recordKeyupHandler);
    } else {
      recording = false;
      btn.textContent = 'Record';
      window.removeEventListener('keydown', recordKeydownHandler);
      window.removeEventListener('keyup', recordKeyupHandler);
      renderSteps(recordedSteps);
    }
  });

  renderList();
}

async function setupLyricsPage(profile) {
  const settings = await window.kreo.getSettings();
  const letterToLed = {};
  Object.values(profile.keys).forEach((k) => {
    if (k.name && /^[A-Z]$/.test(k.name) && k.ledIndex != null) letterToLed[k.name] = k.ledIndex;
  });

  const saved = settings.light.effect === 'lyricsWord' ? settings.light.params : {};
  const state = {
    colorMode: saved.colorMode || 'multicolor',
    colorHex: saved.colorHex || '#9f00c2',
    fadeMs: saved.fadeMs ?? 700,
    staggerMs: saved.staggerMs ?? 60,
    directFade: saved.directFade || false,
    intensityReactive: saved.intensityReactive || false,
    reactTo: saved.reactTo || 'volume',
  };

  const enableToggle = document.getElementById('lyrics-enable');
  enableToggle.checked = settings.light.effect === 'lyricsWord';

  const controls = document.getElementById('lyrics-controls');

  async function apply() {
    if (!enableToggle.checked) {
      await window.kreo.setLightEffect('off', {});
      return;
    }
    await window.kreo.setLightEffect('lyricsWord', {
      letterToLed,
      colorMode: state.colorMode,
      colorHex: state.colorHex,
      fadeMs: state.fadeMs,
      staggerMs: state.staggerMs,
      directFade: state.directFade,
      intensityReactive: state.intensityReactive,
      reactTo: state.reactTo,
    });
  }

  function renderControls() {
    controls.innerHTML = '';
    if (!enableToggle.checked) return;

    const colorModeRow = document.createElement('div');
    colorModeRow.className = 'slider-row';
    const colorModeLabel = document.createElement('span');
    colorModeLabel.textContent = 'Color: ';
    const colorModeSelect = document.createElement('select');
    Object.entries(COLOR_MODE_LABELS).forEach(([val, label]) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      if (val === state.colorMode) opt.selected = true;
      colorModeSelect.appendChild(opt);
    });
    colorModeRow.appendChild(colorModeLabel);
    colorModeRow.appendChild(colorModeSelect);
    controls.appendChild(colorModeRow);

    const colorRow = document.createElement('label');
    colorRow.textContent = 'Pick color: ';
    colorRow.style.display = state.colorMode === 'static' ? '' : 'none';
    const colorInput = document.createElement('input');
    colorInput.type = 'color';
    colorInput.value = state.colorHex;
    colorRow.appendChild(colorInput);
    controls.appendChild(colorRow);

    const fadeRow = document.createElement('div');
    fadeRow.className = 'slider-row';
    const fadeLabel = document.createElement('span');
    fadeLabel.textContent = 'Fade duration';
    const fadeSlider = document.createElement('input');
    fadeSlider.type = 'range';
    fadeSlider.min = 200;
    fadeSlider.max = 2000;
    fadeSlider.value = state.fadeMs;
    const fadeVal = document.createElement('b');
    fadeVal.textContent = `${state.fadeMs} ms`;
    fadeRow.appendChild(fadeLabel);
    fadeRow.appendChild(fadeSlider);
    fadeRow.appendChild(fadeVal);
    controls.appendChild(fadeRow);

    colorModeSelect.addEventListener('change', async () => {
      state.colorMode = colorModeSelect.value;
      colorRow.style.display = state.colorMode === 'static' ? '' : 'none';
      await apply();
    });
    colorInput.addEventListener('input', async () => {
      state.colorHex = colorInput.value;
      await apply();
    });
    fadeSlider.addEventListener('input', async () => {
      state.fadeMs = Number(fadeSlider.value);
      fadeVal.textContent = `${state.fadeMs} ms`;
      await apply();
    });

    const directRow = document.createElement('label');
    directRow.className = 'switch-row';
    directRow.innerHTML = '<span>Direct fade (instant cut instead of smooth opacity fade)</span>';
    const directInput = document.createElement('input');
    directInput.type = 'checkbox';
    directInput.checked = state.directFade;
    const directSwitch = document.createElement('span');
    directSwitch.className = 'switch';
    directRow.appendChild(directInput);
    directRow.appendChild(directSwitch);
    controls.appendChild(directRow);
    directInput.addEventListener('change', async () => {
      state.directFade = directInput.checked;
      await apply();
    });

    const intensityWrap = document.createElement('div');
    intensityWrap.style.marginTop = '14px';
    intensityWrap.style.paddingTop = '12px';
    intensityWrap.style.borderTop = '1px solid rgba(255,255,255,0.08)';
    const intensityRow = document.createElement('label');
    intensityRow.className = 'switch-row';
    intensityRow.innerHTML = '<span>React to music intensity</span>';
    const intensityInput = document.createElement('input');
    intensityInput.type = 'checkbox';
    intensityInput.checked = state.intensityReactive;
    const intensitySwitch = document.createElement('span');
    intensitySwitch.className = 'switch';
    intensityRow.appendChild(intensityInput);
    intensityRow.appendChild(intensitySwitch);
    intensityWrap.appendChild(intensityRow);

    const reactRow = document.createElement('div');
    reactRow.className = 'slider-row';
    reactRow.style.display = state.intensityReactive ? '' : 'none';
    const reactLabel = document.createElement('span');
    reactLabel.textContent = 'Reacts to: ';
    const reactSelect = document.createElement('select');
    Object.entries(REACT_TO_LABELS).forEach(([val, label]) => {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = label;
      if (val === state.reactTo) opt.selected = true;
      reactSelect.appendChild(opt);
    });
    reactRow.appendChild(reactLabel);
    reactRow.appendChild(reactSelect);
    intensityWrap.appendChild(reactRow);
    controls.appendChild(intensityWrap);

    intensityInput.addEventListener('change', async () => {
      state.intensityReactive = intensityInput.checked;
      reactRow.style.display = state.intensityReactive ? '' : 'none';
      await apply();
    });
    reactSelect.addEventListener('change', async () => {
      state.reactTo = reactSelect.value;
      await apply();
    });
  }

  enableToggle.addEventListener('change', async () => {
    renderControls();
    await apply();
  });

  renderControls();

  const statusEl = document.getElementById('lyrics-status');
  setInterval(async () => {
    const status = await window.kreo.getLyricsStatus();
    statusEl.textContent = status.connected
      ? 'Spicetify extension connected'
      : 'Waiting for Spicetify extension to connect…';
    statusEl.className = `audio-status ${status.connected ? 'ok' : 'error'}`;
  }, 1500);
}

async function safeRun(label, fn) {
  try {
    await fn();
  } catch (e) {
    console.error(`[${label}] failed:`, e);
  }
}

async function main() {
  setupNav();
  installLightFrameMirror();
  document.getElementById('win-min').addEventListener('click', () => window.kreo.minimizeWindow());
  document.getElementById('win-close').addEventListener('click', () => window.kreo.closeWindow());
  const profile = await window.kreo.getProfile();
  await safeRun('global', setupGlobalPage);
  await safeRun('keys', () => setupKeysPage(profile));
  await safeRun('light', () => setupLightPage(profile));
  await safeRun('game', () => setupGameModePage());
  await safeRun('macro', setupMacroPage);
  await safeRun('lyrics', () => setupLyricsPage(profile));
  await safeRun('device-status', refreshDeviceStatus);
  setInterval(refreshDeviceStatus, 3000);
  initGlass();
}

main();
