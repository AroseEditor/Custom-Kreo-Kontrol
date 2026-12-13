const DEVANAGARI_VOWELS = { 'अ': 'a', 'आ': 'aa', 'इ': 'i', 'ई': 'ii', 'उ': 'u', 'ऊ': 'uu', 'ऋ': 'ri', 'ए': 'e', 'ऐ': 'ai', 'ओ': 'o', 'औ': 'au' };
const DEVANAGARI_CONSONANTS = { 'क': 'ka', 'ख': 'kha', 'ग': 'ga', 'घ': 'gha', 'ङ': 'nga', 'च': 'cha', 'छ': 'chha', 'ज': 'ja', 'झ': 'jha', 'ञ': 'nya', 'ट': 'ta', 'ठ': 'tha', 'ड': 'da', 'ढ': 'dha', 'ण': 'na', 'त': 'ta', 'थ': 'tha', 'द': 'da', 'ध': 'dha', 'न': 'na', 'प': 'pa', 'फ': 'pha', 'ब': 'ba', 'भ': 'bha', 'म': 'ma', 'य': 'ya', 'र': 'ra', 'ल': 'la', 'व': 'va', 'श': 'sha', 'ष': 'sha', 'स': 'sa', 'ह': 'ha', 'ळ': 'la' };
const DEVANAGARI_MATRAS = { 'ा': 'aa', 'ि': 'i', 'ी': 'ii', 'ु': 'u', 'ू': 'uu', 'ृ': 'ri', 'े': 'e', 'ै': 'ai', 'ो': 'o', 'ौ': 'au', 'ं': 'n', 'ः': 'h' };
const DEVANAGARI_VIRAMA = '्';

const GURMUKHI_VOWELS = { 'ਅ': 'a', 'ਆ': 'aa', 'ਇ': 'i', 'ਈ': 'ii', 'ਉ': 'u', 'ਊ': 'uu', 'ਏ': 'e', 'ਐ': 'ai', 'ਓ': 'o', 'ਔ': 'au' };
const GURMUKHI_CONSONANTS = { 'ਕ': 'ka', 'ਖ': 'kha', 'ਗ': 'ga', 'ਘ': 'gha', 'ਙ': 'nga', 'ਚ': 'cha', 'ਛ': 'chha', 'ਜ': 'ja', 'ਝ': 'jha', 'ਞ': 'nya', 'ਟ': 'ta', 'ਠ': 'tha', 'ਡ': 'da', 'ਢ': 'dha', 'ਣ': 'na', 'ਤ': 'ta', 'ਥ': 'tha', 'ਦ': 'da', 'ਧ': 'dha', 'ਨ': 'na', 'ਪ': 'pa', 'ਫ': 'pha', 'ਬ': 'ba', 'ਭ': 'bha', 'ਮ': 'ma', 'ਯ': 'ya', 'ਰ': 'ra', 'ਲ': 'la', 'ਵ': 'va', 'ਸ': 'sa', 'ਹ': 'ha', 'ੜ': 'ra' };
const GURMUKHI_MATRAS = { 'ਾ': 'aa', 'ਿ': 'i', 'ੀ': 'ii', 'ੁ': 'u', 'ੂ': 'uu', 'ੇ': 'e', 'ੈ': 'ai', 'ੋ': 'o', 'ੌ': 'au', 'ੰ': 'n', 'ਂ': 'n' };
const GURMUKHI_VIRAMA = '੍';

function romanizeIndic(text, vowels, consonants, matras, virama) {
  let out = '';
  let lastWasConsonant = false;
  for (const ch of text) {
    if (ch === virama) {
      if (lastWasConsonant && out.endsWith('a')) out = out.slice(0, -1);
      lastWasConsonant = false;
      continue;
    }
    if (matras[ch] !== undefined) {
      if (lastWasConsonant && out.endsWith('a')) out = out.slice(0, -1);
      out += matras[ch];
      lastWasConsonant = false;
      continue;
    }
    if (consonants[ch] !== undefined) {
      out += consonants[ch];
      lastWasConsonant = true;
      continue;
    }
    if (vowels[ch] !== undefined) {
      out += vowels[ch];
      lastWasConsonant = false;
      continue;
    }
    out += ch;
    lastWasConsonant = false;
  }
  return out;
}

function romanize(text) {
  if (!text) return text;
  let hasDevanagari = false;
  let hasGurmukhi = false;
  for (const ch of text) {
    const cp = ch.codePointAt(0);
    if (cp >= 0x0900 && cp <= 0x097f) hasDevanagari = true;
    else if (cp >= 0x0a00 && cp <= 0x0a7f) hasGurmukhi = true;
  }
  if (hasDevanagari) return romanizeIndic(text, DEVANAGARI_VOWELS, DEVANAGARI_CONSONANTS, DEVANAGARI_MATRAS, DEVANAGARI_VIRAMA);
  if (hasGurmukhi) return romanizeIndic(text, GURMUKHI_VOWELS, GURMUKHI_CONSONANTS, GURMUKHI_MATRAS, GURMUKHI_VIRAMA);
  return text;
}

function cleanWordText(raw) {
  if (!raw) return '';
  const romanized = romanize(raw);
  return romanized.replace(/[^A-Za-z0-9?/!@#$%^&*()\-_;:'".,]/g, '');
}

module.exports = { romanize, cleanWordText };
