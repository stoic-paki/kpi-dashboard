export type StatRow = {
  store: string;
  date: string;
  sales: number;
  target: number;
  activations: number;
  upgrades: number;
  accessories: number;
  laborHours: number;
};

export type ParseResult = {
  rows: StatRow[];
  errors: string[];
  errorCount: number;
};

const MAX_ERRORS = 10;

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

const norm = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]/g, "");

export function parseCsv(input: string): string[][] {
  const text = input.replace(/^\uFEFF/, "");
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  let afterQuote = false;

  for (let i = 0; i < text.length; i++) {
    const c = text[i];

    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
          afterQuote = true;
        }
      } else {
        field += c;
      }
      continue;
    }

    if (afterQuote) {
      if (c === ",") {
        row.push(field);
        field = "";
        afterQuote = false;
      } else if (c === "\n" || c === "\r") {
        if (c === "\r" && text[i + 1] === "\n") i++;
        row.push(field);
        rows.push(row);
        row = [];
        field = "";
        afterQuote = false;
      } else if (c !== " " && c !== "\t") {
        throw new Error(
          "Malformed CSV: unexpected character after closing quote."
        );
      }
      continue;
    }

    if (c === '"') {
      if (field.length !== 0) {
        throw new Error(
          "Malformed CSV: quote inside an unquoted field."
        );
      }
      inQuotes = true;
    } else if (c === ",") {
      row.push(field);
      field = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += c;
    }
  }

  if (inQuotes) {
    throw new Error("Malformed CSV: unclosed quoted field.");
  }

  if (field !== "" || row.length > 0 || afterQuote) {
    row.push(field);
    rows.push(row);
  }

  return rows.filter((r) => r.some((f) => f.trim() !== ""));
}

function normalizeDate(raw: string): string | null {
  const value = raw.trim();
  let year: number;
  let month: number;
  let day: number;

  let match = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(value);

  if (match) {
    year = Number(match[1]);
    month = Number(match[2]);
    day = Number(match[3]);
  } else {
    match = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value);

    if (!match) return null;

    month = Number(match[1]);
    day = Number(match[2]);
    year = Number(match[3]);
  }

  if (year < 2000 || year > 2100) return null;

  const date = new Date(Date.UTC(year, month - 1, day));

  if (
    date.getUTCFullYear() !== year ||
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day
  ) {
    return null;
  }

  return date.toISOString().slice(0, 10);
}

function parseNumber(raw: string): number | null {
  const value = raw.trim().replace(/[$,\s]/g, "");

  if (!/^-?\d+(\.\d+)?$/.test(value)) return null;

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

export function parseStatsCsv(
  text: string,
  maxRows: number
): ParseResult {
  const errors: string[] = [];
  let errorCount = 0;

  const fail = (message: string) => {
    errorCount++;

    if (errors.length < MAX_ERRORS) {
      errors.push(message);
    }
  };

  let table: string[][];

  try {
    table = parseCsv(text);
  } catch (error) {
    fail(
      error instanceof Error
        ? error.message
        : "Malformed CSV file."
    );

    return { rows: [], errors, errorCount };
  }

  if (table.length < 2) {
    fail("The file needs a header row and at least one data row.");
    return { rows: [], errors, errorCount };
  }

  const header = table[0].map(norm);
  const col = {} as Record<keyof StatRow, number>;
  const missing: string[] = [];

  for (const key of Object.keys(ALIASES) as (keyof StatRow)[]) {
    const matches = header
      .map((value, index) =>
        ALIASES[key].includes(value) ? index : -1
      )
      .filter((index) => index !== -1);

    if (matches.length === 0) {
      missing.push(key);
    } else if (matches.length > 1) {
      fail("Duplicate column for " + key + ".");
    } else {
      col[key] = matches[0];
    }
  }

  if (missing.length > 0) {
    fail("Missing column(s): " + missing.join(", ") + ".");
  }

  if (errorCount > 0) {
    return { rows: [], errors, errorCount };
  }

  const body = table.slice(1);

  if (body.length > maxRows) {
    fail(
      "Too many rows: " +
        body.length +
        ". The limit is " +
        maxRows +
        " per upload."
    );

    return { rows: [], errors, errorCount };
  }

  const rows: StatRow[] = [];
  const seen = new Map<string, number>();

  body.forEach((cells, index) => {
    const line = index + 2;
    let ok = true;

    const bad = (message: string) => {
      ok = false;
      fail("Row " + line + ": " + message);
    };

    if (cells.length > header.length) {
      bad("contains more columns than the header.");
    }

    const get = (key: keyof StatRow) =>
      (cells[col[key]] ?? "").trim();

    const store = get("store");

    if (!store) {
      bad("store is empty.");
    } else if (store.length > 100) {
      bad("store name is longer than 100 characters.");
    }

    const date = normalizeDate(get("date"));

    if (!date) {
      bad(
        'date "' +
          get("date") +
          '" is not valid. Use YYYY-MM-DD or MM/DD/YYYY.'
      );
    }

    const readNum = (
      key:
        | "sales"
        | "target"
        | "activations"
        | "upgrades"
        | "accessories"
        | "laborHours",
      options: { int?: boolean; max: number }
    ): number => {
      const number = parseNumber(get(key));

      if (number === null) {
        bad(key + ' "' + get(key) + '" is not a number.');
        return 0;
      }

      if (number < 0) {
        bad(key + " cannot be negative.");
        return 0;
      }

      if (options.int && !Number.isInteger(number)) {
        bad(key + " must be a whole number.");
        return 0;
      }

      if (number >= options.max) {
        bad(key + " is too large.");
        return 0;
      }

      return options.int
        ? number
        : Math.round(number * 100) / 100;
    };

    const sales = readNum("sales", { max: 1e8 });
    const target = readNum("target", { max: 1e8 });
    const activations = readNum("activations", {
      int: true,
      max: 1e6,
    });
    const upgrades = readNum("upgrades", {
      int: true,
      max: 1e6,
    });
    const accessories = readNum("accessories", { max: 1e8 });
    const laborHours = readNum("laborHours", { max: 1e4 });

    if (ok && date) {
      const key = store + "|" + date;
      const first = seen.get(key);

      if (first !== undefined) {
        bad(
          store +
            " on " +
            date +
            " already appears on row " +
            first +
            "."
        );
      } else {
        seen.set(key, line);

        rows.push({
          store,
          date,
          sales,
          target,
          activations,
          upgrades,
          accessories,
          laborHours,
        });
      }
    }
  });

  return { rows, errors, errorCount };
}