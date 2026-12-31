// dictate.js — deterministic cleanup of dictated speech (no LLM, no I/O).
const FILLERS = new Set(['um', 'uh', 'er', 'erm', 'ah', 'hmm', 'mm']);
const DISCOURSE_SINGLE = new Set(['basically', 'actually', 'literally']);
const DISCOURSE_PAIRS = new Set(['you know', 'i mean', 'i guess', 'kind of', 'sort of']);
const LEADING = new Set(['so', 'well', 'and', 'but', 'um', 'uh']);
const ARTICLES = new Set(['a', 'an', 'the']);

// The word inside surrounding punctuation, e.g. '"hello",' -> 'hello'.
function core(word) {
  return word.replace(/^[^A-Za-z0-9]+/, '').replace(/[^A-Za-z0-9]+$/, '');
}

// Paths, URLs and file names: keep them whole, never treat as fillers.
function isCode(word) {
  return word.includes('/') || /[^.]+\.[^.]+/.test(word);
}

function capitalizeFirst(token) {
  return token.replace(/^([^A-Za-z]*)([a-z])/, (_m, prefix, ch) => prefix + ch.toUpperCase());
}

export function cleanDictation(text) {
  if (typeof text !== 'string') return '';
  const trimmed = text.trim();
  if (!trimmed) return '';

  // Split on whitespace only. Split "hello!world" so sentence punctuation
  // is followed by a space, but never split code-ish tokens.
  const tokens = [];
  for (const raw of trimmed.split(/\s+/)) {
    if (isCode(raw)) tokens.push(raw);
    else tokens.push(...raw.split(/(?<=[!?])(?=[A-Za-z])/));
  }

  // Attach standalone punctuation to the preceding word: "hello ." -> "hello."
  // First, so 'I um , mean' still exposes the phrase after the filler drops.
  let kept = [];
  for (const token of tokens) {
    if (kept.length && /^[.,!?;:]$/.test(token)) kept[kept.length - 1] += token;
    else kept.push(token);
  }

  // Repeat removal until stable: dropping a filler can expose a new phrase
  // ('I um mean' -> 'I mean' -> ''), so one pass is not idempotent.
  for (;;) {
    const next = [];
    for (let i = 0; i < kept.length; i++) {
      const token = kept[i];
      if (isCode(token)) {
        next.push(token);
        continue;
      }
      const word = core(token).toLowerCase();
      if (FILLERS.has(word) || DISCOURSE_SINGLE.has(word)) continue;
      if (i + 1 < kept.length && !isCode(kept[i + 1]) && DISCOURSE_PAIRS.has(`${word} ${core(kept[i + 1]).toLowerCase()}`)) {
        i++; // skip the second word of the phrase
        continue;
      }
      if (word === 'like') {
        const after = kept[i + 1];
        const followedByArticle = after !== undefined && !isCode(after) && ARTICLES.has(core(after).toLowerCase());
        // Only mid-text 'like' (not first/last word, not "like a/an/the") is filler.
        if (i > 0 && i < kept.length - 1 && !followedByArticle) continue;
      }
      next.push(token);
    }
    // Strip a leading filler chain: repeated so / well / and / but / um / uh.
    while (next.length && !isCode(next[0]) && LEADING.has(core(next[0]).toLowerCase())) next.shift();
    if (next.length === kept.length) {
      kept = next;
      break;
    }
    kept = next;
  }
  if (!kept.length) return '';

  // Dedupe consecutive duplicates, case-insensitively, keeping the first.
  const deduped = [];
  for (const token of kept) {
    const prev = deduped[deduped.length - 1];
    if (prev !== undefined) {
      // Compare cores so 'page.' and 'page.,' (code-ish dot) still dedupe.
      const a = core(prev).toLowerCase();
      const b = core(token).toLowerCase();
      if (a !== '' && a === b) continue;
    }
    deduped.push(token);
  }
  if (!deduped.length) return '';
  const out = deduped;

  // Capitalize the first letter of the text and of each sentence.
  let sentenceStart = true;
  for (let i = 0; i < out.length; i++) {
    if (sentenceStart) out[i] = capitalizeFirst(out[i]);
    sentenceStart = /[.!?]$/.test(out[i]);
  }

  // Dictated commas are pause artifacts, not clause breaks: drop them
  // between words ("hello, world" -> "Hello world.").
  let result = out.join(' ').replace(/, (?=[A-Za-z])/g, ' ').replace(/ +/g, ' ');
  while (result.endsWith(',') || result.endsWith(';')) result = result.slice(0, -1);
  if (!result) return '';
  // Terminate multi-word results; single words/identifiers stay as spoken.
  if (result.includes(' ') && !/[.!?:]$/.test(result)) result += '.';
  return result;
}
