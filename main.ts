import { readdirSync, readFileSync, writeFileSync } from 'node:fs';

// Fastest log secret redactor.
//
// The brief is three JavaScript regex passes over the whole text, in order:
// keys, then emails, then cards. Working on the file as a latin1 string
// keeps every byte exact (all pattern characters are ASCII, and bytes above
// 127 are non-word characters to these patterns either way), while avoiding
// UTF-8 decode/encode work.
//
// Keys use the regex itself: V8 scans for the prefixes faster than a
// hand-written loop. Emails are the expensive regex (it tries a local part
// at almost every position), so they are found by anchoring on '@' with
// indexOf and expanding left/right with lookup tables, which is exactly
// equivalent: a match's local part is the run of local characters right
// before an '@', and its domain ends at the rightmost dot in the domain
// run that is followed by at least two letters (the regex's greedy domain
// backtracks to precisely that dot), with the match ending after the
// following letter run. Cards use the regex, applied to each stretch of
// text between emails: neither emails nor cards can cross a [KEY] or
// [EMAIL] placeholder, and the placeholder brackets are non-word
// characters, so segment-local card replacement matches whole-text
// replacement byte for byte.

function makeTable(extra) {
  const table = new Uint8Array(256);
  for (let c = 48; c <= 57; c++) table[c] = 1; // 0-9
  for (let c = 65; c <= 90; c++) table[c] = 1; // A-Z
  for (let c = 97; c <= 122; c++) table[c] = 1; // a-z
  for (const ch of extra) table[ch.charCodeAt(0)] = 1;
  return table;
}

const LETTER = makeTable('');
LETTER.fill(0, 48, 58); // letters only, no digits
const LOCAL = makeTable('._%+-');
const DOMAIN = makeTable('.-');

const KEY = /(?:sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g;
const CARD = /\b\d{4}[- ]?\d{4}[- ]?\d{4}[- ]?\d{4}\b/g;

// Replace emails, then cards in the stretches between them, in text that
// has already had its keys replaced.
function redactEmailsAndCards(text) {
  let out = '';
  let last = 0; // start of the stretch not yet emitted
  let pos = 0; // where the search for the next '@' resumes
  for (;;) {
    const at = text.indexOf('@', pos);
    if (at === -1) break;
    // Local part: the run of local characters ending at the '@', not
    // reaching back into an email already emitted.
    let start = at;
    while (start > last && LOCAL[text.charCodeAt(start - 1)]) start--;
    if (start === at) {
      pos = at + 1;
      continue;
    }
    // Domain run, remembering the rightmost usable dot: at least one
    // domain character before it and at least two letters after it.
    let dot = -1;
    let j = at + 1;
    let c;
    while (j < text.length && DOMAIN[(c = text.charCodeAt(j))]) {
      if (
        c === 46 && // '.'
        j > at + 1 &&
        j + 2 < text.length &&
        LETTER[text.charCodeAt(j + 1)] &&
        LETTER[text.charCodeAt(j + 2)]
      ) {
        dot = j;
      }
      j++;
    }
    if (dot === -1) {
      pos = at + 1;
      continue;
    }
    // The match ends after the letter run following that dot.
    let end = dot + 1;
    while (end < text.length && LETTER[text.charCodeAt(end)]) end++;
    out += text.slice(last, start).replace(CARD, '[CARD]') + '[EMAIL]';
    last = end;
    pos = end;
  }
  return out + text.slice(last).replace(CARD, '[CARD]');
}

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir).find((f) => f.endsWith('.in'));
const text = readFileSync(inDir + '/' + name, 'latin1');
const out = redactEmailsAndCards(text.replace(KEY, '[KEY]'));
writeFileSync(outDir + '/' + name.slice(0, -3) + '.out', out, 'latin1');
