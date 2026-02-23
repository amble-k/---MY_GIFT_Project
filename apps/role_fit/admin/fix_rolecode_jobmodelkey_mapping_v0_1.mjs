import fs from "node:fs";

const mapP = "apps/role_fit/data/json/role_fit_rolecode_to_jobmodelkey_mapping_v0_1.json";
const jmP  = "apps/role_fit/data/json/job_models_v0_2.json";

function readJson(p){ return JSON.parse(fs.readFileSync(p,"utf-8")); }
function writeJson(p, j){ fs.writeFileSync(p, JSON.stringify(j,null,2)+"\n","utf-8"); }

const map = readJson(mapP);
const jmAll = readJson(jmP);

const jmMap = (jmAll && typeof jmAll==="object" && jmAll.models && typeof jmAll.models==="object")
  ? jmAll.models
  : (Array.isArray(jmAll) ? Object.fromEntries(jmAll.map(x=>[x.key,x])) : (jmAll||{}));

const rows = Array.isArray(map.data) ? map.data : [];
if (!rows.length) {
  console.error("[FATAL] mapping has no data rows:", mapP);
  process.exit(1);
}

const beforeMissing = new Set();
for (const r of rows){
  const k = String(r.job_model_key ?? r.jobModelKey ?? r.JobModelKey ?? r["job_model_key"] ?? "").trim();
  if (!k) continue;
  if (!jmMap[k]) beforeMissing.add(k);
}

// auto-fix: *_lN -> baseKey if base exists
let fixed = 0;
for (const r of rows){
  const cur = String(r.job_model_key ?? r.jobModelKey ?? r.JobModelKey ?? r["job_model_key"] ?? "").trim();
  if (!cur) continue;
  if (jmMap[cur]) continue;

  const m = cur.match(/^(.*)_l\d+$/i);
  if (!m) continue;

  const base = m[1];
  if (jmMap[base]) {
    // normalize to job_model_key field
    r.job_model_key = base;
    fixed++;
  }
}

// recount missing after fix
const afterMissing = new Set();
for (const r of rows){
  const k = String(r.job_model_key ?? r.jobModelKey ?? r.JobModelKey ?? r["job_model_key"] ?? "").trim();
  if (!k) continue;
  if (!jmMap[k]) afterMissing.add(k);
}

const backup = mapP + `.bak_${Date.now()}`;
fs.copyFileSync(mapP, backup);
writeJson(mapP, map);

console.log("[OK] patched mapping:", {
  backup,
  rows_n: rows.length,
  missing_before: beforeMissing.size,
  fixed,
  missing_after: afterMissing.size,
  missing_after_sample_12: Array.from(afterMissing).slice(0,12)
});
