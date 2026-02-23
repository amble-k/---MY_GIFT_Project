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
if (!rows.length) { console.error("[FATAL] mapping has no data rows"); process.exit(1); }

const missing = new Set();
for (const r of rows){
  const k = String(r.job_model_key ?? r.jobModelKey ?? r.JobModelKey ?? r["job_model_key"] ?? "").trim();
  if (k && !jmMap[k]) missing.add(k);
}

const FALLBACK = {
  data_lead_l4: "data_analyst",
  finance_analyst_l3: "finance_manager",
  itops_manager_l4: "office_admin",
  legal_specialist_l3: "legal_tbd",
  marketing_manager_l4: "brand_marketing",
  product_director_l5: "product_manager",
  risk_manager_l4: "risk_manager",          // 若不存在，下面会再兜底
  security_engineer_l3: "security_engineer",// 若不存在，下面会再兜底
  program_director_l5: "program_director"   // 若不存在，下面会再兜底
};

// 兜底：若目标不存在，再回落到更通用的 key
const FALLBACK2 = {
  risk_manager: "finance_manager",
  security_engineer: "software_engineer",
  program_director: "management_tbd"
};

let patched = 0;
for (const r of rows){
  const cur = String(r.job_model_key ?? r.jobModelKey ?? r.JobModelKey ?? r["job_model_key"] ?? "").trim();
  if (!cur) continue;
  if (jmMap[cur]) continue;

  // only patch those missing keys
  if (!missing.has(cur)) continue;

  let to = FALLBACK[cur] || "";
  if (to && !jmMap[to]){
    to = FALLBACK2[to] || "";
  }
  if (!to || !jmMap[to]) continue;

  r.job_model_key = to;
  patched++;
}

// re-check
const afterMissing = new Set();
for (const r of rows){
  const k = String(r.job_model_key ?? r.jobModelKey ?? r.JobModelKey ?? r["job_model_key"] ?? "").trim();
  if (k && !jmMap[k]) afterMissing.add(k);
}

const backup = mapP + `.bak_patch_missing_${Date.now()}`;
fs.copyFileSync(mapP, backup);
writeJson(mapP, map);

console.log("[OK] patched missing rolecode mappings:", {
  backup,
  patched,
  missing_after: afterMissing.size,
  missing_after_sample_12: Array.from(afterMissing).slice(0,12)
});
