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

  const tag = {
    key: def.key,
    label: def.label || def.key,
    aliases: Array.isArray(def.aliases) ? def.aliases : []
  };
  arr.push(tag);
  return true;
};

// ---- missing keys from SMOKE WARN ----
// 归类原则：
// - K：知识/领域/治理/风险/体系/系统设计/安全等
// - S：需求定义/根因分析/决策/跨团队对齐/路线图规划/系统思考等（偏能力）
const ADD = [
  // S (skills)
  { ns:"S", key:"req_definition",       label:"需求定义", aliases:["需求定义","需求澄清","需求分析","需求拆解","PRD","Req Definition","Requirement Definition"] },
  { ns:"S", key:"root_cause",           label:"根因分析", aliases:["根因分析","RCA","5Why","5W1H","问题根因","Root Cause","Root Cause Analysis"] },
  { ns:"S", key:"decision_making",      label:"决策能力", aliases:["决策","决策能力","判断","取舍","Decision Making","决策分析"] },
  { ns:"S", key:"cross_team_alignment", label:"跨团队对齐", aliases:["跨团队对齐","对齐","协同对齐","跨部门协作","Cross-team Alignment","Alignment"] },
  { ns:"S", key:"planning_roadmap",     label:"规划与路线图", aliases:["路线图","Roadmap","规划","计划","阶段规划","里程碑规划","Roadmap Planning"] },
  { ns:"S", key:"systems_thinking",     label:"系统思考", aliases:["系统思考","系统性思维","整体思维","端到端","Systems Thinking","System Thinking"] },

  // K (knowledge)
  { ns:"K", key:"domain_knowledge",     label:"领域知识", aliases:["领域知识","行业知识","Domain Knowledge","行业理解","业务理解"] },
  { ns:"K", key:"governance_audit",     label:"治理与审计", aliases:["治理","审计","合规审计","内控","Governance","Audit","IT审计"] },
  { ns:"K", key:"risk_management",      label:"风险管理", aliases:["风险管理","风控","Risk Management","风险识别","风险评估","风险控制"] },
  { ns:"K", key:"data_metrics",         label:"数据与指标体系", aliases:["指标体系","Metrics","KPI","北极星指标","数据指标","Data Metrics"] },
  { ns:"K", key:"system_design_basics", label:"系统设计基础", aliases:["系统设计","架构基础","System Design","基础架构","系统架构"] },
  { ns:"K", key:"security_basics",      label:"安全基础", aliases:["安全基础","信息安全","Security","安全合规","安全策略","基础安全"] },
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
tax.meta.taxonomy_patch = { ts: Date.now(), addedK, addedS, note:"add missing tag keys referenced by standard_lib tag_map" };

const backup = taxP + `.bak_add_missing_tags_${Date.now()}`;
fs.copyFileSync(taxP, backup);
writeJson(taxP, tax);

console.log("[OK] taxonomy patched with missing tag keys:", { backup, addedK, addedS });
