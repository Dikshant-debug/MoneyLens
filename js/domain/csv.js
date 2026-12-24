"use strict";
function parseCSV(text) {
  const first = text.split(/\r?\n/, 1)[0],
    delim = [",", ";", "\t", "|"].map(d => [d, first.split(d).length]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = [];
  let row = [],
    cell = "",
    q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += c;
    } else if (c === '"') q = true;
    else if (c === delim) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (c === "\r" && text[i + 1] === "\n") i++;
      row.push(cell);
      cell = "";
      if (row.some(x => x.trim())) rows.push(row);
      row = [];
    } else cell += c;
  }
  row.push(cell);
  if (row.some(x => x.trim())) rows.push(row);
  return rows;
}
const MON = {
  jan: 1,
  feb: 2,
  mar: 3,
  apr: 4,
  may: 5,
  jun: 6,
  jul: 7,
  aug: 8,
  sep: 9,
  oct: 10,
  nov: 11,
  dec: 12,
};
function parseDate(s) {
  s = String(s || "")
    .trim()
    .replace(/\s+\d{1,2}:\d{2}.*$/, "");
  let m, y, mo, d;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})$/))) [y, mo, d] = [+m[1], +m[2], +m[3]];
  else if ((m = s.match(/^(\d{1,2})[-/. ]([A-Za-z]{3})[a-z]*[-/. ,]+(\d{2,4})$/)))
    [d, mo, y] = [+m[1], MON[m[2].toLowerCase()], +m[3]];
  else if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})$/))) [d, mo, y] = [+m[1], +m[2], +m[3]];
  else return null;
  if (y < 100) y += 2000;
  if (!mo || mo > 12 || d > 31 || d < 1) return null;
  return `${y}-${pad(mo)}-${pad(d)}`;
}
function parseAmt(s) {
  s = String(s ?? "").trim();
  if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || /^-/.test(s) || /\bDr\b/i.test(s);
  const n = parseFloat(s.replace(/[^\d.]/g, ""));
  return isNaN(n) ? null : neg ? -n : n;
}
