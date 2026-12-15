// scripts/build-constituencies-sql.mjs
// Merges GeoJSON boundaries + Wikipedia district data into a single
// SQL file that upserts all 234 constituencies into the constituencies table.

import fs from "fs";
import * as turf from "@turf/turf";

const geo = JSON.parse(fs.readFileSync("./public/tn-constituencies.geojson"));
const wikiMap = JSON.parse(
  fs.readFileSync("./data/constituency-district-map.json")
);

// GeoJSON name -> Wikipedia name (for names that are spelled differently)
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

// GeoJSON name -> hardcoded district (bypasses Wikipedia lookup entirely)
const DISTRICT_OVERRIDES = {
  "Tirupattur": "Tirupathur",
};

function escapeSql(str) {
  return str.replace(/'/g, "''");
}

const rows = [];
const unmatched = [];

for (const feature of geo.features) {
  const name = feature.properties.AC_NAME1;

  let district = DISTRICT_OVERRIDES[name];
  if (!district) {
    const wikiName = NAME_CORRECTIONS[name] || name;
    district = wikiMap[wikiName];
  }

  if (!district) {
    unmatched.push(name);
    continue;
  }

  const centroidFeature = turf.centroid(feature);
  const [lng, lat] = centroidFeature.geometry.coordinates; // GeoJSON order: [lng, lat]

  rows.push({ name, district, lat, lng });
}

console.log(`Matched ${rows.length} of ${geo.features.length} constituencies.`);
if (unmatched.length > 0) {
  console.log("UNMATCHED (no district found, excluded from SQL):", unmatched);
}

const sqlLines = rows.map(
  (r) =>
    `('${escapeSql(r.name)}', '${escapeSql(r.district)}', ${r.lat}, ${r.lng})`
);

const sql = `insert into constituencies (name, district, centroid_lat, centroid_lng)
values
${sqlLines.join(",\n")}
on conflict (name) do update set
  district = excluded.district,
  centroid_lat = excluded.centroid_lat,
  centroid_lng = excluded.centroid_lng;
`;

fs.writeFileSync("data/constituencies-upsert.sql", sql);
console.log("Saved SQL to data/constituencies-upsert.sql — review before running.");