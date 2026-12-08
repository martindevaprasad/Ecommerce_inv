/** Minimal CSV reader/writer: quoted fields, embedded newlines, BOM, and comma / semicolon / tab files. */

export interface CsvTable {
  headers: string[];
  rows: string[][];
}

function detectDelimiter(firstLine: string) {
  const count = (ch: string) => firstLine.split(ch).length - 1;
  const options: [string, number][] = [[",", count(",")], [";", count(";")], ["\t", count("\t")]];
  return options.sort((a, b) => b[1] - a[1])[0][0];
}

export function parseCsv(text: string): CsvTable {
  const src = text.replace(/^﻿/, "");
  const delimiter = detectDelimiter(src.slice(0, src.search(/\r?\n/) === -1 ? src.length : src.search(/\r?\n/)));
  const out: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === delimiter) {
      row.push(cell);
      cell = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      out.push(row);
      row = [];
      cell = "";
    } else cell += ch;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    out.push(row);
  }
  const nonEmpty = out.filter((r) => r.some((c) => c.trim() !== ""));
  const [headers = [], ...rows] = nonEmpty;
  return { headers: headers.map((h) => h.trim()), rows };
}

const escapeCell = (v: string) => (/[",\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v);

export function toCsv(headers: string[], rows: string[][]) {
  // The BOM makes Excel open the file as UTF-8, so names in Tamil or Hindi survive.
  return "﻿" + [headers, ...rows].map((r) => r.map((c) => escapeCell(c ?? "")).join(",")).join("\r\n");
}

export function downloadCsv(filename: string, headers: string[], rows: string[][]) {
  const url = URL.createObjectURL(new Blob([toCsv(headers, rows)], { type: "text/csv;charset=utf-8" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
