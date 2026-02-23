import fs from "node:fs";

const taxP = "apps/role_fit/data/json/role_fit_taxonomy_v0_2.json";

function readJson(p){ return JSON.parse(fs.readFileSync(p,"utf-8")); }
function writeJson(p, j){ fs.writeFileSync(p, JSON.stringify(j,null,2)+"\n","utf-8"); }

const tax = readJson(taxP);
if (!tax || typeof tax !== "object") throw new Error("taxonomy json not object");

tax.K_TAGS = Array.isArray(tax.K_TAGS) ? tax.K_TAGS : [];
tax.S_TAGS = Array.isArray(tax.S_TAGS) ? tax.S_TAGS : [];

const keyOf = (t)=> String(t?.key || t?.id || t?.value || "").trim();
const hasKey = (arr, k)=> arr.some(x=> keyOf(x)===k);

const ensureTag = (ns, def)=>{
  const arr = ns==="K" ? tax.K_TAGS : tax.S_TAGS;
  const k = def.key;
  if (!k) return false;
  if (hasKey(arr, k)) return false;
  arr.push({
    key: def.key,
    label: def.label || def.key,
    aliases: Array.isArray(def.aliases) ? def.aliases : []
  });
  return true;
};

// 这批来自 smoke WARN：
// tooling, documentation, execution_delivery, analytics_sql_bi, process_standardize,
// quality_assurance, customer_solution, risk_control, time_management,
// feedback_iteration, quality_mindset, risk_awareness
//
// 归类策略（先打通链路）：
// - S：工具/文档/交付/分析工具/流程标准化/QA/客户解决方案/时间管理/反馈迭代
// - K：风控/风险意识/质量意识（偏“原则/知识/意识形态”）
const ADD = [
  // S
  { ns:"S", key:"tooling",              label:"工具使用", aliases:["工具使用","Tooling","工具链","效率工具","办公工具","协作工具"] },
  { ns:"S", key:"documentation",        label:"文档能力", aliases:["文档","文档能力","Documentation","资料整理","文书","记录"] },
  { ns:"S", key:"execution_delivery",   label:"执行交付", aliases:["执行交付","交付","Delivery","推进交付","按期交付","落地交付"] },
  { ns:"S", key:"analytics_sql_bi",     label:"SQL/BI 分析", aliases:["SQL","BI","数据分析","报表","看板","Analytics","SQL/BI"] },
  { ns:"S", key:"process_standardize",  label:"流程标准化", aliases:["流程标准化","标准化","SOP","流程优化","规范化","Process Standardize"] },
  { ns:"S", key:"quality_assurance",    label:"质量保障", aliases:["质量保障","QA","质量检查","质量验收","测试","Quality Assurance"] },
  { ns:"S", key:"customer_solution",    label:"客户解决方案", aliases:["客户解决方案","解决方案","方案设计","客户方案","Solution","Solutioning"] },
  { ns:"S", key:"time_management",      label:"时间管理", aliases:["时间管理","优先级管理","排期","日程管理","节奏管理","Time Management"] },
  { ns:"S", key:"feedback_iteration",   label:"反馈迭代", aliases:["反馈迭代","迭代","复盘迭代","快速迭代","持续改进","Feedback Iteration"] },

  // K
  { ns:"K", key:"risk_control",         label:"风险控制", aliases:["风险控制","风控","Risk Control","风险处置","风险管理"] },
  { ns:"K", key:"risk_awareness",       label:"风险意识", aliases:["风险意识","合规意识","风控意识","Risk Awareness","风险敏感度"] },
  { ns:"K", key:"quality_mindset",      label:"质量意识", aliases:["质量意识","质量标准","Quality Mindset","质量观","严谨性"] },
];

let addedK = 0, addedS = 0;
for (const x of ADD){
  const ok = ensureTag(x.ns, x);
  if (ok){
    if (x.ns==="K") addedK++;
    else addedS++;
  }
}

tax.meta = tax.meta || {};
tax.meta.version = tax.meta.version || "v0.2";
tax.meta.taxonomy_patch = {
  ...(tax.meta.taxonomy_patch || {}),
  ts: Date.now(),
  note: "add missing tag keys referenced by standard_lib tag_map (batch v0_2)",
  addedK, addedS
};

const backup = taxP + `.bak_add_missing_tags_batch2_${Date.now()}`;
fs.copyFileSync(taxP, backup);
writeJson(taxP, tax);

console.log("[OK] taxonomy patched (batch2):", { backup, addedK, addedS });
