import fs from "node:fs";

function readJson(p){
  return JSON.parse(fs.readFileSync(p,"utf-8"));
}
function die(msg){
  console.error("\n[FATAL]", msg);
  process.exit(1);
}
function ok(msg){ console.log("[OK]", msg); }

const P = {
  lib:  "apps/role_fit/data/json/role_fit_standard_lib_v0_1.json",
  tax:  "apps/role_fit/data/json/role_fit_taxonomy_v0_2.json",
  jm:   "apps/role_fit/data/json/job_models_v0_2.json",
  map_role: "apps/role_fit/data/json/role_fit_rolecode_to_jobmodelkey_mapping_v0_1.json",
  map_tag:  "apps/role_fit/data/json/role_fit_tag_to_itemid_mapping_v0_1.json",
  map_dim:  "apps/role_fit/data/json/role_fit_itemid_to_dims_mapping_v0_1.json",
  map_rule: "apps/role_fit/data/json/role_fit_sourcefield_pattern_to_itemid_rules_v0_1.json",
};

for (const [k,v] of Object.entries(P)){
  if (!fs.existsSync(v)) die(`missing file: ${k} -> ${v}`);
}
ok("all files exist");

const lib = readJson(P.lib);
const tax = readJson(P.tax);
const jmAll = readJson(P.jm);

const jmMap = (jmAll && typeof jmAll==="object" && jmAll.models && typeof jmAll.models==="object")
  ? jmAll.models
  : (Array.isArray(jmAll) ? Object.fromEntries(jmAll.map(x=>[x.key,x])) : (jmAll||{}));

const roleMap = readJson(P.map_role);
const tagMap  = readJson(P.map_tag);
const dimMap  = readJson(P.map_dim);
const ruleMap = readJson(P.map_rule);

if (!lib.mappings) die("standard_lib missing: mappings");
ok("standard_lib has mappings");

const roleRows = roleMap.data || [];
const tagRows  = tagMap.data || [];
const dimRows  = dimMap.data || [];
const ruleRows = ruleMap.data || [];

if (!roleRows.length) die("rolecode_to_jobmodelkey mapping is empty");
if (!tagRows.length)  die("tag_to_itemid mapping is empty");
if (!dimRows.length)  die("itemid_to_dims mapping is empty");
if (!ruleRows.length) die("pattern_to_itemid_rules mapping is empty");

ok(`mappings rows: role=${roleRows.length} tag=${tagRows.length} dim=${dimRows.length} rule=${ruleRows.length}`);

// ---- sanity 1: rolecode -> job_model_key exists in job_models ----
const sampleRole = roleRows.find(r => Object.values(r).some(v => String(v||"").includes("product_manager"))) || roleRows[0];
const jobModelKey =
  sampleRole.job_model_key ||
  sampleRole.jobModelKey ||
  sampleRole.JobModelKey ||
  sampleRole["job_model_key"] ||
  sampleRole["JobModelKey"] ||
  null;

if (!jobModelKey) {
  console.warn("[WARN] cannot auto-detect job_model_key column from sample row keys=", Object.keys(sampleRole));
} else {
  if (!jmMap[jobModelKey]) die(`job_model_key not found in job_models_v0_2: ${jobModelKey}`);
  ok(`rolecode->job_model_key exists: ${jobModelKey}`);
}

// ---- sanity 2: taxonomy keys exist for tags in tag_map (best-effort) ----
const K = Array.isArray(tax.K_TAGS) ? tax.K_TAGS : [];
const S = Array.isArray(tax.S_TAGS) ? tax.S_TAGS : [];
const taxKeys = new Set([...K,...S].map(t=>String(t?.key||t?.id||t?.value||"").trim()).filter(Boolean));

const tagKeyCol = (() => {
  // try common columns
  const cols = ["tag","tag_key","tagKey","TagKey","Tag","key"];
  for (const c of cols){
    if (tagRows[0] && c in tagRows[0]) return c;
  }
  return null;
})();
if (!tagKeyCol){
  console.warn("[WARN] cannot detect tag key column in tag_to_itemid mapping; sample keys=", Object.keys(tagRows[0]||{}));
} else {
  const bad = [];
  for (const r of tagRows.slice(0,200)){
    const tk = String(r[tagKeyCol]||"").trim();
    if (!tk) continue;
    if (!taxKeys.has(tk)) bad.push(tk);
  }
  if (bad.length){
    console.warn("[WARN] tag_map contains keys not in taxonomy (sample up to 12):", Array.from(new Set(bad)).slice(0,12));
  } else {
    ok("tag_map tag keys all exist in taxonomy (checked first 200 rows)");
  }
}

console.log("\nSTANDARD_LIB SMOKE OK\n");
