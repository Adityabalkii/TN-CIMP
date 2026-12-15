// scripts/fetch-district-map.mjs
// Fetches the Wikipedia list of Tamil Nadu assembly constituencies
// and extracts a Constituency -> District mapping, correctly handling
// merged (rowspan) cells like "District" that Wikipedia doesn't repeat.

import * as cheerio from "cheerio";
import fs from "fs";

const URL =
  "https://en.wikipedia.org/wiki/List_of_constituencies_of_the_Tamil_Nadu_Legislative_Assembly";

function expandRow($, row, colCount, pending) {
  const result = new Array(colCount).fill(undefined);
  const cells = $(row).find("td, th").toArray();
  let colPtr = 0;
  let cellPtr = 0;

  while (colPtr < colCount) {
    if (pending[colPtr] && pending[colPtr].remaining > 0) {
      result[colPtr] = pending[colPtr].value;
      pending[colPtr].remaining--;
      colPtr++;
      continue;
    }
    if (cellPtr >= cells.length) break;

    const $cell = $(cells[cellPtr]);
    const text = $cell.text().trim();
    const rowspan = parseInt($cell.attr("rowspan") || "1", 10);
    const colspan = parseInt($cell.attr("colspan") || "1", 10);

    for (let c = 0; c < colspan && colPtr < colCount; c++) {
      result[colPtr] = text;
      if (rowspan > 1) {
        pending[colPtr] = { value: text, remaining: rowspan - 1 };
      }
      colPtr++;
    }
    cellPtr++;
  }
  return result;
}

async function main() {
  console.log("Fetching Wikipedia page...");
  const res = await fetch(URL, {
    headers: { "User-Agent": "Mozilla/5.0 (compatible; TNCIMP-datafetch/1.0)" },
  });
  if (!res.ok) throw new Error(`Fetch failed with status ${res.status}`);

  const html = await res.text();
  const $ = cheerio.load(html);
  const table = $("table.wikitable").first();

  const headerRow = table.find("tr").first();
  const headerPending = new Array(20).fill(null);
  const rawHeader = expandRow($, headerRow, 20, headerPending).filter(Boolean);
  const colCount = rawHeader.length;

  console.log("Detected columns:", rawHeader);

  const constituencyCol = rawHeader.findIndex(
    (h) => h.toLowerCase().trim() === "constituency"
  );
  const districtCol = rawHeader.findIndex((h) =>
    h.toLowerCase().includes("district")
  );

  console.log(`Constituency column index: ${constituencyCol}`);
  console.log(`District column index: ${districtCol}`);

  const pending = new Array(colCount).fill(null);
  const map = {};
  const rows = table.find("tr").slice(1); // skip header

  rows.each((_, row) => {
    const expanded = expandRow($, row, colCount, pending);
    const name = expanded[constituencyCol];
    const district = expanded[districtCol];
    if (name && district && !/^\d+$/.test(name)) {
      map[name.trim()] = district.trim();
    }
  });

  console.log(`Extracted ${Object.keys(map).length} constituency->district pairs.`);
  console.log("Sample of first 8 entries:");
  console.log(Object.entries(map).slice(0, 8));

  fs.writeFileSync(
    "data/constituency-district-map.json",
    JSON.stringify(map, null, 2)
  );
  console.log("Saved to data/constituency-district-map.json");
}

main().catch((err) => {
  console.error("Script failed:", err.message);
  process.exit(1);
});