import fs from "node:fs";

const taxP = "apps/role_fit/data/json/role_fit_taxonomy_v0_2.json";
const jmP  = "apps/role_fit/data/json/job_models_v0_2.json";
const optP = "apps/role_fit/data/json/role_fit_options_v0_2.json";
const ctxP = "apps/role_fit/data/json/company_job_context_map_v0_1.json";

const tax = JSON.parse(fs.readFileSync(taxP, "utf-8"));
const jm  = JSON.parse(fs.readFileSync(jmP,  "utf-8"));
const opt = JSON.parse(fs.readFileSync(optP, "utf-8"));
const ctx = JSON.parse(fs.readFileSync(ctxP, "utf-8"));

const K = Array.isArray(tax.K_TAGS) ? tax.K_TAGS : [];
const S = Array.isArray(tax.S_TAGS) ? tax.S_TAGS : [];
const H = Array.isArray(tax.H_DIMS) ? tax.H_DIMS : [];

const Kset = new Set(K.map(x=>String(x?.key||x?.id||"").trim()).filter(Boolean));
const Sset = new Set(S.map(x=>String(x?.key||x?.id||"").trim()).filter(Boolean));
const Hset = new Set(H.map(x=>String(x?.key||x?.id||"").trim()).filter(Boolean));

const modelsMap = jm.models && typeof jm.models==="object" ? jm.models : {};
const models = Object.values(modelsMap);

function uniq(arr){
  const out=[]; const seen=new Set();
  for(const x of (Array.isArray(arr)?arr:[])){
    const k = String(x||"").trim();
    if(!k || seen.has(k)) continue;
    seen.add(k); out.push(k);
  }
  return out;
}

function missingInSet(arr, set){
  return uniq(arr).filter(k=>!set.has(k));
}

const optTitles = Array.isArray(opt.job_titles) ? opt.job_titles : [];
const optTitleKeys = new Set(optTitles.map(x=>String(x?.key||"").trim()).filter(Boolean));

const issues = [];
for(const m of models){
  const key = String(m?.key||"").trim();
  if(!key) continue;

  const reqK = uniq(m.required_k_tags);
  const reqS = uniq(m.required_s_tags);
  const reqH = uniq(m.required_h_dims);

  const missK = missingInSet(reqK, Kset);
  const missS = missingInSet(reqS, Sset);
  const missH = missingInSet(reqH, Hset);

  const row = {
    key,
    title: String(m?.title_zh||m?.title||""),
    family: String(m?.family||""),
    has_jd_text: !!String(m?.jd_text||"").trim(),
    has_a_target: Number.isFinite(Number(m?.a_target)),
    has_a_alpha:  Number.isFinite(Number(m?.a_alpha)),
    counts: { reqK: reqK.length, reqS: reqS.length, reqH: reqH.length },
    missing_refs: { K: missK, S: missS, H: missH },
    // 你要的“标准解释块”（面向用户）目前是否存在
    has_standard_explain: !!(m?.standard && typeof m.standard==="object" && String(m.standard.summary||"").trim()),
    explain_fields: m?.standard ? Object.keys(m.standard) : []
  };

  const warn = [];
  if(!row.has_jd_text) warn.push("empty:jd_text");
  if(!row.has_a_target) warn.push("missing:a_target");
  if(!row.has_a_alpha) warn.push("missing:a_alpha");
  if(!reqK.length) warn.push("empty:required_k_tags");
  if(!reqS.length) warn.push("empty:required_s_tags");
  if(!reqH.length) warn.push("empty:required_h_dims");
  if(missK.length) warn.push("invalid_ref:K_TAGS");
  if(missS.length) warn.push("invalid_ref:S_TAGS");
  if(missH.length) warn.push("invalid_ref:H_DIMS");
  if(!row.has_standard_explain) warn.push("missing:standard_explain");

  if(warn.length){
    issues.push({ ...row, issues: warn });
  }
}

const ctxPairs = Array.isArray(ctx.pairs) ? ctx.pairs : [];
const ctxKeySet = new Set(ctxPairs.map(x=>String(x?.key||"").trim()).filter(Boolean));

const companyCats = Array.isArray(opt.company_categories) ? opt.company_categories : [];
const jobFams     = Array.isArray(opt.job_families) ? opt.job_families : [];
const expectedPairsN = companyCats.length * jobFams.length;

const out = {
  meta: { ts: Date.now(), version: "audit_v0_1" },
  counts: {
    options: {
      company_categories: companyCats.length,
      job_families: jobFams.length,
      job_titles: optTitles.length
    },
    taxonomy: { K: K.length, S: S.length, H: H.length },
    job_models: { models: models.length },
    context_map: { pairs: ctxPairs.length, expectedPairs: expectedPairsN }
  },
  option_vs_models: {
    option_job_titles_n: optTitles.length,
    job_models_n: models.length,
    missing_job_models_for_titles: [...optTitleKeys].filter(k=>!(k in modelsMap)).slice(0,200),
    orphan_job_models_not_in_titles: Object.keys(modelsMap).filter(k=>!optTitleKeys.has(k)).slice(0,200)
  },
  context_map: {
    has_all_pairs: ctxPairs.length === expectedPairsN,
    missing_pairs_sample: (()=> {
      const miss=[];
      for(const cc of companyCats.map(x=>String(x?.key||"").trim()).filter(Boolean)){
        for(const jf of jobFams.map(x=>String(x?.key||"").trim()).filter(Boolean)){
          const k = cc+"::"+jf;
          if(!ctxKeySet.has(k)) miss.push(k);
          if(miss.length>=30) return miss;
        }
      }
      return miss;
    })()
  },
  model_issues: {
    issues_n: issues.length,
    top20: issues.slice(0,20)
  }
};

const outP = "apps/role_fit/admin/model_standard_audit_v0_1.json";
fs.writeFileSync(outP, JSON.stringify(out, null, 2) + "\n", "utf-8");

console.log("OK wrote:", outP);
console.log("counts:", out.counts);
console.log("issues_n:", out.model_issues.issues_n);
