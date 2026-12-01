/**
 * Format converters & text auto-detection for JSONL/NDJSON, YAML, and JSON <-> CSV.
 */

export type DetectedTextKind = 'json' | 'jsonl' | 'yaml' | 'csv' | 'unknown';

export interface ConversionResult {
  jsonText: string;
  itemCount?: number;
}

/**
 * Parses JSONL / NDJSON text into a formatted JSON array string.
 */
export function parseJsonlToJson(text: string): ConversionResult {
  const lines = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');
  const items: unknown[] = [];

  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i].trim();
    if (!trimmed) continue;
    try {
      items.push(JSON.parse(trimmed));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Invalid JSON';
      throw new Error(`JSONL parse error on line ${i + 1}: ${msg}`);
    }
  }

  return {
    jsonText: JSON.stringify(items, null, 2),
    itemCount: items.length,
  };
}

/**
 * Lightweight zero-dependency YAML parser supporting objects, lists, inline collections,
 * quoted strings, numbers, booleans, nulls, and block scalars (| / >).
 */
export function parseYaml(text: string): unknown {
  const rawLines = text.replace(/^\uFEFF/, '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n');

  interface YLine {
    indent: number;
    text: string;
    lineNum: number;
  }

  const lines: YLine[] = [];
  for (let i = 0; i < rawLines.length; i++) {
    const raw = rawLines[i];
    const stripped = stripYamlComment(raw);
    const trimmed = stripped.trim();
    if (!trimmed || trimmed === '---' || trimmed === '...') continue;
    const indent = raw.length - raw.trimStart().length;
    lines.push({ indent, text: trimmed, lineNum: i + 1 });
  }

  if (lines.length === 0) return null;

  const [val] = parseYamlNode(lines, 0, lines[0].indent);
  return val;
}

export function parseYamlToJson(text: string): ConversionResult {
  const parsed = parseYaml(text);
  return {
    jsonText: JSON.stringify(parsed, null, 2),
  };
}

function parseYamlNode(lines: { indent: number; text: string; lineNum: number }[], idx: number, baseIndent: number): [unknown, number] {
  if (idx >= lines.length) return [null, idx];
  const first = lines[idx];

  if (first.text === '-' || first.text.startsWith('- ')) {
    return parseYamlList(lines, idx, first.indent);
  }
  if (findMappingColon(first.text) !== -1) {
    return parseYamlMap(lines, idx, baseIndent);
  }
  return [parseYamlScalar(first.text), idx + 1];
}

function parseYamlList(lines: { indent: number; text: string; lineNum: number }[], idx: number, listIndent: number): [unknown[], number] {
  const arr: unknown[] = [];
  while (idx < lines.length) {
    const cur = lines[idx];
    if (cur.indent < listIndent) break;
    if (cur.indent > listIndent) break;
    if (cur.text !== '-' && !cur.text.startsWith('- ')) break;

    const rest = cur.text === '-' ? '' : cur.text.slice(2).trim();
    if (rest === '') {
      idx++;
      if (idx < lines.length && lines[idx].indent > listIndent) {
        const [child, nextIdx] = parseYamlNode(lines, idx, lines[idx].indent);
        arr.push(child);
        idx = nextIdx;
      } else {
        arr.push(null);
      }
      continue;
    }

    // Inline map item like `- name: Alice`
    const colon = findMappingColon(rest);
    if (colon !== -1) {
      const virtualIndent = cur.indent + 2;
      const synthetic = [
        { indent: virtualIndent, text: rest, lineNum: cur.lineNum },
        ...lines.slice(idx + 1),
      ];
      const [obj, consumed] = parseYamlMap(synthetic, 0, virtualIndent);
      arr.push(obj);
      idx = idx + consumed;
      continue;
    }

    arr.push(parseYamlScalar(rest));
    idx++;
  }
  return [arr, idx];
}

function parseYamlMap(lines: { indent: number; text: string; lineNum: number }[], idx: number, mapIndent: number): [Record<string, unknown>, number] {
  const obj: Record<string, unknown> = {};
  while (idx < lines.length) {
    const cur = lines[idx];
    if (cur.indent < mapIndent) break;
    if (cur.indent > mapIndent) break;
    if (cur.text === '-' || cur.text.startsWith('- ')) break;

    const colon = findMappingColon(cur.text);
    if (colon === -1) break;

    const key = unquoteYaml(cur.text.slice(0, colon).trim());
    const valPart = cur.text.slice(colon + 1).trim();

    if (valPart === '|' || valPart === '>') {
      const fold = valPart === '>';
      idx++;
      const blockLines: string[] = [];
      const blockIndent = idx < lines.length ? lines[idx].indent : mapIndent + 2;
      while (idx < lines.length && lines[idx].indent >= blockIndent && lines[idx].indent > mapIndent) {
        blockLines.push(lines[idx].text);
        idx++;
      }
      obj[key] = fold ? blockLines.join(' ') : blockLines.join('\n');
      continue;
    }

    if (valPart === '') {
      idx++;
      if (idx < lines.length && lines[idx].indent > mapIndent) {
        const [child, nextIdx] = parseYamlNode(lines, idx, lines[idx].indent);
        obj[key] = child;
        idx = nextIdx;
      } else {
        obj[key] = null;
      }
      continue;
    }

    obj[key] = parseYamlScalar(valPart);
    idx++;
  }
  return [obj, idx];
}

function findMappingColon(text: string): number {
  let inSingle = false;
  let inDouble = false;
  let depth = 0;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && (i === 0 || text[i - 1] !== '\\')) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '[' || ch === '{') depth++;
      else if (ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
      else if (ch === ':' && depth === 0 && (i + 1 === text.length || text[i + 1] === ' ')) {
        return i;
      }
    }
  }
  return -1;
}

function stripYamlComment(line: string): string {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && (i === 0 || line[i - 1] !== '\\')) inDouble = !inDouble;
    else if (ch === '#' && !inSingle && !inDouble && (i === 0 || line[i - 1] === ' ' || line[i - 1] === '\t')) {
      return line.slice(0, i);
    }
  }
  return line;
}

function unquoteYaml(s: string): string {
  if (s.length >= 2) {
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      return s.slice(1, -1);
    }
  }
  return s;
}

function parseYamlScalar(raw: string): unknown {
  const s = raw.trim();
  if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
    return unquoteYaml(s);
  }
  if (s.startsWith('[') && s.endsWith(']')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return [];
    return splitTopLevel(inner, ',').map((part) => parseYamlScalar(part));
  }
  if (s.startsWith('{') && s.endsWith('}')) {
    const inner = s.slice(1, -1).trim();
    if (!inner) return {};
    const out: Record<string, unknown> = {};
    for (const part of splitTopLevel(inner, ',')) {
      const c = findMappingColon(part);
      if (c !== -1) {
        out[unquoteYaml(part.slice(0, c).trim())] = parseYamlScalar(part.slice(c + 1));
      }
    }
    return out;
  }
  if (s === 'null' || s === '~') return null;
  if (s === 'true') return true;
  if (s === 'false') return false;
  if (/^-?\d+(?:\.\d+)?$/.test(s)) {
    const n = Number(s);
    if (!Number.isNaN(n)) return n;
  }
  return s;
}

function splitTopLevel(s: string, sep: string): string[] {
  const parts: string[] = [];
  let inSingle = false;
  let inDouble = false;
  let depth = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "'" && !inDouble) inSingle = !inSingle;
    else if (ch === '"' && !inSingle && (i === 0 || s[i - 1] !== '\\')) inDouble = !inDouble;
    else if (!inSingle && !inDouble) {
      if (ch === '[' || ch === '{') depth++;
      else if (ch === ']' || ch === '}') depth = Math.max(0, depth - 1);
      else if (ch === sep && depth === 0) {
        parts.push(s.slice(start, i));
        start = i + 1;
      }
    }
  }
  parts.push(s.slice(start));
  return parts;
}

/**
 * Converts a JSON array of objects (or primitives) into an RFC 4180 CSV string.
 * Returns null if the value cannot be represented as a table.
 */
export function jsonArrayToCsv(data: unknown): string | null {
  if (!Array.isArray(data) || data.length === 0) return null;

  const isObjArray = data.some((item) => item !== null && typeof item === 'object' && !Array.isArray(item));

  if (!isObjArray) {
    const lines = ['value', ...data.map((v) => escapeCsvField(formatCsvCell(v)))];
    return lines.join('\n');
  }

  const headerSet = new Set<string>();
  const headers: string[] = [];
  for (const item of data) {
    if (item && typeof item === 'object' && !Array.isArray(item)) {
      for (const k of Object.keys(item as Record<string, unknown>)) {
        if (!headerSet.has(k)) {
          headerSet.add(k);
          headers.push(k);
        }
      }
    }
  }
  if (headers.length === 0) return null;

  const rows: string[] = [headers.map(escapeCsvField).join(',')];
  for (const item of data) {
    const rec = item && typeof item === 'object' && !Array.isArray(item) ? (item as Record<string, unknown>) : {};
    const cells = headers.map((h) => escapeCsvField(formatCsvCell(rec[h])));
    rows.push(cells.join(','));
  }
  return rows.join('\n');
}

function formatCsvCell(val: unknown): string {
  if (val === null || val === undefined) return '';
  if (typeof val === 'object') return JSON.stringify(val);
  return String(val);
}

function escapeCsvField(str: string): string {
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

/**
 * Heuristically detects the format of pasted raw text.
 */
export function detectTextFormat(text: string): DetectedTextKind {
  const trimmed = text.trim();
  if (!trimmed) return 'unknown';

  // 1. Standard JSON
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch {
      // Could be JSONL (multiple JSON objects per line)
    }
  }

  const nonEmptyLines = trimmed
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  // 2. JSONL / NDJSON
  if (nonEmptyLines.length >= 2 && nonEmptyLines.every((l) => l.startsWith('{') || l.startsWith('['))) {
    try {
      for (const l of nonEmptyLines.slice(0, 10)) {
        JSON.parse(l);
      }
      return 'jsonl';
    } catch {
      // ignore
    }
  }

  // 3. CSV / TSV (multi-line with consistent delimiter)
  if (nonEmptyLines.length >= 2) {
    for (const delim of ['\t', ',', ';']) {
      const firstCount = nonEmptyLines[0].split(delim).length;
      if (firstCount >= 2 && nonEmptyLines.slice(1, 5).every((l) => l.split(delim).length === firstCount)) {
        return 'csv';
      }
    }
  }

  // 4. YAML (key: value or list items)
  if (nonEmptyLines.some((l) => findMappingColon(l) !== -1 || l.startsWith('- '))) {
    try {
      const parsed = parseYaml(trimmed);
      if (parsed !== null && typeof parsed === 'object') {
        return 'yaml';
      }
    } catch {
      // ignore
    }
  }

  return 'unknown';
}
