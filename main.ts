// Fastest Bulk IBAN Checksum Validator in Node
// SPDX-License-Identifier: MIT
//
// One pass over the input bytes; no string is built per line, no regex,
// no BigInt. Spaces are skipped as bytes arrive and letters are folded
// with `b |= 32` (digits and punctuation keep their value under that OR,
// and every byte it could move still lands outside a-z, so only ASCII
// letters fold). The mod-97 check runs on the rearranged IBAN (first
// four characters moved to the end): the tail, from position 4 on, is
// reduced incrementally while scanning -- two digits at a time where
// they come in pairs -- and the head (the two country letters expanded
// to 10-35 plus the two check digits, a six-digit number) is folded in
// at the end of the line as tail * 10^6 + head. Keeping the running
// remainder under 97 keeps every intermediate a small integer, which
// measured faster than batching the reduction. A line whose answer is
// decided early (a bad character, or a 35th character) is skipped to
// its newline with the native indexOf. Answers are written as bytes
// into one preallocated buffer and written to disk once.

import { readFileSync, readdirSync, writeFileSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';

let inName = '';
for (const name of readdirSync(inDir)) {
  if (name.endsWith('.in')) { inName = name; break; }
}
const buf = readFileSync(inDir + '/' + inName);
const n = buf.length;

// Worst answer is 11 bytes ("XX INVALID\n"); input lines average far
// more than 22 bytes, so this estimate almost never needs to grow.
let cap = (n >> 1) + 64;
let out = Buffer.allocUnsafe(cap);
let o = 0;

let i = 0;
while (i < n) {
  let pos = 0;   // non-space characters seen on this line
  let c0 = 0;    // first country letter (upper-case byte)
  let c1 = 0;    // second country letter
  let head = 0;  // expanded first four characters as a number
  let acc = 0;   // running mod-97 remainder of the tail
  let bad = 0;   // 1 = answer fixed as XX INVALID, 2 = CC INVALID
  let b = 0;

  // Head: the first four non-space characters, CC then two check digits.
  while (pos < 4 && i < n) {
    b = buf[i++];
    if (b === 10) break;
    if (b === 32) continue;
    b |= 32;
    if (pos < 2) {
      if (b >= 97 && b <= 122) {
        if (pos === 0) { c0 = b - 32; head = b - 87; }
        else { c1 = b - 32; head = head * 100 + (b - 87); }
      } else { bad = 1; break; }
    } else if (b >= 48 && b <= 57) {
      head = head * 10 + (b - 48);
    } else { bad = 2; break; }
    pos++;
  }

  // Tail: everything after the check digits, letters worth 10-35.
  if (bad === 0 && pos === 4) {
    while (i < n) {
      b = buf[i++];
      if (b === 10) break;
      if (b === 32) continue;
      b |= 32;
      if (b >= 48 && b <= 57) {
        const b2 = i < n ? buf[i] : 10;
        if (b2 >= 48 && b2 <= 57) {
          i++;
          acc = (acc * 100 + (b - 48) * 10 + (b2 - 48)) % 97;
          pos += 2;
        } else {
          acc = (acc * 10 + (b - 48)) % 97;
          pos++;
        }
      } else if (b >= 97 && b <= 122) {
        acc = (acc * 100 + (b - 87)) % 97;
        pos++;
      } else { bad = 2; break; }
      if (pos > 34) { bad = 2; break; }  // longer than any IBAN
    }
  }

  if (bad !== 0) {
    // The answer is already decided; skip the rest of the line natively.
    const nl = buf.indexOf(10, i);
    i = nl === -1 ? n : nl + 1;
  }

  if (o + 11 > cap) {
    const bigger = Buffer.allocUnsafe(cap * 2);
    out.copy(bigger, 0, 0, o);
    out = bigger;
    cap *= 2;
  }

  if (bad === 1 || pos < 2) {
    out[o++] = 88; out[o++] = 88; out[o++] = 32;  // "XX "
    out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
    out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
  } else {
    out[o++] = c0; out[o++] = c1; out[o++] = 32;
    if (bad === 0 && pos >= 15 && (acc * 1000000 + head) % 97 === 1) {
      out[o++] = 86; out[o++] = 65; out[o++] = 76; out[o++] = 73;
      out[o++] = 68; out[o++] = 10;               // "VALID\n"
    } else {
      out[o++] = 73; out[o++] = 78; out[o++] = 86; out[o++] = 65;
      out[o++] = 76; out[o++] = 73; out[o++] = 68; out[o++] = 10;
    }
  }
}

writeFileSync(outDir + '/' + inName.slice(0, -3) + '.out', out.subarray(0, o), { mode: 0o644 });
