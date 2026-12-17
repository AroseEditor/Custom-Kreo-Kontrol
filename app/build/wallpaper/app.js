(function KreoLyricsWallpaper() {
  const WS_URL = 'ws://127.0.0.1:38219';
  const RHYME_WINDOW = 16;
  const RHYME_MIN_LEN = 2;
  const RHYME_MAX_LEN_DIFF = 3;
  const ASPIRATE_MAP = { kh: 'k', gh: 'g', th: 't', dh: 'd', ph: 'p', bh: 'b', chh: 'c', ch: 'c' };

  const root = document.documentElement;
  const bgEl = document.getElementById('bg');
  const stageEl = document.getElementById('stage');
  const wordEl = document.getElementById('word');
  const songInfoEl = document.getElementById('songinfo');
  const fontLink = document.getElementById('font-link');

  const cfg = {
    displayMode: 'word',
    lineBreakGapMs: 1200,
    fontFamily: 'Oswald',
    fontWeight: 700,
    fontSize: 16,
    textUppercase: true,
    textColor: '1 1 1',
    textX: 50,
    textY: 50,
    maxWidth: 85,
    rhymeHighlight: true,
    rhymeColor: '1 0.15 0.15',
    rhymeFadeMs: 350,
    showSongInfo: false,
    songInfoSize: 1.6,
    syncOffsetMs: 0,
    bgMode: 'color',
    bgColor: '0 0 0',
    bgImage: '',
    bgFit: 'cover',
  };

  function weColorToCss(value) {
    const parts = (value || '1 1 1').trim().split(/\s+/).map(Number);
    const [r, g, b] = parts.length === 3 ? parts : [1, 1, 1];
    const clamp = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
    return `rgb(${clamp(r)}, ${clamp(g)}, ${clamp(b)})`;
  }

  function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function applyStyles() {
    root.style.setProperty('--font-family', `"${cfg.fontFamily}", sans-serif`);
    root.style.setProperty('--font-weight', cfg.fontWeight);
    root.style.setProperty('--font-size', `${cfg.fontSize}vw`);
    root.style.setProperty('--text-color', weColorToCss(cfg.textColor));
    root.style.setProperty('--text-x', `${cfg.textX}%`);
    root.style.setProperty('--text-y', `${cfg.textY}%`);
    root.style.setProperty('--max-width', `${cfg.maxWidth}%`);
    root.style.setProperty('--rhyme-color', weColorToCss(cfg.rhymeColor));
    root.style.setProperty('--rhyme-fade-ms', `${cfg.rhymeFadeMs}ms`);
    root.style.setProperty('--songinfo-size', `${cfg.songInfoSize}vw`);
    root.style.setProperty('--bg-color', weColorToCss(cfg.bgColor));

    if (cfg.bgMode === 'image' && cfg.bgImage) {
      bgEl.style.backgroundImage = `url("${cfg.bgImage}")`;
      bgEl.style.backgroundSize = cfg.bgFit === 'stretch' ? '100% 100%' : cfg.bgFit;
    } else {
      bgEl.style.backgroundImage = 'none';
    }

    songInfoEl.classList.toggle('visible', !!cfg.showSongInfo);
  }

  function loadFont(name) {
    if (!name) return;
    const family = name.trim().replace(/\s+/g, '+');
    fontLink.href = `https://fonts.googleapis.com/css2?family=${family}:wght@300..800&display=swap`;
  }

  if (window.wallpaperPropertyListener) {
    window.wallpaperPropertyListener.applyUserProperties = (props) => {
      let fontChanged = false;
      Object.entries(props).forEach(([key, prop]) => {
        if (!(key in cfg) || prop.value === undefined) return;
        if (key === 'fontFamily' && prop.value !== cfg.fontFamily) fontChanged = true;
        cfg[key] = prop.value;
      });
      if (fontChanged) loadFont(cfg.fontFamily);
      applyStyles();
    };
  }

  let lineBuffer = [];
  let lastWordAt = 0;
  let wordCounter = 0;
  const recentWords = [];

  let wordsList = null;
  let lastFiredIndex = -1;
  let lastCheckedMs = -1;
  let posBaseMs = null;
  let posBaseWall = 0;
  let playing = true;

  function getEstimatedMs() {
    if (posBaseMs == null) return null;
    const raw = playing ? posBaseMs + (Date.now() - posBaseWall) : posBaseMs;
    return raw + cfg.syncOffsetMs;
  }

  function tick() {
    if (!wordsList || !wordsList.length) return;
    const ms = getEstimatedMs();
    if (ms == null) return;
    if (ms + 100 < lastCheckedMs) lastFiredIndex = -1;
    lastCheckedMs = ms;

    while (lastFiredIndex + 1 < wordsList.length && wordsList[lastFiredIndex + 1].startMs <= ms) {
      lastFiredIndex++;
      const text = (wordsList[lastFiredIndex].text || '').trim();
      if (text) renderWord(text);
    }
  }
  setInterval(tick, 20);

  function normalizeWord(word) {
    return word.toLowerCase().replace(/[^a-z]/g, '');
  }

  function phoneticForm(norm) {
    let w = norm.replace(/([bcdfghjklmnpqrstvwxyz])\1/g, '$1');
    w = w.replace(/(chh|kh|gh|th|dh|ph|bh|ch)$/, (m) => ASPIRATE_MAP[m]);
    return w;
  }

  function isRhyme(word) {
    wordCounter++;
    const norm = normalizeWord(word);
    const phonetic = phoneticForm(norm);
    const key = phonetic.length >= RHYME_MIN_LEN ? phonetic.slice(-2) : null;

    let rhymeFound = false;
    if (key) {
      for (let i = recentWords.length - 1; i >= 0; i--) {
        const w = recentWords[i];
        if (wordCounter - w.counter > RHYME_WINDOW) break;
        if (w.norm === norm) continue;
        if (w.key === key && Math.abs(w.norm.length - norm.length) <= RHYME_MAX_LEN_DIFF) {
          rhymeFound = true;
          break;
        }
      }
    }

    recentWords.push({ norm, key, counter: wordCounter });
    while (recentWords.length && wordCounter - recentWords[0].counter > RHYME_WINDOW) recentWords.shift();
    return rhymeFound;
  }

  function renderWord(rawWord) {
    const rhyme = cfg.rhymeHighlight && isRhyme(rawWord);
    const now = performance.now();
    if (cfg.displayMode === 'word' || now - lastWordAt > cfg.lineBreakGapMs) {
      lineBuffer = [];
    }
    lineBuffer.push(rawWord);
    lastWordAt = now;

    const words = cfg.displayMode === 'word' ? [rawWord] : lineBuffer;
    const displayed = words.map((w) => (cfg.textUppercase ? w.toUpperCase() : w));
    const html = displayed.map(escapeHtml);
    if (rhyme) {
      html[html.length - 1] = `<span class="rhyme-flash">${html[html.length - 1]}</span>`;
    }
    wordEl.innerHTML = html.join(' ');
    fitWordToStage();
  }

  function fitWordToStage() {
    wordEl.style.transform = 'scale(1)';
    const available = stageEl.clientWidth;
    const needed = wordEl.scrollWidth;
    if (needed > available && needed > 0) {
      wordEl.style.transform = `scale(${available / needed})`;
    }
  }

  function updateSongInfo(title, artist) {
    songInfoEl.textContent = artist ? `${title} — ${artist}` : title;
  }

  function connect() {
    let socket;
    try {
      socket = new WebSocket(WS_URL);
    } catch (e) {
      setTimeout(connect, 2000);
      return;
    }
    socket.onmessage = (ev) => {
      let msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (e) {
        return;
      }
      if (msg.type === 'lyrics' && Array.isArray(msg.words)) {
        wordsList = msg.words;
        lastFiredIndex = -1;
        lastCheckedMs = -1;
        lineBuffer = [];
      } else if (msg.type === 'position' && typeof msg.ms === 'number') {
        posBaseMs = msg.ms;
        posBaseWall = Date.now();
        playing = msg.playing !== false;
      } else if (msg.type === 'track') {
        updateSongInfo(msg.title || '', msg.artist || '');
      }
    };
    socket.onclose = () => setTimeout(connect, 2000);
    socket.onerror = () => {};
  }

  applyStyles();
  connect();
})();
