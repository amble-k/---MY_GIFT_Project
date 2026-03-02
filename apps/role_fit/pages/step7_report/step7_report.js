// Step7 Report v0.4 (user-facing)
// Goal: user-readable narrative, keep transparency in appendix.
// Data sources:
// - localStorage ROLE_FIT_STEP6_EVAL_V0_1 (scores, derived tags, misses, evidence, etc.)
// - localStorage ROLE_FIT_STEP6_EXPLAIN_V0_1 (weights + fit pct)
// - SSOT required tags output v0.2.1 (role_fit_required_tags_output_v0_2_1.json)
// - taxonomy labels (role_fit_taxonomy_v0_2.json)

const el = (id)=>document.getElementById(id);

const KEY_STEP1 = "ROLE_FIT_STEP1_ROLE_V3";
const KEY_K     = "ROLE_FIT_STEP2_K_V1";
const KEY_S     = "ROLE_FIT_STEP3_S_V1";
const KEY_A     = "ROLE_FIT_STEP4_A_V1";
const KEY_H     = "ROLE_FIT_STEP5_H_V1";
const KEY_STEP6 = "ROLE_FIT_STEP6_EVAL_V0_1";
const KEY_EXPL  = "ROLE_FIT_STEP6_EXPLAIN_V0_1";

console.log("[STEP7_LOADED] v0.4", { ts: Date.now(), href: location.href });


const REQUIRED_TAGS_URL_V0_2_1 = "/apps/role_fit/data/json/role_fit_required_tags_output_v0_2_1.json";
const TAX_URL = "/apps/role_fit/data/json/role_fit_taxonomy_v0_2.json";
const JOB_MODELS_URL_V0_2 = "/apps/role_fit/data/json/job_models_v0_2.json";
const FAMILY_STD_URL_V0_1 = "/apps/role_fit/data/json/job_family_standards_v0_1.json";


  // __RF_ACTION_PLAN_RENDER_V0_1__
  // Explainability Lib (action templates) + tag->item mapping (tag_key -> item_id)
  const EXPL_LIB_URL_V0_1 = "/apps/role_fit/data/json/role_fit_explainability_lib_v0_1.json";
  const TAG2ITEM_URL_V0_1 = "/apps/role_fit/data/json/role_fit_tag_to_itemid_mapping_v0_1.json";

  let __RF_EXPL_LIB = null;
  let __RF_TAG2ITEM = null;

  async function __rf_loadJsonOnce(url, cacheObjName){
    if (cacheObjName === "EXPL" && __RF_EXPL_LIB) return __RF_EXPL_LIB;
    if (cacheObjName === "T2I"  && __RF_TAG2ITEM) return __RF_TAG2ITEM;
    const r = await fetch(url, { cache:"no-store" });
    if(!r.ok) throw new Error("fetch failed: " + r.status + " " + url);
    const j = await r.json();

    // ---- normalize mapping json shapes ----
    // T2I: role_fit_tag_to_itemid_mapping_v0_1.json is {rows:<number>, data:[...]}
    if (cacheObjName === "T2I" && j && typeof j === "object"){
      if (!Array.isArray(j.rows) && Array.isArray(j.data)){
        j.rows = j.data;
      }
    }

    if (cacheObjName === "EXPL") __RF_EXPL_LIB = j;
    if (cacheObjName === "T2I")  __RF_TAG2ITEM = j;
    return j;
  }

  function __rf_buildActionMaps(explLib, tag2item){
    // tag2item expected shape: { meta, rows:[{tag_key,item_id,...}] } OR { rows }; tolerate other shapes
    const rows = (tag2item && Array.isArray(tag2item.rows)) ? tag2item.rows : [];
    const tagToItem = {};
    for (const r of rows){
      const tk = String(r?.tag_key || r?.tag || r?.key || "").trim();
      const it = String(r?.item_id || r?.item || r?.id || "").trim();
      if(tk && it) tagToItem[tk] = it;
    }

    const acts = (explLib && Array.isArray(explLib.action_templates)) ? explLib.action_templates : [];
    const itemToAction = {};
    for (const a of acts){
      const iid = String(a?.item_id || "").trim();
      if(!iid) continue;
      itemToAction[iid] = {
        item_id: iid,
        dimension: a?.dimension || null,
        item_name_zh: a?.item_name_zh || "",
        action_zh: a?.action_template_zh || "",
        evidence_forms: a?.suggested_evidence_forms || "",
        timeframe: a?.timeframe_suggested || "",
        metric: a?.success_metric_hint || ""
      };
    }

    return { tagToItem, itemToAction };
  }

  function __rf_actionLineForTag(tagKey, maps, dict){
  const tk = String(tagKey||"").trim();
  const label = (dict && dict[tk]) ? dict[tk] : tk;

  if(!maps || !maps.tagToItem || !maps.itemToAction){
    return "· <b>" + label + "</b>：建议补齐（未加载行动模板）";
  }

  const itemId = maps.tagToItem[tk] || "";
  const act = itemId ? maps.itemToAction[itemId] : null;

  if(!act){
    return "· <b>" + label + "</b>：建议补齐（暂无该项行动模板）";
  }

  const lines = [];
  lines.push("· <b>" + label + "</b>");
  if (act.action_zh) lines.push("　" + String(act.action_zh));
  if (act.timeframe) lines.push("　周期：" + String(act.timeframe));
  if (act.evidence_forms) lines.push("　证据：" + String(act.evidence_forms));
  if (act.metric) lines.push("　验收：" + String(act.metric));
  return lines.join("<br/>");
}


function safeParse(s){ try{ return JSON.parse(s); }catch(e){ return null; } }
function loadOne(key){ return safeParse(localStorage.getItem(key) || "null"); }

function __rf_esc(x){
  return String(x??"")
    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
    .replaceAll('"',"&quot;").replaceAll("'","&#39;");
}
async function __rf_fetchJson(url){
  const r = await fetch(url, { cache:"no-store" });
  if(!r.ok) throw new Error("fetch failed: " + r.status + " " + url);
  return await r.json();
}

// __STEP7_REPORT_JSON_WIRE_V0_1__
// Step7 writes a structured Report JSON for rendering / export.
// Stored in:
// - window.__ROLE_FIT_STEP7_REPORT__
// - localStorage["ROLE_FIT_STEP7_REPORT_V0_1"]
const KEY_STEP7_REPORT = "ROLE_FIT_STEP7_REPORT_V0_1";
function __rf_grade(pct){
  const n = Number(pct);
  if(!isFinite(n)) return "C";
  if(n >= 80) return "A";
  if(n >= 60) return "B";
  return "C";
}
function __rf_nowIso(){
  try{ return new Date().toISOString(); }catch(e){ return ""; }
}
function __rf_buildStep7ReportJson(ctx){
  // ctx fields expected:
  // meta: {job_model_key, version}
  // summary: {overallPct, matchPct, oneLine}
  // standard_snapshot: {standard_summary, required, domain_weights}
  // scores: {by_domain, coverage}
  // gaps/strengths/actions/evidence can be added in later iterations.
  const jobKey = String(ctx?.job_model_key||"");
  const overall = Number(ctx?.overallPct||0);
  const match = Number(ctx?.matchPct||0);
  const grade = __rf_grade(overall);
  return {
    meta: {
      schema: "ROLE_FIT_STEP7_REPORT_V0_1",
      version: "v0.1",
      frozen_asof: __rf_nowIso(),
      job_model_key: jobKey,
      language: "zh"
    },
    summary: {
      fit_score: overall,
      fit_grade: grade,
      one_line_conclusion: String(ctx?.oneLine||""),
      match_score: match
    },
    standard_snapshot: {
      standard_summary: String(ctx?.standard_summary||""),
      required: ctx?.required || { k:[], s:[], h:[], a:[], caps:[] },
      domain_weights: ctx?.domain_weights || { K:null, A:null, S:null, H:null, CAPS:null },
    },
    scores: {
      by_domain: ctx?.by_domain || { K:null, A:null, S:null, H:null, CAPS:null },
      coverage: ctx?.coverage || { K:null, S:null, K_req:0, K_hit:0, K_miss:0, S_req:0, S_hit:0, S_miss:0 },
    },
    action_plan: ctx?.action_plan || { "30d":[], "60d":[], "90d":[] },
  };
}

function __rf_normArr(x){
  return Array.isArray(x) ? x.map(v=>String(v||"").trim()).filter(Boolean) : [];
}
function __rf_uniq(arr){
  const out=[]; const seen=new Set();
  (Array.isArray(arr)?arr:[]).forEach(x=>{
    const k=String(x||"").trim();
    if(!k || seen.has(k)) return;
    seen.add(k); out.push(k);
  });
  return out;
}
function __rf_toSet(arr){ return new Set(__rf_uniq(arr)); }
function __rf_coverage(userArr, reqArr){
  const u = __rf_toSet(userArr);
  const r = __rf_uniq(reqArr);
  const hit = r.filter(x=>u.has(x));
  const miss = r.filter(x=>!u.has(x));
  const score = r.length ? (hit.length / r.length) : 0;
  return { score, req:r, hit, miss };
}
function __rf_fmtInline(arr, dict){
  const xs = Array.isArray(arr)?arr:[];
  if(!xs.length) return "（无）";
  return xs.map(k=>{
    const kk = String(k||"");
    const lab = (dict && dict[kk]) ? dict[kk] : kk;
    return lab;
  }).join(" / ");
}

function __rf_pct01(x){
  const n = Number(x);
  if(!isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}
function __rf_pct100(x){
  return Math.round(__rf_pct01(x)*100);
}

// SSOT required tags output v0.2.1: index has keys like key_account_manager_l3
function __rf_pickReqFromIndex(idx, baseKey){
  const b = String(baseKey||"").trim();
  const variants = [b, b+"_l3", b+"_l4", b+"_l5"].filter(Boolean);
  for (const v of variants){
    const hit = idx ? idx[v] : undefined;
    if (hit && typeof hit === "object"){
      return { hitKey: v, req: hit };
    }
  }
  return { hitKey:null, req:null };
}

// Build a taxonomy label dict: K/S/A/H keys -> label_zh (fallback key)
function __rf_buildLabelDict(tax){
  const dict = {};
  const buckets = [
    {k:"K_TAGS", keyField:"key"},
    {k:"S_TAGS", keyField:"key"},
    {k:"A_TAGS", keyField:"key"},
    {k:"H_DIMS", keyField:"key"},
  ];
  for (const b of buckets){
    const arr = Array.isArray(tax?.[b.k]) ? tax[b.k] : [];
    for (const it of arr){
      const key = String(it?.key || it?.id || it?.value || "").trim();
      if(!key) continue;
      const lab = String(it?.label_zh || it?.label || it?.name || key).trim();
      dict[key]=lab;
    }
  }
  return dict;
}

// User-facing narrative renderer
function renderUserReport(ctx){
  const {
    roleLabel, jobModelKey, dict,
    overallPct, matchPct,
    covK, covS,
    A_pct, H_pct,
    weights
  } = ctx;

  const html = [];

  // Header / verdict
  let verdict = "部分匹配";
  if (overallPct >= 80) verdict = "高度匹配";
  else if (overallPct >= 65) verdict = "较为匹配";
  else verdict = "部分匹配";

  html.push(`<div style="font-weight:900;font-size:18px;margin-bottom:6px;">岗位胜任度报告</div>`);
  html.push(`<div style="color:rgba(14,18,32,.72);line-height:1.7;">本次评估岗位：<b>${__rf_esc(roleLabel||"-")}</b>（模型：<span style="font-family:ui-monospace, SFMono-Regular, Menlo, monospace;">${__rf_esc(jobModelKey||"-")}</span>）</div>`);

  html.push(`<div style="margin-top:10px;padding:12px;border:1px solid rgba(14,18,32,.10);border-radius:14px;background:#fff;">`+
    `<div style="font-weight:900;margin-bottom:6px;">结论：${__rf_esc(verdict)}（Overall ${overallPct}% / Match ${matchPct}%）</div>`+
    `<div style="color:rgba(14,18,32,.72);line-height:1.75;">`+
      `Overall 代表“综合可胜任程度”；Match 更偏“与岗位模型要求的贴合度”。<br/>`+
      `你现在的结果说明：存在结构性短板，但多数属于可训练项；只要按优先级补齐关键项，提升会非常快。`+
    `</div>`+
  `</div>`);

  // What matters for the role (family standard -> professional narrative)
  const famKey = String(ctx?.familyKey||"").trim();
    const famStd = (ctx && ctx.familyStd && ctx.familyStd.standard) ? ctx.familyStd.standard : null;
  const pos = famStd && famStd.positioning ? famStd.positioning : null;
  const model = famStd && famStd.standard_model ? famStd.standard_model : null;
  const kw = famStd && famStd.kash && famStd.kash.weights ? famStd.kash.weights : (ctx?.familyStd?.kash_weights || null);

  const fmtBullets = (arr)=>{
    const xs = Array.isArray(arr)?arr:[];
    if(!xs.length) return "（无）";
    return xs.slice(0,5).map(x=>"· "+__rf_esc(String(x||""))).join("<br/>");
  };

  html.push(`<div style="margin-top:12px;padding:12px;border:1px solid rgba(14,18,32,.10);border-radius:14px;background:#fff;">`+
    `<div style="font-weight:900;margin-bottom:6px;">岗位类别：${__rf_esc((famStd?.label_zh)||famKey||"（未识别）")}</div>`+
    `<div style="color:rgba(14,18,32,.72);line-height:1.75;">`+
      `<b>这个类别是什么：</b>${__rf_esc(pos?.what_it_is||"（未提供）")}<br/>`+
      `<b>它不是什么：</b>${__rf_esc(pos?.what_it_is_not||"（未提供）")}<br/>`+
    `</div>`+
    `<div style="margin-top:10px;color:rgba(14,18,32,.72);line-height:1.75;">`+
      `<b>与相近类别的差异：</b><br/>${fmtBullets(model?.differentiators||[])}<br/>`+
      `<b>核心成功要素：</b><br/>${fmtBullets(model?.core_success_factors||[])}`+
    `</div>`+
    `<div style="margin-top:10px;color:rgba(14,18,32,.65);line-height:1.75;">`+
      `<b>该类别更看重：</b>`+
      `${kw?("K "+(kw.K??"-")+" · S "+(kw.S??"-")+" · A "+(kw.A??"-")+" · H "+(kw.H??"-")):"（未提供权重）"}`+
    `</div>`+
  `</div>`);

  // Your current state (simple + human)

    // derived coverage numbers (computed from covK/covS; keep renderUserReport self-contained)
    const K_pct = __rf_pct100(covK?.score);
    const S_pct = __rf_pct100(covS?.score);

    // gap is derived from required - hit (more stable than relying on miss array)
    const K_req_n = Array.isArray(covK?.req) ? covK.req.length : (Array.isArray(covK?.required) ? covK.required.length : 0);
    const S_req_n = Array.isArray(covS?.req) ? covS.req.length : (Array.isArray(covS?.required) ? covS.required.length : 0);
    const K_hit_n = Array.isArray(covK?.hit) ? covK.hit.length : 0;
    const S_hit_n = Array.isArray(covS?.hit) ? covS.hit.length : 0;
    const K_gap = Math.max(0, K_req_n - K_hit_n);
    const S_gap = Math.max(0, S_req_n - S_hit_n);
  html.push(`<div style="margin-top:12px;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;">`+
    `<div style="padding:12px;border:1px solid rgba(14,18,32,.10);border-radius:14px;background:#fff;">`+
      `<div style="font-weight:900;">你的稳定优势（偏天赋/习惯）</div>`+
      `<div style="margin-top:6px;color:rgba(14,18,32,.72);line-height:1.7;">A（风格/天赋）：<b>${A_pct}%</b><br/>H（习惯）：<b>${H_pct}%</b></div>`+
      `<div style="margin-top:8px;color:rgba(14,18,32,.60);line-height:1.7;">这两项偏“长期表现”，一般提升慢但可持续，一旦高就是你的核心护城河。</div>`+
    `</div>`+
    `<div style="padding:12px;border:1px solid rgba(14,18,32,.10);border-radius:14px;background:#fff;">`+
      `<div style="font-weight:900;">你最需要补的（偏知识/技能）</div>`+
      `<div style="margin-top:6px;color:rgba(14,18,32,.72);line-height:1.7;">`+
        `K 覆盖：${K_pct}%（缺口 ${K_gap}）<br/>`+
        `S 覆盖：${S_pct}%（缺口 ${S_gap}）`+
      `</div>`+
      `<div style="margin-top:8px;color:rgba(14,18,32,.60);line-height:1.7;">K/S 属于“可训练项”，补齐路径清晰，通常是短期提分的主要来源。</div>`+
    `</div>`+
  `</div>`);

  // Standard -> hit -> gap (user-friendly wording)
  html.push(`<div style="margin-top:12px;padding:12px;border:1px solid rgba(14,18,32,.10);border-radius:14px;background:#fff;">`+
    `<div style="font-weight:900;margin-bottom:6px;">与你的差距在哪里（按优先级）</div>`+
    `<div style="color:rgba(14,18,32,.72);line-height:1.75;">`+
      `<b>第一优先：技能(S)</b> —— 面试与实际工作最直接验证。<br/>`+
      `你已具备：${__rf_esc(__rf_fmtInline(covS.hit, dict))}<br/>`+
      `你需要补齐：<b>${__rf_esc(__rf_fmtInline(covS.miss, dict))}</b><br/><br/>`+
      `<b>第二优先：知识(K)</b> —— 做判断的底座，决定“方向对不对”。<br/>`+
      `你已具备：${__rf_esc(__rf_fmtInline(covK.hit, dict))}<br/>`+
      `你需要补齐：<b>${__rf_esc(__rf_fmtInline(covK.miss, dict))}</b>`+
    `</div>`+
  `</div>`);

  // Next actions: actionable & user oriented
  const actions = [];
  if (covS.miss.length){
    actions.push(`1) 先补 <b>S 缺口</b>：${__rf_esc(__rf_fmtInline(covS.miss.slice(0,3), dict))}（用“案例/作品/经历”证明你做过）`);
  }else{
    actions.push(`1) 你的技能项已覆盖：把其中 1~2 项做成<b>可验证材料</b>（1页案例/1页方案/1页复盘）`);
  }
  if (covK.miss.length){
    actions.push(`2) 再补 <b>K 缺口</b>：${__rf_esc(__rf_fmtInline(covK.miss.slice(0,3), dict))}（用课程/证书/学习路径补齐）`);
  }else{
    actions.push(`2) 你的知识项已覆盖：补“行业/岗位专有表达”，把你的经验讲得更像业内人`);
  }
  actions.push(`3) 如果你希望快速把 Overall 拉上去：优先把“缺口的第一项”补出<b>证据</b>（材料/数据/复盘）再复测。`);

  html.push(`<div style="margin-top:12px;padding:12px;border:1px solid rgba(14,18,32,.10);border-radius:14px;background:#fff;">`+
    `<div style="font-weight:900;margin-bottom:6px;">下一步行动（建议路径）</div>`+
    `<div style="color:rgba(14,18,32,.72);line-height:1.85;">${actions.join("<br/>")}</div>`+
  `</div>`);

  // Appendix: transparency
  const wA = weights?.wA ?? "-";
  const wH = weights?.wH ?? "-";
  const wCov = weights?.wCov ?? "-";
  html.push(`<div style="margin-top:12px;padding:12px;border:1px dashed rgba(14,18,32,.20);border-radius:14px;background:rgba(255,255,255,.75);">`+
    `<div style="font-weight:900;margin-bottom:6px;">评分透明（权重）</div>`+
    `<div style="color:rgba(14,18,32,.68);line-height:1.75;">wA=${__rf_esc(wA)} · wH=${__rf_esc(wH)} · wCov=${__rf_esc(wCov)}</div>`+
  `</div>`);

  return html.join("");
}

async function main(){
  const reportBox = el("reportBox");
  const actionsBox = el("actionsBox");
  const rawBox = el("rawBox");

  
  // ---- family standard cache (must be visible to Report JSON writer) ----
  let famStd = null;
  let familyKey = "";
const step1 = loadOne(KEY_STEP1);
  const k = loadOne(KEY_K);
  const s = loadOne(KEY_S);
  const a = loadOne(KEY_A);
  const h = loadOne(KEY_H);
  const step6 = loadOne(KEY_STEP6);

  console.log("[STEP7_FORCE_VARS_FROM_STEP6_V0_1]", {
    hasStep6: !!step6,
    step6_job_model_key: step6?.job_model_key,
    scores: step6?.scores,
    hasExplain: !!loadOne(KEY_EXPL),
  });

  const explain = loadOne(KEY_EXPL);

  // Required data guard
  if(!step6 || typeof step6!=="object"){
    reportBox.innerHTML = `<span style="color:#b00020;font-weight:900;">未发现 Step6 结果</span><div style="margin-top:8px;color:rgba(14,18,32,.65);">请先回到 Step6 点刷新/重新计算，再进入 Step7。</div>`;
    actionsBox.innerHTML = `（生成中）`;
    rawBox.textContent = JSON.stringify({step1,k,s,a,h,step6,explain}, null, 2);
    return;
  }

  const jobModelKey = String(step6.job_model_key || "").trim();
  const roleLabel = String(step6.job_label || step1?.job_label || step1?.payload?.job_label || "").trim();

  // Load taxonomy labels
  const tax = await __rf_fetchJson(TAX_URL);
  const dict = __rf_buildLabelDict(tax);

  // STEP7_LOAD_FAMILY_STD_V0_1 (make famStd available for Report JSON domain_weights)
  const __jmAll = await __rf_fetchJson(JOB_MODELS_URL_V0_2);
  const __jmModels = (__jmAll && __jmAll.models && typeof __jmAll.models === "object") ? __jmAll.models : {};
  const __jm = (__jmModels && __jmModels[jobModelKey]) ? __jmModels[jobModelKey] : (
    Object.values(__jmModels).find(m=>String(m?.key||"").trim()===jobModelKey) || null
  );
  const __familyKey = String((__jm && (__jm.family || __jm.job_family)) || "").trim();

  const __famAll = await __rf_fetchJson(FAMILY_STD_URL_V0_1);
  const __famRows = Array.isArray(__famAll?.families) ? __famAll.families : [];
  const __famStd2 = __famRows.find(x => String(x?.key||x?.family||"").trim() === __familyKey) || null;

  try{
    const __w = famStd?.standard?.kash?.weights || famStd?.kash_weights || null;
    console.log("[STEP7_FAMSTD]", { jobModelKey, familyKey: __familyKey, famFound: !!famStd, w: __w });
  }catch(e){}

  // ---- load job_models + family standards (for professional narrative) ----
  const jmAll = await __rf_fetchJson(JOB_MODELS_URL_V0_2);
  const jmMap = (jmAll && jmAll.models) ? jmAll.models : (jmAll||{});
  const jm = (jmMap && typeof jmMap==="object") ? (jmMap[jobModelKey] || null) : null;
    familyKey = String((jm && (jm.family||jm.job_family)) || "").trim();

  const famAll = await __rf_fetchJson(FAMILY_STD_URL_V0_1);
  const famRows = (famAll && Array.isArray(famAll.families)) ? famAll.families : (famAll && Array.isArray(famAll.items) ? famAll.items : []);
  const fam = famRows.find(x=>String(x?.key||x?.family||"").trim()===familyKey) || null;

  // model summary (optional)
  const jmStdSummary = (jm && jm.standard && typeof jm.standard==="object" && jm.standard.summary) ? String(jm.standard.summary) : "";

  // Load SSOT required tags output
  const reqJson = await __rf_fetchJson(REQUIRED_TAGS_URL_V0_2_1);
  const idx = reqJson?.index || null;

  const pick = __rf_pickReqFromIndex(idx, jobModelKey);
  const hitRow = pick.req;

  // Derived tags from step6 payload (prefer step6.derived)
  const derivedK = __rf_normArr(step6?.derived?.k_tags || step6?.derivedK || step6?.k_tags || []);
  const derivedS = __rf_normArr(step6?.derived?.s_tags || step6?.derivedS || step6?.s_tags || []);

  // Required tags: prefer SSOT row; fallback to step6.required if exists
  const reqK = __rf_normArr(hitRow?.required_k_tags || step6?.required?.K || step6?.required_k_tags || []);
  const reqS = __rf_normArr(hitRow?.required_s_tags || step6?.required?.S || step6?.required_s_tags || []);
    let covK = __rf_coverage(derivedK, reqK);
    let covS = __rf_coverage(derivedS, reqS);
    // ---- STEP7_USE_STEP6_EXPLAIN_COVERAGE_V0_1 ----
    // Prefer Step6 explain coverage (same source as Step6 UI) to avoid mismatch.
    try{
      const exK = explain?.components?.coverage?.K;
      const exS = explain?.components?.coverage?.S;
      if (exK && (Array.isArray(exK.required) || Array.isArray(exK.hit) || Array.isArray(exK.miss))){
        covK = {
          score: Number(explain?.components?.coverage?.Kcov ?? covK.score ?? 0),
          req: Array.isArray(exK.required) ? exK.required : (covK.req||[]),
          hit: Array.isArray(exK.hit) ? exK.hit : (covK.hit||[]),
          miss: Array.isArray(exK.miss) ? exK.miss : (covK.miss||[])
        };
      }
      if (exS && (Array.isArray(exS.required) || Array.isArray(exS.hit) || Array.isArray(exS.miss))){
        covS = {
          score: Number(explain?.components?.coverage?.Scov ?? covS.score ?? 0),
          req: Array.isArray(exS.required) ? exS.required : (covS.req||[]),
          hit: Array.isArray(exS.hit) ? exS.hit : (covS.hit||[]),
          miss: Array.isArray(exS.miss) ? exS.miss : (covS.miss||[])
        };
      }
    }catch(e){}


  
  // ---- FORCE_NEEDBLOCK_FROM_COV_V0_2 ----
  const K_pct = Math.round(((covK && Number.isFinite(Number(covK.score))) ? Number(covK.score) : 0) * 100);
  const K_gap = (covK && Array.isArray(covK.miss)) ? covK.miss.length : 0;
  const S_pct = Math.round(((covS && Number.isFinite(Number(covS.score))) ? Number(covS.score) : 0) * 100);
  const S_gap = (covS && Array.isArray(covS.miss)) ? covS.miss.length : 0;

  // ---- EXPOSE_STEP7_COVERAGE_V0_1 ----
  try{
    window.__ROLE_FIT_STEP7_DEBUG__ = {
      K_pct, K_gap, S_pct, S_gap,
      covK, covS,
      jobModelKey: (typeof jobModelKey!=="undefined") ? jobModelKey : null
    };
    console.log("[STEP7_COV]", window.__ROLE_FIT_STEP7_DEBUG__);
  }catch(e){}
// STEP7_GAP_FROM_REQ_USER_TAGS_V0_1
  // Force hit/miss computation from: required(K/S) + user saved tags (Step2/3).
  // This prevents 'gap=0' when some other variable got emptied.
  try{
    const __kSaved = (k && Array.isArray(k.k_tags)) ? k.k_tags : (k && k.payload && Array.isArray(k.payload.k_tags) ? k.payload.k_tags : []);
    const __sSaved = (s && Array.isArray(s.s_tags)) ? s.s_tags : (s && s.payload && Array.isArray(s.payload.s_tags) ? s.payload.s_tags : []);

    const __norm = (arr)=> (Array.isArray(arr)?arr:[]).map(x=>String(x||"").trim()).filter(Boolean);
    const __uniq = (arr)=>{
      const out=[]; const seen=new Set();
      __norm(arr).forEach(x=>{ if(!seen.has(x)){ seen.add(x); out.push(x);} });
      return out;
    };
    const __toSet = (arr)=> new Set(__uniq(arr));

    const __recalc = (reqArr, userArr)=>{
      const req = __uniq(reqArr);
      const u = __toSet(userArr);
      const hit = req.filter(x=>u.has(x));
      const miss = req.filter(x=>!u.has(x));
      return { req, hit, miss, u };
    };

    if (covK && Array.isArray(covK.req) && covK.req.length){
      const r = __recalc(covK.req, __kSaved);
      covK.hit = r.hit;
      covK.miss = r.miss;
    }
    if (covS && Array.isArray(covS.req) && covS.req.length){
      const r = __recalc(covS.req, __sSaved);
      covS.hit = r.hit;
      covS.miss = r.miss;
    }

    console.log("[STEP7_GAP]", {
      K_req: (covK && covK.req)?covK.req.length:0,
      K_hit: (covK && covK.hit)?covK.hit.length:0,
      K_miss:(covK && covK.miss)?covK.miss.length:0,
      S_req: (covS && covS.req)?covS.req.length:0,
      S_hit: (covS && covS.hit)?covS.hit.length:0,
      S_miss:(covS && covS.miss)?covS.miss.length:0
    });

    // STEP7_FORCE_NEEDBLOCK_FROM_COV_V0_1
    // Always display "need block" using covK/covS (not Step6 K/S scores).
    const __NEED_K_PCT = Math.round(((covK && typeof covK.score==="number") ? covK.score : 0) * 100);
    const __NEED_S_PCT = Math.round(((covS && typeof covS.score==="number") ? covS.score : 0) * 100);
    const __NEED_K_GAP = (covK && Array.isArray(covK.miss)) ? covK.miss.length : 0;
    const __NEED_S_GAP = (covS && Array.isArray(covS.miss)) ? covS.miss.length : 0;
    try{
      console.log("[STEP7_NEEDBLOCK]", { K_pct:__NEED_K_PCT, K_gap:__NEED_K_GAP, S_pct:__NEED_S_PCT, S_gap:__NEED_S_GAP });
    }catch(e){}

  }catch(e){
    try{ console.warn("[STEP7_GAP] failed", String(e?.message||e)); }catch(_e){}
  }




  // STEP7_USE_STEP6_EXPLAIN_V0_1
  // Prefer Step6 computed scores + explain coverage (required/hit/miss), avoid re-compute -> 0%.
  try{
    const __s6 = step6 || null;
    const __ex = explain || null;

    // 1) force coverage score to Step6 (0~1)
    if (__s6 && __s6.scores){
      if (typeof __s6.scores.K === "number") covK.score = __s6.scores.K;
      if (typeof __s6.scores.S === "number") covS.score = __s6.scores.S;
    }

    // 2) force required/hit/miss to explain.components.coverage (most trustworthy)
    const __ck = __ex?.components?.coverage?.K;
    const __cs = __ex?.components?.coverage?.S;

    if (__ck && Array.isArray(__ck.required)){
      covK.req  = Array.isArray(__ck.required) ? __ck.required : covK.req;
      covK.hit  = Array.isArray(__ck.hit) ? __ck.hit : covK.hit;
      covK.miss = Array.isArray(__ck.miss) ? __ck.miss : covK.miss;
    }
    if (__cs && Array.isArray(__cs.required)){
      covS.req  = Array.isArray(__cs.required) ? __cs.required : covS.req;
      covS.hit  = Array.isArray(__cs.hit) ? __cs.hit : covS.hit;
      covS.miss = Array.isArray(__cs.miss) ? __cs.miss : covS.miss;
    }
  }catch(e){
    try{ console.warn("[STEP7] STEP7_USE_STEP6_EXPLAIN_V0_1 failed", String(e?.message||e)); }catch(_e){}
  }


  // STEP7_HIT_MISS_FROM_USER_TAGS_V0_1
  // Do NOT trust explain.hit/miss if empty; recompute from required + user saved tags (Step2/3).
  try{
    const __kSaved = (k && Array.isArray(k.k_tags)) ? k.k_tags : (k && k.payload && Array.isArray(k.payload.k_tags) ? k.payload.k_tags : []);
    const __sSaved = (s && Array.isArray(s.s_tags)) ? s.s_tags : (s && s.payload && Array.isArray(s.payload.s_tags) ? s.payload.s_tags : []);

    const __uniq = (arr)=>{
      const out=[]; const seen=new Set();
      (Array.isArray(arr)?arr:[]).forEach(x=>{
        const t=String(x||"").trim();
        if(!t || seen.has(t)) return;
        seen.add(t); out.push(t);
      });
      return out;
    };
    const __toSet = (arr)=> new Set(__uniq(arr));
    const __recalc = (reqArr, userArr)=>{
      const req = __uniq(reqArr);
      const u = __toSet(userArr);
      const hit = req.filter(x=>u.has(x));
      const miss = req.filter(x=>!u.has(x));
      return { req, hit, miss };
    };

    if (Array.isArray(covK.req) && covK.req.length){
      const r = __recalc(covK.req, __kSaved);
      covK.hit = r.hit; covK.miss = r.miss;
    }
    if (Array.isArray(covS.req) && covS.req.length){
      const r = __recalc(covS.req, __sSaved);
      covS.hit = r.hit; covS.miss = r.miss;
    }
  }catch(e){
    try{ console.warn("[STEP7] STEP7_HIT_MISS_FROM_USER_TAGS_V0_1 failed", String(e?.message||e)); }catch(_e){}
  }



  // Scores
  const overallPct = Number(explain?.fit?.pct ?? __rf_pct100(step6?.scores?.overall));
  const matchPct = __rf_pct100(step6?.scores?.overall_match);

  const A_pct = __rf_pct100(step6?.scores?.A);
  const H_pct = __rf_pct100(step6?.scores?.H);

  // Weights
  const weights = {
    wA: explain?.weights?.overall?.wA ?? explain?.weights?.wA ?? 0.45,
    wH: explain?.weights?.overall?.wH ?? explain?.weights?.wH ?? 0.20,
    wCov: explain?.weights?.overall?.wCov ?? explain?.weights?.wCov ?? 0.35
  };

  // Render report (user-facing)
  const html = renderUserReport({
    roleLabel, jobModelKey, dict,
    familyKey, familyStd: fam, jmStdSummary,
    overallPct: (isFinite(overallPct)?overallPct:0),
    matchPct: (isFinite(matchPct)?matchPct:0),
    covK, covS,
    A_pct, H_pct,
    weights
  });

  reportBox.innerHTML = html;
  // ---- write Report JSON (v0.1) ----
  try{
    const __oneLine = `结论：${overallPct>=80?"高度匹配":(overallPct>=60?"部分匹配":"低匹配")}（Overall ${overallPct}% / Match ${matchPct}%）`;
    const __reqObj = {
      k: (covK && Array.isArray(covK.req)) ? covK.req : [],
      s: (covS && Array.isArray(covS.req)) ? covS.req : [],
      h: [],
      a: [],
      caps: []
    };
    const __coverage = {
      K: (covK && typeof covK.score==="number") ? covK.score : null,
      S: (covS && typeof covS.score==="number") ? covS.score : null,
      K_req: (covK && Array.isArray(covK.req)) ? covK.req.length : 0,
      K_hit: (covK && Array.isArray(covK.hit)) ? covK.hit.length : 0,
      K_miss:(covK && Array.isArray(covK.miss))? covK.miss.length: 0,
      S_req: (covS && Array.isArray(covS.req)) ? covS.req.length : 0,
      S_hit: (covS && Array.isArray(covS.hit)) ? covS.hit.length : 0,
      S_miss:(covS && Array.isArray(covS.miss))? covS.miss.length: 0,
    };
    const __byDomain = {
      K: (covK && typeof covK.score==="number") ? Math.round(covK.score*100) : null,
      S: (covS && typeof covS.score==="number") ? Math.round(covS.score*100) : null,
      A: (typeof A_pct==="number") ? A_pct : null,
      H: (typeof H_pct==="number") ? H_pct : null,
      CAPS: null
    };
    const __domainW = {
      K: null, A: null, S: null, H: null, CAPS: null
    };
    const __reportJson = __rf_buildStep7ReportJson({
      job_model_key: jobModelKey,
      overallPct, matchPct,
      oneLine: __oneLine,
      standard_summary: "",
      required: __reqObj,
      domain_weights: __domainW,
      by_domain: __byDomain,
      coverage: __coverage,
      action_plan: { "30d":[], "60d":[], "90d":[] }
    });
    window.__ROLE_FIT_STEP7_REPORT__ = __reportJson;
    try{ localStorage.setItem(KEY_STEP7_REPORT, JSON.stringify(__reportJson)); }catch(e){}
    try{ console.log("[STEP7_REPORT_JSON]", { key: KEY_STEP7_REPORT, hasWindow: true, hasLS: true }); }catch(e){}
  }catch(e){
    try{ console.warn("[STEP7_REPORT_JSON] failed", String(e?.message||e)); }catch(_e){}
  }


  // Actions box: reuse the "下一步行动" block from report for now (simple)
  // If you want a separate, shorter action list later, split it here.
  // ACTION_PLAN_RENDER_V0_1: use explainability action templates
    try{
      const expl = await __rf_loadJsonOnce(EXPL_LIB_URL_V0_1, "EXPL");
      const t2i  = await __rf_loadJsonOnce(TAG2ITEM_URL_V0_1, "T2I");
      const maps = __rf_buildActionMaps(expl, t2i);

      // prefer miss tags (top 3 each)
      const missS = (covS && Array.isArray(covS.miss)) ? covS.miss.slice(0,3) : [];
      const missK = (covK && Array.isArray(covK.miss)) ? covK.miss.slice(0,3) : [];

      const lines = [];
      lines.push('<div style="font-weight:900;margin-bottom:6px;">下一步行动（建议路径）</div>');

      if (missS.length){
        lines.push('<div style="margin-top:6px;"><b>先补 S（技能）缺口</b>：</div>');
        lines.push('<div style="margin-top:4px;line-height:1.75;">' + missS.map(t=>__rf_actionLineForTag(t, maps, dict)).join('<br/><br/>') + '</div>');
      }else{
        lines.push('<div style="margin-top:6px;color:rgba(14,18,32,.65);">S（技能）暂无缺口：建议把已命中能力整理成 1 份可验证材料（案例页/方案页/复盘页）后复测。</div>');
      }

      if (missK.length){
        lines.push('<div style="margin-top:10px;"><b>再补 K（知识）缺口</b>：</div>');
        lines.push('<div style="margin-top:4px;line-height:1.75;">' + missK.map(t=>__rf_actionLineForTag(t, maps, dict)).join('<br/><br/>') + '</div>');
      }else{
        lines.push('<div style="margin-top:10px;color:rgba(14,18,32,.65);">K（知识）暂无缺口：建议补 1 个“可展示的知识证明”（课程/证书/读书笔记/指标口径说明）提升可信度。</div>');
      }

      actionsBox.innerHTML = lines.join('');
    }catch(e){
      console.warn("[STEP7_ACTION] action_templates render failed", e);
      actionsBox.innerHTML = "（行动模板加载失败：请先在中台确认 role_fit_explainability_lib_v0_1.json 已生成且可访问）";
    }

  rawBox.textContent = JSON.stringify({
    step1,k,s,a,h,
    step6_keys: Object.keys(step6||{}),
    jobModelKey, pickedReqKey: pick.hitKey,
    derivedK, derivedS,
    reqK, reqS,
    covK, covS,
    scores: step6?.scores,
    explain_keys: explain ? Object.keys(explain) : null
  }, null, 2);
}

main().catch((e)=>{
  const box = document.getElementById("reportBox");
  if(box){
    box.innerHTML = `<div style="color:#b00020;font-weight:900;">生成失败：</div><pre style="white-space:pre-wrap;word-break:break-word;">${__rf_esc(e?.stack||e?.message||String(e))}</pre>`;
  }
  const raw = document.getElementById("rawBox");
  if(raw) raw.textContent = String(e?.stack||e?.message||e);
});
