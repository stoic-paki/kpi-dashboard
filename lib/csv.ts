// lib/csv.ts
// Pure CSV parsing and validation for the KPI dashboard upload.
// No database or framework imports, so it can be tested on its own.

export type StatRow = {
  store: string;
  date: string; // always normalized to YYYY-MM-DD
  sales: number;
  target: number;
  activations: number;
  upgrades: number;
  accessories: number;
  laborHours: number;
};

export type ParseResult = {
  rows: StatRow[];
  errors: string[]; // first MAX_ERRORS messages only
  errorCount: number; // total problems found
};

const MAX_ERRORS = 10;

// Accepted header names, compared after lowercasing and removing
// everything that is not a letter or digit.
const ALIASES: Record<keyof StatRow, string[]> = {
  store: ["store", "storename"],
  date: ["date"],
  sales: ["sales"],
  target: ["target", "salestarget"],
  activations: ["activations"],
  upgrades: ["upgrades"],
  accessories: ["accessories", "accessoryrevenue"],
  laborHours: ["laborhours", "hours"],
};

const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      rows.push(row);
      row = [];
    } else {
      field += c;
    }
  }
  if (field !== "" || row.length > 0) {
    row.push(field);
    rows.push(row);
  }
  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

function normalizeDate(raw: string): string | null {
  const v = raw.trim();
  let y: number, m: number, d: number;

  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(v);
  if (match) {
    y = +match[1];
    m = +match[2];
    d = +match[3];
  } else {
    // US style month/day/year, which is what Excel exports in the US
    match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(v);
    if (!match) return null;
    m = +match[1];
    d = +match[2];
    y = +match[3];
  }

  if (y < 2000 || y > 2100) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (
    dt.getUTCFullYear() !== y ||
    dt.getUTCMonth() !== m - 1 ||
    dt.getUTCDate() !== d
  ) {
    return null;
  }
  return dt.toISOString().slice(0, 10);
}

function parseNumber(raw: string): number | null {
  const v = raw.trim().replace(/[$,\s]/g, "");
  if (!/^-?\d+(\.\d+)?$/.test(v)) return null;
  return Number(v);
}

export function parseStatsCsv(text: string, maxRows: number): ParseResult {
  const errors: string[] = [];
  let errorCount = 0;
  const fail = (msg: string) => {
    errorCount++;
    if (errors.length < MAX_ERRORS) errors.push(msg);
  };

  const table = parseCsv(text);
  if (table.length < 2) {
    fail("The file needs a header row and at least one data row.");
    return { rows: [], errors, errorCount };
  }

  // Map each field to its column index
  const header = table[0].map(norm);
  const col = {} as Record<keyof StatRow, number>;
  const missing: string[] = [];
  for (const key of Object.keys(ALIASES) as (keyof StatRow)[]) {
    const idx = header.findIndex((h) => ALIASES[key].includes(h));
    if (idx === -1) missing.push(key);
    else col[key] = idx;
  }
  if (missing.length) {
    fail(`Missing column(s): ${missing.join(", ")}.`);
    return { rows: [], errors, errorCount };
  }

  const body = table.slice(1);
  if (body.length > maxRows) {
    fail(`Too many rows: ${body.length}. The limit is ${maxRows} per upload.`);
    return { rows: [], errors, errorCount };
  }

  const rows: StatRow[] = [];
  const seen = new Map<string, number>();

  body.forEach((cells, i) => {
    const line = i + 2; // header is line 1
    const get = (key: keyof StatRow) => (cells[col[key]] ?? "").trim();
    let ok = true;
    const bad = (msg: string) => {
      ok = false;
      fail(`Row ${line}: ${msg}`);
    };

    const store = get("store");
    if (!store) bad("store is empty.");
    else if (store.length > 100) bad("store name is longer than 100 characters.");

    const date = normalizeDate(get("date"));
    if (!date) bad(`date "${get("date")}" is not valid. Use YYYY-MM-DD or MM/DD/YYYY.`);

    const readNum = (
      key: "sales" | "target" | "activations" | "upgrades" | "accessories" | "laborHours",
      opts: { int?: boolean; max: number }
    ) => {
      const n = parseNumber(get(key));
      if (n === null) {
        bad(`${key} "${get(key)}" is not a number.`);
        return 0;
      }
      if (n < 0) {
        bad(`${key} cannot be negative.`);
        return 0;
      }
      if (opts.int && !Number.isInteger(n)) {
        bad(`${key} must be a whole number.`);
        return 0;
      }
      if (n >= opts.max) {
        bad(`${key} is too large.`);
        return 0;
      }
      return opts.int ? n : Math.round(n * 100) / 100;
    };

    const sales = readNum("sales", { max: 1e8 });
    const target = readNum("target", { max: 1e8 });
    const activations = readNum("activations", { int: true, max: 1e6 });
    const upgrades = readNum("upgrades", { int: true, max: 1e6 });
    const accessories = readNum("accessories", { max: 1e8 });
    const laborHours = readNum("laborHours", { max: 1e4 });

    if (ok && date) {
      const key = `${store}|${date}`;
      const first = seen.get(key);
      if (first !== undefined) {
        bad(`${store} on ${date} already appears on row ${first}.`);
      } else {
        seen.set(key, line);
        rows.push({ store, date, sales, target, activations, upgrades, accessories, laborHours });
      }
    }
  });

  return { rows, errors, errorCount };
}