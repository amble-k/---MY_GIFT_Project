import { loadTaxonomy, loadJobModels, loadJobFamilyStandards } from "/apps/role_fit/core/data_loader.js";
import { buildRaw, getTagsWithEvidence } from "/apps/role_fit/core/tag_service.js";

const el = (id)=>document.getElementById(id);
const srcBox = el("srcBox");
const diagBox = el("diagBox");
const jmBox  = el("jmBox");
const stdBox = el("stdBox");
const famStdBox = el("famStdBox");
const matchBox = el("matchBox");
const rawBox = el("raw");
const stdPreviewBox = el("stdPreviewBox");

const KEY_STEP1 = "ROLE_FIT_STEP1_ROLE_V3";
const KEY_K     = "ROLE_FIT_STEP2_K_V1";
const KEY_S     = "ROLE_FIT_STEP3_S_V1";
const KEY_A_V1  = "ROLE_FIT_STEP4_A_V1";
const KEY_H_V1  = "ROLE_FIT_STEP5_H_V1";

const JOB_MODELS_URL = "/apps/role_fit/data/json/job_models_v0_2.json";
const POLICY_URL     = "/apps/role_fit/data/json/role_fit_policy_v0_1.json";

const STANDARD_LIB_URL = "/apps/role_fit/data/json/role_fit_standard_lib_v0_1.json";
const JOB_FAMILY_STANDARDS_URL = "/apps/role_fit/data/json/job_family_standards_v0_1.json";
const JOB_FAMILY_STD_URL = "/apps/role_fit/data/json/job_family_standards_v0_1.json";

let TAX = null;
let K_TAGS = [];
let H_DIMS = [];
let S_TAGS = [];
let STANDARD_LIB = null;


// ---- STD_LIB_RENDER_V0_2 (safe renderer) ----
function __rf_renderStandardLibV01(){
  const box = document.getElementById("stdLibBox");
  if (!box) return;

  try{
    if (!STANDARD_LIB || typeof STANDARD_LIB !== "object"){
      box.innerHTML = '<span class="warn">未加载 / 缺失：role_fit_standard_lib_v0_1.json</span>';
      return;
    }

    const meta = STANDARD_LIB.meta || {};
    const tables = STANDARD_LIB.tables || {};
    const counts = STANDARD_LIB.counts || {};
    const maps = STANDARD_LIB.mappings || {};

    const wRows = (tables && tables.weights && Number.isFinite(Number(tables.weights.rows))) ? tables.weights.rows : (counts.weights_rows ?? "-");
    const mRows = (tables && tables.multipliers && Number.isFinite(Number(tables.multipliers.rows))) ? tables.multipliers.rows : (counts.mult_rows ?? "-");
    const rRows = (tables && tables.roles_calc && Number.isFinite(Number(tables.roles_calc.rows))) ? tables.roles_calc.rows : (counts.roles_rows ?? "-");
    const vRows = (tables && tables.final_view && Number.isFinite(Number(tables.final_view.rows))) ? tables.final_view.rows : (counts.view_rows ?? "-");

    const roleRows = (maps.rolecode_to_jobmodelkey_rows ?? maps.role_rows ?? "-");
    const tagRows  = (maps.tag_to_itemid_rows ?? maps.tag_rows ?? "-");
    const dimRows  = (maps.itemid_to_dims_rows ?? maps.dim_rows ?? "-");
    const ruleRows = (maps.sourcefield_pattern_to_itemid_rules_rows ?? maps.rule_rows ?? "-");

    box.innerHTML = `
      <div style="font-weight:900;">标准库 Standard Lib（v0.1）</div>
      <div>meta: <code>${String(meta.version || meta.schema || "-")}</code></div>
      <div>counts: weights <code>${wRows}</code> · mult <code>${mRows}</code> · roles <code>${rRows}</code> · view <code>${vRows}</code></div>
      <div>mappings: role <code>${roleRows}</code> · tag <code>${tagRows}</code> · dim <code>${dimRows}</code> · rule <code>${ruleRows}</code></div>
    `;
  }catch(e){
    box.innerHTML = '<span class="warn">Standard Lib 渲染失败（请看控制台）</span>';
    try{ console.error("[ADMIN] stdlib render failed", e); }catch(_){ }
  }
}

let JOB_MODELS = null;
let POLICY = null;
let JOB_FAMILY_STANDARDS = null;

function safeParse(s){ try{ return JSON.parse(s); }catch(e){ return null; } }
function loadOne(key){ return safeParse(localStorage.getItem(key) || "null"); }

function uniq(arr){
  return Array.from(new Set((arr||[]).map(x=>String(x||"").trim()).filter(Boolean)));
}

function normModels(jm){
  const data = jm && (jm.models || jm);
  const arr = Array.isArray(data) ? data : (data ? Object.values(data) : []);
  return arr.filter(Boolean);
}

function checkJobModels(models){
  const issuesOf = (m)=>{
    const iss=[];
    const key=String(m?.key||m?.id||"").trim();
    if(!key) iss.push("missing:key");
    const title=String(m?.title_zh||m?.title||m?.label||"").trim();
    if(!title) iss.push("missing:title");
    const fam=String(m?.family||"").trim();
    if(!fam) iss.push("missing:family");
    const jd=String(m?.jd_text||"").trim();
    if(!jd) iss.push("empty:jd_text");
    const rk=Array.isArray(m?.required_k_tags)?m.required_k_tags:[];
    const rs=Array.isArray(m?.required_s_tags)?m.required_s_tags:[];
    if(!rk.length) iss.push("empty:required_k_tags");
    if(!rs.length) iss.push("empty:required_s_tags");
    if(!Number.isFinite(Number(m?.a_target))) iss.push("missing:a_target");
    if(!Number.isFinite(Number(m?.a_alpha))) iss.push("missing:a_alpha");
    return { key, title, family:fam, issues:iss };
  };

  const rows=models.map(issuesOf);
  const bad=rows.filter(r=>r.issues.length);
  return { total: rows.length, incomplete_n: bad.length, sample: bad.slice(0,12) , rows };
}

function renderJobModelsDiag(res){
  if(!jmBox) return;
  if(!res){
    jmBox.innerHTML = "未加载";
    return;
  }
  const sample = Array.isArray(res.sample) ? res.sample : [];
  const modelsN = Number(res.models_n||0);
  const incN = Number(res.incomplete_n||0);

  const row = (x)=>{
    const k = String(x?.key||"");
    const title = String(x?.title||"");
    const fam = String(x?.family||"");
    const issues = Array.isArray(x?.issues) ? x.issues : [];
    const url = `/apps/role_fit/pages/step1_role/index.html?job_model_key=${encodeURIComponent(k)}`;
    return `· <a href="${url}" target="_blank"><code>${k}</code></a> <b>${title}</b> <span style="color:rgba(14,18,32,.55)">[${fam}]</span><br>
    <span style="color:rgba(14,18,32,.6)">${issues.join(", ")}</span>`;
  };

  jmBox.innerHTML = `
    models: <code>${modelsN}</code> · incomplete: <code>${incN}</code><br/>
    <div class="hint" style="margin-top:8px;">
      样例（最多12条）：<br/>
      ${sample.slice(0,12).map(row).join("<br/><br/>")}
    </div>
    <div class="hint" style="margin-top:10px;">
      提示：点击 key 会在新标签页打开 Step1，并预置 job_model_key（用于自定义岗位的“基准模型”绑定）。
    </div>
  `;
}
function toKey(x){
  return String(x?.key || x?.id || x?.value || "").trim();
}
function fmtTags(arr){
  const a = uniq(arr);
  if (!a.length) return `<span class="warn">（空）</span>`;
  return a.map(t=>`<span class="tag">${t}</span>`).join("");
}
function coverage(hit, required){
  const req = uniq(required);
  const h = new Set(uniq(hit));
  const hitReq = req.filter(t=>h.has(t));
  const miss = req.filter(t=>!h.has(t));
  const score = req.length ? (hitReq.length / req.length) : 0;
  return { score, hitReq, miss, reqN:req.length, hitN:hitReq.length };
}
function pct(x){
  const n = Number(x);
  if (!isFinite(n)) return "0%";
  return `${Math.round(Math.max(0, Math.min(1, n)) * 100)}%`;
}

function buildKRawFromSaved(k){
  if (!k || typeof k!=="object") return "";
  const eText = String(k.edu_level_text||"").trim();
  const m1Text = String(k.major1_text||"").trim();
  const m2Text = String(k.major2_text||"").trim();
  const certs = Array.isArray(k.certs)?k.certs:[];
  const trainings = Array.isArray(k.trainings)?k.trainings:[];
  const n = String(k.note||"").trim();
  return buildRaw([eText,m1Text,m2Text,...certs,...trainings,n]);
}

function buildSRawFromSaved(s){
  if (!s || typeof s!=="object") return "";
  const titles = Array.isArray(s.titles)?s.titles:[];
  const ips = Array.isArray(s.ips)?s.ips:[];
  const trains = Array.isArray(s.skill_trainings)?s.skill_trainings:[];
  const practices = Array.isArray(s.practices)?s.practices:[];
  const p = String(s.portfolio||"").trim();
  const n = String(s.note||"").trim();
  return buildRaw([...titles,...ips,...trains,...practices,p,n]);
}

function tagsSummary(tags){
  const arr = Array.isArray(tags)?tags:[];
  if (!arr.length) return `<span class="warn">未命中任何标签</span>`;
  return arr.map(t=>`<span class="tag">${t}</span>`).join("");
}

function evidSummary(ev){
  const arr = Array.isArray(ev)?ev:[];
  if (!arr.length) return "";
  return `<div class="hint" style="margin-top:6px;">证据（前8条）：<br/>` + arr.slice(0,8).map(x=>{
    const tag = String(x?.tag||"");
    const by = String(x?.matchedBy||"");
    const mode = String(x?.mode||"");
    return `· <code>${by}</code> → <b>${tag}</b> <span style="color:rgba(14,18,32,.55)">(${mode})</span>`;
  }).join("<br/>") + `</div>`;
}

async function fetchJson(url){
  const r = await fetch(url, { cache: "no-store" });
  if (!r.ok) throw new Error(`fetch ${url} failed: ${r.status}`);
  return await r.json();
}

function jobModelsArray(jobModels){
  const data = jobModels && (jobModels.models || jobModels);
  if (Array.isArray(data)) return data;
  if (data && typeof data === "object") return Object.values(data);
  return [];
}
function findJobModel(jobModels, key){
  const kk = String(key||"").trim();
  if (!kk) return null;
  return jobModelsArray(jobModels).find(m => toKey(m) === kk) || null;
}


function renderFamilyStandards(F){
  try{
    if(!famStdBox) return;
    if(!F || typeof F!=="object"){
      famStdBox.innerHTML = '<span class="warn">未加载 / 读取失败</span>';
      return;
    }
    const fams = Array.isArray(F.families) ? F.families : [];
    const n = fams.length;
    const keys = fams.map(x=>String(x?.key||"").trim()).filter(Boolean);
    const uniq = Array.from(new Set(keys));
    const missing = fams.filter(x=>!String(x?.key||"").trim() || !String(x?.title||x?.label||"").trim());
    famStdBox.innerHTML = `
      families: <code>${n}</code> · unique_keys: <code>${uniq.length}</code><br/>
      sample: <code>${uniq.slice(0,8).join(", ") || "-"}</code><br/>
      ${missing.length ? `<span class="warn">WARN：缺 key/title 的条目：${missing.length}</span>` : `<span style="font-weight:900">PASS</span>`}
    `;
  }catch(e){
    try{ famStdBox.innerHTML = '<span class="warn">渲染失败</span>'; }catch(_){}
  }
}

function standardsCheck(){
  const errs = [];
  const ok = [];

  if (!Array.isArray(K_TAGS) || !K_TAGS.length) errs.push("K_TAGS 为空/未加载");
  else ok.push(`K_TAGS ok n=${K_TAGS.length}`);

  if (!Array.isArray(S_TAGS) || !S_TAGS.length) errs.push("S_TAGS 为空/未加载");
  else ok.push(`S_TAGS ok n=${S_TAGS.length}`);

  const jmArr = jobModelsArray(JOB_MODELS);
  if (!jmArr.length) errs.push("job_models 为空/未加载");
  else ok.push(`job_models ok n=${jmArr.length}`);

  // policy weights (optional but recommended)
  const w = POLICY?.policy?.weights || POLICY?.weights || null;
  if (w && typeof w === "object"){
    const sum = ["K","S","H"].map(k=>Number(w[k])).filter(n=>isFinite(n)).reduce((a,b)=>a+b,0);
    if (!isFinite(sum) || Math.abs(sum-1) > 1e-6) errs.push(`policy.weights(K/S/H) sum != 1 (got ${sum})`);
    else ok.push("policy.weights ok (sum=1)");
  }else{
    ok.push("policy.weights: (未提供/可选)");
  }

  return { ok, errs };
}

async function loadStandards(){
  if (!stdBox) return;
  stdBox.innerHTML = `<span class="hint">加载中…</span>`;
  try{
    const [opt, tax, jm, pol] = await Promise.all([
      fetch("/apps/role_fit/data/json/role_fit_options_v0_2.json", { cache:"no-store" }).then(r=>r.json()),
      fetch("/apps/role_fit/data/json/role_fit_taxonomy_v0_2.json", { cache:"no-store" }).then(r=>r.json()),
      fetch("/apps/role_fit/data/json/job_models_v0_2.json", { cache:"no-store" }).then(r=>r.json()),
      fetch("/apps/role_fit/data/json/role_fit_policy_v0_1.json", { cache:"no-store" }).then(r=>r.json()),
    ]);

    const reqOpt = ["company_categories","job_families","job_titles","edu_levels","majors","certs","trainings"];
    const warns = [];

    for (const k of reqOpt){
      if (!opt || typeof opt!=="object" || !(k in opt)) warns.push("MISSING:"+k);
      else if (Array.isArray(opt[k]) && opt[k].length===0) warns.push("EMPTY:"+k);
      else if (!Array.isArray(opt[k])) warns.push("NOT_ARRAY:"+k);
    }

    const taxK = (tax && (tax.K_TAGS || tax.k_tags || tax.tags)) || [];
    const taxS = (tax && (tax.S_TAGS || tax.s_tags)) || [];
    const taxH = (tax && (tax.H_DIMS || tax.h_dims)) || [];
    if (!Array.isArray(taxK) || taxK.length===0) warns.push("BAD_TAX:K_TAGS");
    if (!Array.isArray(taxS) || taxS.length===0) warns.push("BAD_TAX:S_TAGS");

    const jmModels = (jm && (jm.models || jm)) || null;
    const jmN = Array.isArray(jmModels) ? jmModels.length : (jmModels && typeof jmModels==="object" ? Object.keys(jmModels).length : 0);
    if (!jmN) warns.push("BAD_JM:models");

    const polObj = (pol && (pol.policy || pol.POLICY)) || {};
    const polKeys = Object.keys(polObj||{});
    if (!polKeys.length) warns.push("BAD_POLICY:policy");

    const getN = (o,k)=> (o && Array.isArray(o[k])) ? o[k].length : 0;

    stdBox.innerHTML = `
      <div style="line-height:1.7">
        <b>Options</b>：
        company_categories <code>${getN(opt,"company_categories")}</code> ·
        job_families <code>${getN(opt,"job_families")}</code> ·
        job_titles <code>${getN(opt,"job_titles")}</code> ·
        edu_levels <code>${getN(opt,"edu_levels")}</code> ·
        majors <code>${getN(opt,"majors")}</code> ·
        certs <code>${getN(opt,"certs")}</code> ·
        trainings <code>${getN(opt,"trainings")}</code>
        <br/>
        <b>Taxonomy</b>：K <code>${Array.isArray(taxK)?taxK.length:0}</code> · S <code>${Array.isArray(taxS)?taxS.length:0}</code> · H <code>${Array.isArray(taxH)?taxH.length:0}</code>
        <br/>
        <b>Job Models</b>：models <code>${jmN}</code>
        <br/>
        <b>Policy</b>：keys <code>${polKeys.length}</code>${polKeys.length ? `（${polKeys.join(", ")}）` : ""}
        <br/>
        ${warns.length ? `<span class="warn">WARN：</span><code>${warns.join(" · ")}</code>` : `<span style="font-weight:900">PASS</span>`}
      </div>
    `;
  }catch(e){
    stdBox.innerHTML = `<span class="warn">标准总览加载失败：${String(e?.message||e)}</span>`;
  }
}

async function loadSources(){
    // load taxonomy + job_models + policy (best-effort)
  TAX = await loadTaxonomy();

  // --- taxonomy normalize (v0.1/v0.2 compatible) ---
  // v0.1: { K_TAGS:[], S_TAGS:[], H_DIMS:[] }
  // v0.2: { K:[], S:[], H_DIMS:[] } or { k_tags:[], s_tags:[] }
  const pickArr = (obj, keys)=>{
    for (const k of keys){
      const v = obj && obj[k];
      if (Array.isArray(v)) return v;
    }
    return [];
  };

  if (Array.isArray(TAX)){
    // legacy: taxonomy itself is an array (treat as shared dict, not ideal but keep backward compat)
    K_TAGS = TAX;
    S_TAGS = TAX;
    H_DIMS = [];
  }else if (TAX && typeof TAX==="object"){
    K_TAGS = pickArr(TAX, ["K_TAGS","K","k_tags","kTags","tags","KTags"]);
    S_TAGS = pickArr(TAX, ["S_TAGS","S","s_tags","sTags","tags","STags"]);
    H_DIMS = pickArr(TAX, ["H_DIMS","H","h_dims","hDims"]);
  }else{
    K_TAGS = [];
    S_TAGS = [];
    H_DIMS = [];
  }

// job_models/policy: do not block taxonomy if they fail
  try{ JOB_MODELS = await fetchJson(JOB_MODELS_URL); }catch(e){ JOB_MODELS = null; }
  
  // ---- job_family_standards (best-effort) ----
  try{
    const F = await loadJobFamilyStandards();
    window.__ROLE_FIT_FAMILY_STD__ = F;
    renderFamilyStandards(F);
  }catch(e){
    try{
      if(famStdBox) famStdBox.innerHTML = '<span class="warn">加载失败：' + String(e?.message||e) + '</span>';
    }catch(_){}
  }

try{ POLICY = await fetchJson(POLICY_URL); }catch(e){ POLICY = null; }

  try{ STANDARD_LIB = await fetchJson(STANDARD_LIB_URL); 
  try{ __rf_renderStandardLibV01(); }catch(e){}
}catch(e){ STANDARD_LIB = null; }

    try{ JOB_FAMILY_STANDARDS = await fetchJson(JOB_FAMILY_STD_URL); }catch(e){ JOB_FAMILY_STANDARDS = null; }
  const jmArr = jobModelsArray(JOB_MODELS);

  // pick default job model from saved step1
  const step1 = loadOne(KEY_STEP1);
  const preferKey =
    step1?.job_model_key ||
    step1?.payload?.job_model_key ||
    (step1?.job_key && step1.job_key !== "__custom__" ? step1.job_key : "");

  const sel = `
    <div style="margin-top:10px;">
      <span class="hint">岗位模型：</span>
      <select id="jobSel">
        <option value="">（不选：只看命中，不算覆盖率）</option>
        ${jmArr.map(m=>{
          const k = toKey(m);
          const t = String(m?.title_zh||m?.title||k||"");
          const picked = (k && preferKey && k===preferKey) ? "selected" : "";
          return `<option value="${k}" ${picked}>${t} (${k})</option>`;
        }).join("")}
      </select>
      <button class="btn2" id="btnDiag2" type="button">用该模型重算诊断</button>
    </div>
  `;

  const chk = standardsCheck();
  const chkHtml = `
    <div style="margin-top:10px;">
      <div class="k" style="margin:0 0 6px 0;">标准校验</div>
      ${chk.errs.length
        ? `<div class="warn">FAIL：</div><div class="hint">${chk.errs.map(x=>`- ${x}`).join("<br/>")}</div>`
        : `<div class="hint">PASS：${chk.ok.join(" · ")}</div>`
      }
    </div>
  `;

  srcBox.innerHTML = `
    taxonomy: <code>${Array.isArray(TAX) ? "array" : typeof TAX}</code><br/>
    K_TAGS: <code>${Array.isArray(K_TAGS)?K_TAGS.length:0}</code> ·
    S_TAGS: <code>${Array.isArray(S_TAGS)?S_TAGS.length:0}</code><br/>
    job_models: <code>${jmArr.length}</code> · policy: <code>${POLICY ? "ok" : "missing"}</code><br/>
    提示：若 K/S 为 0，说明 taxonomy 没加载到/路径不对。
    ${sel}
    ${chkHtml}
  `;

  // STD_LIB_RENDER_V0_1: render Standard Lib summary
  try{
    const box = el("stdLibBox");
    if (box){
      if (!STANDARD_LIB || typeof STANDARD_LIB!=="object"){
        box.innerHTML = '<span class="warn">未加载 / 缺失：role_fit_standard_lib_v0_1.json</span>';
      }else{
        const m = STANDARD_LIB.meta || {};
        const counts = STANDARD_LIB.counts || {};
        const maps = STANDARD_LIB.mappings || {};
        box.innerHTML = `
          <div>meta: <code>${String(m.version||m.schema||"v0.1")}</code></div>
          <div>counts: weights <code>${counts.weights_rows ?? "-"}</code> · mult <code>${counts.mult_rows ?? "-"}</code> · roles <code>${counts.roles_rows ?? "-"}</code> · view <code>${counts.view_rows ?? "-"}</code></div>
          <div>mappings: role <code>${maps.rolecode_to_jobmodelkey_rows ?? maps.role_rows ?? "-"}</code> · tag <code>${maps.tag_to_itemid_rows ?? maps.tag_rows ?? "-"}</code> · dim <code>${maps.itemid_to_dims_rows ?? maps.dim_rows ?? "-"}</code> · rule <code>${maps.sourcefield_pattern_to_itemid_rules_rows ?? maps.rule_rows ?? "-"}</code></div>
        `;
      }
    }
  }catch(e){}
  // bind the extra button (re-diagnose)
  el("btnDiag2")?.addEventListener("click", ()=>{
    try{ diagnoseUser(); }catch(e){
      diagBox.innerHTML = `<span class="warn">诊断失败：${String(e?.message||e)}</span>`;
    }
  
  });


  // [ADMIN] jobSel change wired
  el("jobSel")?.addEventListener("change", ()=>{
    try{ renderStdPreview(); }catch(e){}
  });
  // render once (if preselected)
  try{ renderStdPreview(); }catch(e){}
  // ---- std preview binding (stable) ----
  try{
    const sel = el("jobSel");
    if (sel){
      // ensure change handler always exists
      sel.addEventListener("change", ()=>{
        try{ renderStdPreview(); }catch(e){}
      });
      // render once after select exists
      try{ renderStdPreview(); }catch(e){}
      // also render after a short tick (Safari sometimes delays DOM options)
      setTimeout(()=>{ try{ renderStdPreview(); }catch(e){} }, 0);
    }else{
      try{ console.warn("[ADMIN] jobSel not found for std preview"); }catch(e){}
    }
  }catch(e){}


    // ---- job models ----
  let JM = null;
  let JM_MODELS = [];
  try{
    JM = await loadJobModels();
    JM_MODELS = normModels(JM);
  }catch(e){
    JM = null;
    JM_MODELS = [];
  }
  const JM_RES = checkJobModels(JM_MODELS);
  renderJobModelsDiag(JM_RES);

  rawBox.value = JSON.stringify({
      taxonomy_keys: TAX ? Object.keys(TAX) : null,
      K_n: Array.isArray(K_TAGS)?K_TAGS.length:0,
      S_n: Array.isArray(S_TAGS)?S_TAGS.length:0,
      job_models_n: jmArr.length,
      policy_keys: POLICY ? Object.keys(POLICY) : null
    }, null, 2);

}


function renderStdPreview(){
  try{
    if (!stdPreviewBox) return;
    const sel = el("jobSel");
    const key = String(sel?.value||"").trim();
    if (!key){
      stdPreviewBox.innerHTML = '请选择一个岗位模型以查看：岗位类别标准 / 岗位模型结构（K/S/H/A_target）/ KASH 权重与特点。';
      return;
    }
    const jmArr = jobModelsArray(JOB_MODELS);
    const jm = jmArr.find(m => String(toKey(m)||"")===key) || null;
    if (!jm){
      stdPreviewBox.innerHTML = `<span class="warn">未找到岗位模型：${key}</span>`;
      return;
    }

    const pol = (POLICY && (POLICY.policy || POLICY)) || {};
    const w = pol.overall || {};
    const A_axis = pol.A_axis || {};

    const esc = (x)=>String(x??"")
      .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
      .replaceAll('"',"&quot;").replaceAll("'","&#39;");

    const title = esc(String(jm.title_zh || jm.title || key));
    const fam = esc(String(jm.family||"-"));

    const reqK = Array.isArray(jm.required_k_tags)? jm.required_k_tags : [];
    const reqS = Array.isArray(jm.required_s_tags)? jm.required_s_tags : [];
    const reqH = Array.isArray(jm.required_h_dims)? jm.required_h_dims : [];

    stdPreviewBox.innerHTML = `
      <div style="font-weight:900;margin-bottom:6px;">岗位模型标准预览</div>
      <div>模型：<b>${title}</b> <span style="color:rgba(14,18,32,.55)">(${esc(key)})</span></div>
      <div>岗位类别（family）：<b>${fam}</b></div>

      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
        <div style="font-weight:900;margin-bottom:6px;">岗位类别标准（family standard）</div>
        <div style="line-height:1.7;color:rgba(14,18,32,.75);">
          ${(()=>{
            try{
              const famKey = String(jm.family||"").trim();
              const fs = (JOB_FAMILY_STANDARDS && (JOB_FAMILY_STANDARDS.families || JOB_FAMILY_STANDARDS)) || null;
              const f = (fs && famKey && fs[famKey]) ? fs[famKey] : null;
              if(!f) return "(该岗位类别尚未提供标准说明)";
              const t = String(f.title||famKey);
              const sum = String(f.summary||"").trim();
              const core = Array.isArray(f.core_traits)?f.core_traits:[];
              const hard = Array.isArray(f.hard_to_copy)?f.hard_to_copy:[];
              const learn = Array.isArray(f.learnable_focus)?f.learnable_focus:[];
              const kash = f.kash_profile || {};
              const w = kash.weights || {};
              const lines = [];
              lines.push("<b>"+esc(t)+"</b>");
              if(sum) lines.push(esc(sum));
              if(core.length) lines.push("核心特性："+core.map(x=>esc(x)).join(" / "));
              if(hard.length) lines.push("难以复制："+hard.map(x=>esc(x)).join(" / "));
              if(learn.length) lines.push("可后天补强："+learn.map(x=>esc(x)).join(" / "));
              if(Object.keys(w).length){
                lines.push("KASH 权重：K "+(w.K??"-")+" · A "+(w.A??"-")+" · S "+(w.S??"-")+" · H "+(w.H??"-"));
              }
              return lines.join("<br/>");
            }catch(e){ return "(标准解析失败)"; }
          })()}
        </div>
      </div>

      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
        <div style="font-weight:900;margin-bottom:6px;">结构要求（模型输入→评分要素）</div>
        <div style="line-height:1.7;">
          A_target：<b>${esc(jm.a_target ?? "-")}</b> · A_alpha：<b>${esc(jm.a_alpha ?? "-")}</b> · A_floor：<b>${esc(A_axis.floor ?? "-")}</b><br/>
          K（知识）要求：<code>${esc(reqK.join(", ")||"(空)")}</code><br/>
          S（技能）要求：<code>${esc(reqS.join(", ")||"(空)")}</code><br/>
          H（习惯）要求：<code>${esc(reqH.join(", ")||"(空)")}</code>
        </div>
      </div>

      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
        <div style="font-weight:900;margin-bottom:6px;">评分权重（Policy）</div>
        <div style="line-height:1.7;">
          Fit = wA·A + wH·H + wCov·Coverage + bonus<br/>
          wA=<b>${esc(w.wA ?? w.A ?? "-")}</b> · wH=<b>${esc(w.wH ?? w.H ?? "-")}</b> · wCov=<b>${esc(w.wCov ?? w.coverage ?? "-")}</b>
        </div>
      </div>

      <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
        <div style="font-weight:900;margin-bottom:6px;">岗位说明（JD）</div>
        <div style="line-height:1.7;color:rgba(14,18,32,.75);">${esc(jm.jd_text||"(未填写)")}</div>
      </div>
    `;
  }catch(e){
    try{ console.warn("[ADMIN] renderStdPreview failed", e); }catch(_){}
  }
}

function diagnoseUser(){
  const step1 = loadOne(KEY_STEP1);
  const k = loadOne(KEY_K);
  const s = loadOne(KEY_S);
  const a = loadOne(KEY_A_V1);
  const h = loadOne(KEY_H_V1);

  const K_raw = buildKRawFromSaved(k);
  const S_raw = buildSRawFromSaved(s);

  const K_res = getTagsWithEvidence(K_raw, K_TAGS);
  const S_res = getTagsWithEvidence(S_raw, S_TAGS);

  const derivedK = Array.isArray(K_res?.tags) ? K_res.tags : [];
  const derivedS = Array.isArray(S_res?.tags) ? S_res.tags : [];

  const savedK = Array.isArray(k?.k_tags) ? k.k_tags : [];
  const savedS = Array.isArray(s?.s_tags) ? s.s_tags : [];

  // optional: coverage vs selected job model
  const jobKey = String(el("jobSel")?.value || "").trim();
  const jm = jobKey ? findJobModel(JOB_MODELS, jobKey) : null;

  const K_cov = jm ? coverage(derivedK, jm.required_k_tags || []) : null;
  const S_cov = jm ? coverage(derivedS, jm.required_s_tags || []) : null;

  diagBox.innerHTML = `
    localStorage：Role ${step1?"✓":"×"} / K ${k?"✓":"×"} / S ${s?"✓":"×"} / A ${a?"✓":"×"} / H ${h?"✓":"×"}<br/><br/>

    <b>K 命中（derived）：</b> ${tagsSummary(derivedK)}
    ${evidSummary(K_res?.evidence || [])}
    <div class="hint">保存的 k_tags：${fmtTags(savedK)}</div>

    <div style="height:10px;"></div>

    <b>S 命中（derived）：</b> ${tagsSummary(derivedS)}
    ${evidSummary(S_res?.evidence || [])}
    <div class="hint">保存的 s_tags：${fmtTags(savedS)}</div>

    ${jm ? `
      <div style="height:12px;"></div>
      <div class="k">覆盖率（对比岗位模型：${String(jm.title_zh||jm.title||jm.key||"")})</div>
      <div class="hint">
        K 覆盖：<b>${pct(K_cov.score)}</b>（${K_cov.hitN}/${K_cov.reqN}）<br/>
        缺口：${fmtTags(K_cov.miss)}<br/><br/>
        S 覆盖：<b>${pct(S_cov.score)}</b>（${S_cov.hitN}/${S_cov.reqN}）<br/>
        缺口：${fmtTags(S_cov.miss)}
      </div>
    ` : `
      <div class="hint" style="margin-top:10px;">
        说明：未选择岗位模型，所以不计算“覆盖率”；只展示命中（derived）与保存值（saved）。
      </div>
    `}

    <div class="hint" style="margin-top:10px;">
      判断规则：<br/>
      1) saved 为空但 derived 有命中 → “页面保存逻辑”没写入 tags（Step6 应用 derived 兜底）<br/>
      2) derived 也为空 → “知识库 aliases 不覆盖 / matcher 算法 / 输入字段拼接(raw)”三者之一有问题
    </div>
  `;

  rawBox.value = JSON.stringify({
    step1, k, s, a, h,
    jobSel: jobKey,
    jm,
    K_raw, S_raw,
    K_res, S_res,
    derivedK, derivedS,
    savedK, savedS,
    K_cov, S_cov
  }, null, 2);
}

function runMatch(){
  const ns = String(el("ns")?.value||"K").toUpperCase();
  const text = String(el("txt")?.value||"").trim();
  const dict = (ns==="K") ? K_TAGS : S_TAGS;

  const res = getTagsWithEvidence(text, dict);
  matchBox.innerHTML = `
    命中：${tagsSummary(res?.tags || [])}
    ${evidSummary(res?.evidence || [])}
  `;

  rawBox.value = JSON.stringify({ ns, text, res }, null, 2);
}

function clearRoleFit(){
  const keys = Object.keys(localStorage).filter(k=>k.includes("ROLE_FIT"));
  keys.forEach(k=>localStorage.removeItem(k));
  diagBox.innerHTML = `<span class="warn">已清空 ${keys.length} 项 ROLE_FIT 本地数据</span>`;
  rawBox.value = JSON.stringify({ cleared: keys }, null, 2);
}

el("btnLoad")?.addEventListener("click", async ()=>{
  console.log("[ADMIN] btnLoad handler: START");
  try{
    if (srcBox) srcBox.innerHTML = '<span class="hint">加载中…</span>';
    await loadSources();
    console.log("[ADMIN] loadSources: OK");
    await loadStandards();
    console.log("[ADMIN] loadStandards: OK");
  }catch(e){
    console.error("[ADMIN] btnLoad handler: FAIL", e);
    if (srcBox) srcBox.innerHTML = '<span class="warn">加载失败：' + String(e && e.message ? e.message : e) + '</span>';
  }
});

el("btnDiag")?.addEventListener("click", ()=>{
  try{ diagnoseUser(); }catch(e){
    diagBox.innerHTML = `<span class="warn">诊断失败：${String(e?.message||e)}</span>`;
  }
});

el("btnMatch")?.addEventListener("click", ()=>{
  try{ runMatch(); }catch(e){
    matchBox.innerHTML = `<span class="warn">匹配失败：${String(e?.message||e)}</span>`;
  }
});

el("btnClear")?.addEventListener("click", ()=>{
  if (!confirm("确定清空本地 ROLE_FIT 数据？")) return;
  clearRoleFit();
});



  // ---- nav: go to Step1 (role page) ----
  el("btnGoStep1")?.addEventListener("click", ()=>{
    try{
      // prefer the selector in admin panel (jobSel). fallback to saved step1 job_model_key.
      const step1 = loadOne(KEY_STEP1);
      const sel = document.getElementById("jobSel");
      const jobModelKey = String(sel?.value || step1?.job_model_key || step1?.payload?.job_model_key || "").trim();

      const url = new URL("/apps/role_fit/pages/step1_role/index.html", location.origin);
      if (jobModelKey) url.searchParams.set("job_model_key", jobModelKey);

      // open in same tab
      location.href = url.toString();
    }catch(e){
      alert("跳转失败：" + String(e?.message||e));
    }
  });
// auto-load once (best-effort)
(async()=>{
  try{ await loadSources(); await loadStandards(); try{ renderStandardPreview(); }catch(e){} }
    catch(e){}
})();


function findFamilyStandard(familyKey){
  try{
    const fam = String(familyKey||"").trim();
    const arr = JOB_FAMILY_STANDARDS && Array.isArray(JOB_FAMILY_STANDARDS.families) ? JOB_FAMILY_STANDARDS.families : [];
    return arr.find(x=>String(x?.key||"").trim()===fam) || null;
  }catch(e){ return null; }
}

function renderStandardPreview(){
  const box = el("stdPreviewBox");
  if(!box) return;

  const sel = el("jobSel");
  const key = String(sel?.value||"").trim();
  if(!key){
    box.innerHTML = "请选择一个岗位模型以查看：岗位类别标准 / 岗位模型结构（K/S/H/A_target）/ KASH 权重与特点。";
    return;
  }

  const jmArr = jobModelsArray(JOB_MODELS);
  const jm = jmArr.find(m=>toKey(m)===key) || null;
  if(!jm){
    box.innerHTML = '<span class="warn">未找到岗位模型：'+key+'</span>';
    return;
  }

  const fam = String(jm.family||"").trim();
  const fsd = findFamilyStandard(fam);

  const must = (fsd && fsd.standard && fsd.standard.must_have) ? fsd.standard.must_have : null;
  const kash = (fsd && fsd.standard && fsd.standard.kash) ? fsd.standard.kash : null;
  const diff = (fsd && fsd.standard && fsd.standard.differentiators) ? fsd.standard.differentiators : null;

  const arr = (x)=> Array.isArray(x) ? x : [];
  const fmt = (xs)=> arr(xs).length ? arr(xs).map(t=>'<span class="tag">'+String(t)+'</span>').join("") : '<span class="warn">（空）</span>';

  box.innerHTML = `
    <div><b>岗位模型</b>：<code>${key}</code> · <b>family</b>：<code>${fam||"-"}</code> · <b>title</b>：${String(jm.title_zh||jm.title||"")}</div>
    <div class="hint" style="margin-top:8px;">
      <b>模型结构（用于 Step6 计算）</b><br/>
      required_k_tags：${fmt(jm.required_k_tags)}<br/>
      required_s_tags：${fmt(jm.required_s_tags)}<br/>
      required_h_dims：${fmt(jm.required_h_dims)}<br/>
      A_target：<code>${(jm.a_target ?? "-")}</code> · A_alpha：<code>${(jm.a_alpha ?? "-")}</code>
    </div>

    <div class="hint" style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
      <b>岗位类别标准（family standard）</b><br/>
      ${fsd ? "" : '<span class="warn">未加载/未找到该 family 的标准库</span>'}
      ${fsd && fsd.standard && fsd.standard.summary ? ("<div style='margin-top:6px;line-height:1.6'>"+String(fsd.standard.summary).replaceAll("\n","<br/>")+"</div>") : ""}
    </div>

    <div class="hint" style="margin-top:10px;">
      <b>标准要求（must_have）</b><br/>
      K：${must ? fmt(must.required_k_tags) : '<span class="warn">（空）</span>'}<br/>
      S：${must ? fmt(must.required_s_tags) : '<span class="warn">（空）</span>'}<br/>
      H：${must ? fmt(must.required_h_dims) : '<span class="warn">（空）</span>'}<br/>
      A：${must ? ('target <code>'+String(must.a_target??"-")+'</code> · alpha <code>'+String(must.a_alpha??"-")+'</code>') : '<span class="warn">（空）</span>'}
    </div>

    <div class="hint" style="margin-top:10px;">
      <b>KASH 权重与特点</b><br/>
      ${kash ? ("K:"+String(kash.K_weight??"-")+" · A:"+String(kash.A_weight??"-")+" · S:"+String(kash.S_weight??"-")+" · H:"+String(kash.H_weight??"-")) : '<span class="warn">（空）</span>'}
      ${kash && kash.notes ? ("<div style='margin-top:6px;line-height:1.6'>"+String(kash.notes).replaceAll("\n","<br/>")+"</div>") : ""}
    </div>

    <div class="hint" style="margin-top:10px;">
      <b>差异化特性（与其他 family 的区别）</b><br/>
      ${diff && diff.length ? diff.map(x=>'· '+String(x)).join("<br/>") : '<span class="warn">（空）</span>'}
    </div>
  `;
}
