# Fastest Log Secret Redactor: Mask PII & Keys

[![make.fun](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![rank](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/TINYIUS/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)
[![reward](https://make.fun/badge/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/TINYIUS/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f)

Entry for the make.fun bounty
[Fastest Log Secret Redactor: Mask PII & Keys](https://make.fun/bounty/u-bryanphan-fastest-log-secret-redactor-mask-pii-keys-6f4a7b4f).

`main.ts` (Node.js 22, standard library only) reads the log from
`/input/<id>.in` (or `$MAKEFUN_INPUT_DIR`) and writes the sanitized log to
`/output/<id>.out` (or `$MAKEFUN_OUTPUT_DIR`), replacing in order:

1. API keys matching `/(sk|pk|mfk)_[A-Za-z0-9_-]{12,}/g` with `[KEY]`
2. Email addresses matching `/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g` with `[EMAIL]`
3. Card numbers matching `/\b(?:\d{4}[- ]?){3}\d{4}\b/g` with `[CARD]`

leaving every other byte exactly as it was.

## How it is fast

The file is handled as a latin1 string, so bytes round-trip exactly while
UTF-8 decode/encode work is skipped (every pattern character is ASCII).
Keys and cards use the regexes themselves, which V8 scans very quickly.
The email regex is the slow pass — it tries a local part at almost every
position — so emails are instead found by anchoring on `@` with `indexOf`
and expanding left and right with lookup tables, which is exactly
equivalent to the regex's leftmost-greedy semantics. Card replacement runs
on each stretch of text between emails, since neither pattern can cross a
`[KEY]` or `[EMAIL]` placeholder. On the 1.8 MB practice log the three
passes take roughly 9 ms in-process, against roughly 110 ms for the three
plain regex replacements.
