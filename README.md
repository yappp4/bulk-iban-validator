# bulk-iban-validator

[![make.fun · u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/yappp4/bulk-iban-validator/rank.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/yappp4/bulk-iban-validator/reward.svg)](https://make.fun/bounty/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9)

A bulk IBAN checksum validator in Node.js, built for make.fun's
"Fastest Bulk IBAN Checksum Validator in Node" bounty. It reads the one
`.in` file in the input directory (`MAKEFUN_INPUT_DIR`, falling back to
`/input`) and writes one answer per input line to the matching `.out`
file in the output directory (`MAKEFUN_OUTPUT_DIR`, falling back to
`/output`): the two country letters (or `XX` when the line does not
start with two ASCII letters), a space, and `VALID` or `INVALID`.
Spaces are stripped and letters upper-cased first; a line is valid when
it is 15–34 characters, matches `^[A-Z]{2}\d{2}[A-Z0-9]+$`, and the
rearranged number (first four characters moved to the end, letters
worth 10–35) is 1 mod 97. Empty lines and lines of spaces answer
`XX INVALID`.

## How it is fast

The whole input is read once and scanned as bytes in a single pass —
no per-line strings, no regular expressions, no `BigInt`. Letters fold
to lower case with `b |= 32`, which leaves digits and punctuation
unchanged and never moves a non-letter into `a-z`. The head of each
line (country letters plus check digits) and the tail are scanned by
separate loops, so the hot tail loop carries no position branches.
The mod-97 remainder of the tail is reduced as characters arrive —
digit pairs in one step — and the expanded head is folded in at the
end of the line as `tail * 10^6 + head`. Keeping the remainder under
97 keeps every intermediate a small integer; on the practice set that
measured faster than batching the reduction, a lookup table, or
joining answer strings. A line whose answer is decided early (a bad
character, or a 35th character) is skipped to its newline with the
native `indexOf`. Answers accumulate as bytes in one preallocated
buffer and are written once.

Locally, the core scan processes the 95,189-line practice example in
about 38 ms, roughly 11× faster than a straightforward
string-and-`BigInt` implementation of the same rules measured beside
it, and it reproduces all three public examples exactly.

## Run it

```sh
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```

Node.js 22 or later; standard library only, nothing to install.

## License

MIT — see [LICENSE](LICENSE).
