import * as cheerio from "cheerio";
import * as turf from "@turf/turf";
import fs from "fs";

const URL =
  "https://en.wikipedia.org/wiki/List_of_constituencies_of_the_Tamil_Nadu_Legislative_Assembly";

const NAME_CORRECTIONS = {
  "Dr.Radhakrishnan Nagar": "Dr. Radhakrishnan Nagar",
  "Shozhinganallur": "Sholinganallur",
  "Sholinghur": "Sholingur",
  "Gudiyattam": "Gudiyatham",
  "Manapparai": "Manapaarai",
  "Gandarvakkottai": "Gandarvakottai",
  "Paramathi-Velur": "Paramathi Velur",
  "Nilakkottai": "Nilakottai",
  "Pappireddipatti": "Pappireddippatti",
  "Vriddhachalam": "Virudhachalam",
  "Mettuppalayam": "Mettupalayam",
};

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
  const html = await res.text();
  const $ = cheerio.load(html);
  const table = $("table.wikitable").first();

  const headerRow = table.find("tr").first();
  const headerPending = new Array(20).fill(null);
  const rawHeader = expandRow($, headerRow, 20, headerPending).filter(Boolean);
  const colCount = rawHeader.length;

  const constituencyCol = rawHeader.findIndex((h) => h.toLowerCase().trim() === "constituency");
  const electorsCol = rawHeader.findIndex((h) => h.toLowerCase().includes("electors"));

  console.log(`Constituency column: ${constituencyCol}, Electors column: ${electorsCol}`);

  const pending = new Array(colCount).fill(null);
  const electorsMap = {};
  const rows = table.find("tr").slice(1);

  rows.each((_, row) => {
    const expanded = expandRow($, row, colCount, pending);
    const name = expanded[constituencyCol];
    const electorsRaw = expanded[electorsCol];
    if (name && electorsRaw && !/^\d+$/.test(name)) {
      const electors = parseInt(electorsRaw.replace(/,/g, ""), 10);
      if (!isNaN(electors)) electorsMap[name.trim()] = electors;
    }
  });

  console.log(`Extracted electors for ${Object.keys(electorsMap).length} constituencies.`);

  console.log("Reading GeoJSON for area calculation...");
  const geo = JSON.parse(fs.readFileSync("./public/tn-constituencies.geojson", "utf-8"));

  const rows_sql = [];
  const unmatched = [];

  for (const feature of geo.features) {
    const name = feature.properties.AC_NAME1;
    const wikiName = NAME_CORRECTIONS[name] || name;
    const electors = electorsMap[wikiName];

    const areaSqMeters = turf.area(feature);
    const areaSqKm = Math.round((areaSqMeters / 1_000_000) * 100) / 100;

    if (electors === undefined) {
      unmatched.push(name);
      // Still include area even if electors is missing for this one.
      rows_sql.push(`('${name.replace(/'/g, "''")}', NULL, ${areaSqKm})`);
    } else {
      rows_sql.push(`('${name.replace(/'/g, "''")}', ${electors}, ${areaSqKm})`);
    }
  }

  console.log(`Matched electors for ${geo.features.length - unmatched.length} of ${geo.features.length}.`);
  if (unmatched.length > 0) {
    console.log("No elector data found for:", unmatched);
  }

  const sql = `update constituencies as c
set population = v.population, area = v.area
from (values
${rows_sql.join(",\n")}
) as v(name, population, area)
where c.name = v.name;
`;

  fs.writeFileSync("data/population-area-update.sql", sql);
  console.log("Saved SQL to data/population-area-update.sql — review before running.");
}

main();