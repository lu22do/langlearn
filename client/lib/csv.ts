export interface ImportedSnippetRow {
  rawText: string;
  sourceContext: string;
  translation: string;
}

function detectDelimiter(text: string): string {
  const firstLine = text.split(/\r?\n/).find((line) => line.trim().length > 0) || "";
  let inQuotes = false;
  const counts: Record<string, number> = { ",": 0, ";": 0, "\t": 0 };

  for (let i = 0; i < firstLine.length; i++) {
    const ch = firstLine[i];
    if (ch === '"') {
      if (inQuotes && firstLine[i + 1] === '"') {
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (!inQuotes && ch in counts) {
      counts[ch]++;
    }
  }

  if (counts[","] > 0) return ",";
  if (counts[";"] > 0) return ";";
  if (counts["\t"] > 0) return "\t";
  return ",";
}

/**
 * Parses CSV text (RFC 4180 compliant, supporting quoted fields, escaped quotes,
 * multiline values, UTF-8 BOM, and comma/semicolon/tab delimiters).
 */
export function parseCsv(rawInput: string): string[][] {
  const input = rawInput.replace(/^\uFEFF/, "");
  if (!input.trim()) return [];

  const delimiter = detectDelimiter(input);
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = "";
  let inQuotes = false;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];

    if (inQuotes) {
      if (ch === '"') {
        if (input[i + 1] === '"') {
          currentField += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      currentRow.push(currentField);
      currentField = "";
    } else if (ch === "\r" || ch === "\n") {
      if (ch === "\r" && input[i + 1] === "\n") {
        i++;
      }
      currentRow.push(currentField);
      currentField = "";
      if (currentRow.some((cell) => cell.trim().length > 0)) {
        rows.push(currentRow);
      }
      currentRow = [];
    } else {
      currentField += ch;
    }
  }

  currentRow.push(currentField);
  if (currentRow.some((cell) => cell.trim().length > 0)) {
    rows.push(currentRow);
  }

  return rows;
}

const HEADER_Col0 = new Set([
  "word",
  "words",
  "sentence",
  "word/sentence",
  "snippet",
  "term",
  "text",
  "expression",
  "rawtext",
  "raw_text",
]);

const HEADER_Col1_2 = new Set([
  "context",
  "context phrase",
  "context_phrase",
  "sourcecontext",
  "source_context",
  "phrase",
  "example",
  "translation",
  "english",
  "meaning",
]);

export function looksLikeHeaderRow(row: string[]): boolean {
  if (!row || row.length === 0) return false;
  const c0 = (row[0] || "").trim().toLowerCase();
  const c1 = (row[1] || "").trim().toLowerCase();
  const c2 = (row[2] || "").trim().toLowerCase();
  return HEADER_Col0.has(c0) && (HEADER_Col1_2.has(c1) || HEADER_Col1_2.has(c2) || row.length === 1);
}

export function rowsToSnippets(rows: string[][], skipHeader: boolean): ImportedSnippetRow[] {
  const dataRows = skipHeader ? rows.slice(1) : rows;
  const result: ImportedSnippetRow[] = [];

  for (const row of dataRows) {
    const rawText = (row[0] || "").trim();
    if (!rawText) continue;
    const sourceContext = (row[1] || "").trim();
    const translation = (row[2] || "").trim();
    result.push({ rawText, sourceContext, translation });
  }

  return result;
}
