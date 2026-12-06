// Detects duplicate object keys in raw JSON text. `JSON.parse` silently keeps the
// last occurrence of a duplicate key, so this scans the source instead.

export function findDuplicateObjectKeys(jsonText: string): string[] {
  const duplicates: string[] = [];
  const objectKeySets: Set<string>[] = [new Set()];

  let i = 0;
  const n = jsonText.length;

  while (i < n) {
    const ch = jsonText[i];

    if (ch === '"') {
      const { value, nextIndex } = readString(jsonText, i);
      let k = nextIndex;
      while (k < n && isWhitespace(jsonText[k])) k += 1;

      if (jsonText[k] === ':') {
        const current = objectKeySets[objectKeySets.length - 1];
        if (current.has(value)) {
          duplicates.push(value);
        } else {
          current.add(value);
        }
        i = k + 1;
      } else {
        i = nextIndex;
      }
      continue;
    }

    if (ch === '{') {
      objectKeySets.push(new Set());
      i += 1;
      continue;
    }

    if (ch === '}') {
      objectKeySets.pop();
      i += 1;
      continue;
    }

    i += 1;
  }

  return duplicates;
}

function readString(text: string, start: number): { value: string; nextIndex: number } {
  let value = '';
  let i = start + 1;

  while (i < text.length && text[i] !== '"') {
    if (text[i] === '\\' && text[i + 1] !== undefined) {
      value += text[i + 1];
      i += 2;
      continue;
    }
    value += text[i];
    i += 1;
  }

  return { value, nextIndex: i + 1 };
}

function isWhitespace(ch: string): boolean {
  return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r';
}
