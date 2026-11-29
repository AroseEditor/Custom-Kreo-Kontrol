(function KreoLyricsBridge() {
  const WS_URL = 'ws://127.0.0.1:38219';
  const API_URL = 'https://api.spicylyrics.org/query';

  let socket = null;
  let reconnectTimer = null;
  let lastWord = null;
  let domObserver = null;
  let pollInterval = null;

  let apiWords = null;
  let apiActive = false;
  let apiLastFiredIndex = -1;
  let apiLastCheckedMs = -1;
  let apiCheckTimer = null;

  let posBaseMs = null;
  let posBaseWall = 0;
  let posIsPlaying = true;

  function resyncPosition() {
    let raw, playing;
    try {
      raw = Spicetify.Player?.getProgress?.();
      playing = Spicetify.Player?.isPlaying?.() !== false;
    } catch (e) {
      return;
    }
    if (raw == null) return;
    posBaseMs = raw;
    posBaseWall = performance.now();
    posIsPlaying = playing;
  }

  function getEstimatedMs() {
    if (posBaseMs == null) return null;
    if (!posIsPlaying) return posBaseMs;
    return posBaseMs + (performance.now() - posBaseWall);
  }

  function log(...args) {
    console.log('[kreo-lyrics-bridge]', ...args);
  }

  function connect() {
    try {
      socket = new WebSocket(WS_URL);
    } catch (e) {
      scheduleReconnect();
      return;
    }
    socket.onopen = () => log('connected to keyboard app');
    socket.onclose = () => {
      socket = null;
      scheduleReconnect();
    };
    socket.onerror = () => {};
  }

  function scheduleReconnect() {
    if (reconnectTimer) return;
    reconnectTimer = setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, 2000);
  }

  function sendWord(text) {
    if (socket && socket.readyState === WebSocket.OPEN) {
      socket.send(JSON.stringify({ type: 'word', text }));
    }
  }

  function gradientPosition(el) {
    const raw = el.style.getPropertyValue('--gradient-position');
    if (!raw) return null;
    const n = parseFloat(raw);
    return Number.isNaN(n) ? null : n;
  }

  function findActiveLine() {
    return document.querySelector('.line.Active:not(.bg-line)');
  }

  function collectCandidates(line) {
    return Array.from(line.querySelectorAll('.word:not(.bg-word):not(.dot), .letter'));
  }

  function reconstructText(el) {
    if (el.classList.contains('letter')) {
      const group = el.closest('.letterGroup');
      if (group) return Array.from(group.querySelectorAll('.letter')).map((l) => l.textContent).join('');
      return el.textContent;
    }
    const group = el.closest('.word-group');
    if (group) return Array.from(group.querySelectorAll('.word')).map((w) => w.textContent).join('');
    return el.textContent;
  }

  function pollDomWord() {
    if (apiActive) return;
    const line = findActiveLine();
    if (!line) return;
    const candidates = collectCandidates(line);

    let rawText = null;

    if (candidates.length > 0) {
      let transitioning = null;
      for (const el of candidates) {
        const gp = gradientPosition(el);
        if (gp != null && gp > 0 && gp < 100) {
          transitioning = el;
          break;
        }
      }
      if (transitioning) rawText = reconstructText(transitioning);
    } else {
      const lineGp = gradientPosition(line);
      if (lineGp != null && lineGp > 0 && lineGp < 100) {
        rawText = line.textContent;
      }
    }

    if (!rawText) return;
    const text = rawText.replace(/[^A-Za-z]/g, '');
    if (!text) return;
    if (text.toUpperCase() !== lastWord) {
      lastWord = text.toUpperCase();
      log('word (dom):', text);
    }
    sendWord(text);
  }

  function startDomWatch() {
    if (domObserver) return;
    domObserver = new MutationObserver(() => pollDomWord());
    domObserver.observe(document.body, {
      attributes: true,
      attributeFilter: ['style', 'class'],
      subtree: true,
      childList: true,
    });
    pollInterval = setInterval(pollDomWord, 60);
    log('DOM fallback armed');
  }

  function unpackSLObjPack(payload) {
    const [values, stream] = payload;
    let c = 0;
    function decode() {
      const op = stream[c++];
      if (op >= 0) return values[op];
      switch (op) {
        case -1: {
          const n = stream[c++];
          const keys = [];
          for (let i = 0; i < n; i++) keys.push(values[stream[c++]]);
          const obj = {};
          for (const k of keys) {
            if (k === '__proto__' || k === 'constructor' || k === 'prototype') { decode(); continue; }
            const v = decode();
            Object.defineProperty(obj, k, { value: v, writable: true, enumerable: true, configurable: true });
          }
          return obj;
        }
        case -2: {
          const n = stream[c++];
          const arr = [];
          for (let i = 0; i < n; i++) arr.push(decode());
          return arr;
        }
        case -3: {
          const n = stream[c++];
          const m = stream[c++];
          const keys = [];
          for (let i = 0; i < m; i++) keys.push(values[stream[c++]]);
          const arr = [];
          for (let i = 0; i < n; i++) {
            const obj = {};
            for (const k of keys) obj[k] = decode();
            arr.push(obj);
          }
          return arr;
        }
        case -4: return [];
        case -5: return [decode()];
        case -6: return {};
        default: throw new Error(`unknown SLObjPack opcode ${op}`);
      }
    }
    const result = decode();
    if (c !== stream.length) throw new Error('SLObjPack: extra data after decoding');
    return result;
  }

  function flattenSyllables(lyrics) {
    const words = [];
    if (!lyrics || lyrics.Type !== 'Syllable' || !Array.isArray(lyrics.Content)) return words;
    for (const vocal of lyrics.Content) {
      const syllables = vocal?.Lead?.Syllables;
      if (!Array.isArray(syllables)) continue;
      let buffer = '';
      let bufferStart = null;
      for (const syl of syllables) {
        if (syl.StartTime == null) continue;
        if (bufferStart == null) bufferStart = syl.StartTime;
        buffer += syl.Text;
        if (!syl.IsPartOfWord) {
          words.push({ text: buffer, startMs: bufferStart * 1000, endMs: (syl.EndTime ?? syl.StartTime) * 1000 });
          buffer = '';
          bufferStart = null;
        }
      }
      if (buffer && bufferStart != null) {
        words.push({ text: buffer, startMs: bufferStart * 1000, endMs: bufferStart * 1000 + 300 });
      }
    }
    words.sort((a, b) => a.startMs - b.startMs);
    return words;
  }

  function flattenLines(lyrics) {
    const words = [];
    if (!lyrics || lyrics.Type !== 'Line' || !Array.isArray(lyrics.Content)) return words;
    const lines = lyrics.Content
      .filter((v) => v.Type === 'Vocal' && v.Text && v.StartTime != null)
      .map((v) => ({ text: v.Text, startMs: v.StartTime * 1000, endMs: (v.EndTime ?? v.StartTime + 4) * 1000 }));
    for (const line of lines) {
      words.push(line);
    }
    words.sort((a, b) => a.startMs - b.startMs);
    return words;
  }

  function getAccessToken() {
    try {
      const session = Spicetify.Platform?.Session;
      if (session?.accessToken) return session.accessToken;
      if (typeof session?.getState === 'function') {
        const s = session.getState();
        if (s?.accessToken) return s.accessToken;
        if (s?.access_token) return s.access_token;
      }
      if (Spicetify.Platform?.Authorization?.accessToken) return Spicetify.Platform.Authorization.accessToken;
      if (typeof Spicetify.Platform?.Authorization?.getState === 'function') {
        const s = Spicetify.Platform.Authorization.getState();
        if (s?.accessToken) return s.accessToken;
        if (s?.token) return s.token;
      }
      if (Spicetify.Platform?.AuthorizationAPI?.getState) {
        const s = Spicetify.Platform.AuthorizationAPI.getState();
        if (s?.token?.accessToken) return s.token.accessToken;
      }
    } catch (e) {
      log('getAccessToken error:', e.message);
    }
    return null;
  }

  async function fetchSpicyLyrics(uri) {
    const trackId = uri.split(':')[2];
    const token = getAccessToken();
    if (!token || !trackId) return null;

    const res = await fetch(API_URL, {
      method: 'POST',
      headers: {
        'X-mode': '2',
        'Content-Type': 'application/json',
        'SpicyLyrics-Version': '6.5.10',
        'SpicyLyrics-WebAuth': `Bearer ${token}`,
      },
      body: JSON.stringify({
        queries: [{ operation: 'lyrics', variables: { id: trackId, auth: 'SpicyLyrics-WebAuth' } }],
        client: { version: '6.5.10' },
      }),
    });
    if (!res.ok) throw new Error(`lyrics query http ${res.status}`);
    const json = await res.json();
    const entry = (json.queries || []).find((q) => q.operationId === '0') || (json.queries || [])[0];
    if (!entry || entry.result?.httpStatus >= 400) throw new Error('no usable lyrics query result');

    const lyrics = unpackSLObjPack(entry.result.data);
    if (lyrics.Type === 'Syllable') return flattenSyllables(lyrics);
    if (lyrics.Type === 'Line') return flattenLines(lyrics);
    return [];
  }

  async function loadLyricsForCurrentTrack() {
    apiWords = null;
    apiActive = false;
    apiLastFiredIndex = -1;
    apiLastCheckedMs = -1;
    lastWord = null;

    const uri = Spicetify.Player?.data?.item?.uri;
    if (!uri) return;

    try {
      const words = await fetchSpicyLyrics(uri);
      if (!words || words.length === 0) {
        log('no word-level lyrics from Spicy Lyrics API for', uri, '- using DOM fallback');
        return;
      }
      apiWords = words;
      apiActive = true;
      resyncPosition();
      log('loaded', words.length, 'timed words from Spicy Lyrics API for', uri);
    } catch (e) {
      log('Spicy Lyrics API fetch failed, using DOM fallback:', e.message);
    }
  }

  function checkApiProgress() {
    if (!apiActive || !apiWords) return;
    const ms = getEstimatedMs();
    if (ms == null) return;
    if (ms + 100 < apiLastCheckedMs) apiLastFiredIndex = -1;
    apiLastCheckedMs = ms;

    while (apiLastFiredIndex + 1 < apiWords.length && apiWords[apiLastFiredIndex + 1].startMs <= ms) {
      apiLastFiredIndex++;
      const w = apiWords[apiLastFiredIndex];
      const text = w.text.replace(/[^A-Za-z]/g, '');
      if (!text) continue;
      lastWord = text.toUpperCase();
      sendWord(text);
    }

    if (apiLastFiredIndex < 0) return;
    const current = apiWords[apiLastFiredIndex];
    if (ms <= current.endMs + 250) {
      const text = current.text.replace(/[^A-Za-z]/g, '');
      if (text) sendWord(text);
    }
  }

  function start() {
    connect();
    startDomWatch();

    try {
      Spicetify.Player.addEventListener('songchange', loadLyricsForCurrentTrack);
    } catch (e) {
      log('songchange listener failed:', e.message);
    }

    loadLyricsForCurrentTrack();
    resyncPosition();

    const workerCode = 'let n=0; setInterval(() => { n++; postMessage(n % 10 === 0 ? "resync" : "tick"); }, 20);';
    const blob = new Blob([workerCode], { type: 'application/javascript' });
    const workerUrl = URL.createObjectURL(blob);
    const ticker = new Worker(workerUrl);
    ticker.onmessage = (e) => {
      if (e.data === 'resync') resyncPosition();
      checkApiProgress();
    };
    apiCheckTimer = ticker;
  }

  const waitForSpicetify = setInterval(() => {
    if (window.Spicetify && Spicetify.Player) {
      clearInterval(waitForSpicetify);
      start();
    }
  }, 300);
})();
