import fs from "node:fs";

const taxP = "apps/role_fit/data/json/role_fit_taxonomy_v0_2.json";

function readJson(p){ return JSON.parse(fs.readFileSync(p,"utf-8")); }
function writeJson(p, j){ fs.writeFileSync(p, JSON.stringify(j,null,2)+"\n","utf-8"); }

function keyOf(x){ return String(x?.key || x?.id || x?.value || "").trim(); }
function uniq(arr){
  const out=[]; const seen=new Set();
  for(const x of (arr||[])){
    const k = String(x||"").trim();
    if(!k || seen.has(k)) continue;
    seen.add(k); out.push(k);
  }
  return out;
}

function ensureSection(tax, sec){
  if (!(sec in tax) || !Array.isArray(tax[sec])) tax[sec] = [];
}

function ensureTag(arr, def){
  const k = String(def.key||"").trim();
  if(!k) return {added:false, key:""};
  if(arr.some(x=>keyOf(x)===k)) return {added:false, key:k};

  const label_zh = String(def.label_zh||"").trim();
  const label_jp = String(def.label_jp||"").trim();
  const desc = String(def.desc||"").trim();

  const baseAliases = [];
  if (label_zh) baseAliases.push(label_zh);
  if (label_jp) baseAliases.push(label_jp);

  const aliases = uniq([ ...(Array.isArray(def.aliases)?def.aliases:[]), ...baseAliases ]);

  arr.push({
    key: k,
    label: label_zh || label_jp || k,
    label_zh: label_zh || "",
    label_jp: label_jp || "",
    desc: desc || "",
    aliases
  });
  return {added:true, key:k};
}

function ensureDim(arr, def){
  const k = String(def.key||"").trim();
  if(!k) return {added:false, key:""};
  if(arr.some(x=>keyOf(x)===k)) return {added:false, key:k};

  const label_zh = String(def.label_zh||"").trim();
  const label_jp = String(def.label_jp||"").trim();
  const desc = String(def.desc||"").trim();

  arr.push({
    key: k,
    label: label_zh || label_jp || k,
    label_zh: label_zh || "",
    label_jp: label_jp || "",
    desc: desc || ""
  });
  return {added:true, key:k};
}

// ---------- PATCH v0.2.1 ----------
const PATCH = {
  K_TAGS: [
    { key:"req_definition",        label_zh:"需求/要求理解", label_jp:"要求理解", desc:"能把要求转成边界、约束与验收口径" },
    { key:"domain_knowledge",      label_zh:"领域/行业知识", label_jp:"ドメイン理解", desc:"业务流程、术语、指标、常见风险理解" },
    { key:"governance_audit",      label_zh:"治理/审计基础", label_jp:"ガバナンス基礎", desc:"规程、留痕、权限与审计前提理解" },
    { key:"risk_management",       label_zh:"风险知识", label_jp:"リスク知識", desc:"识别常见风险并进行分级与应对理解" },
    { key:"data_metrics",          label_zh:"数据指标理解", label_jp:"データ理解", desc:"指标口径、偏差与解释边界理解" },
    { key:"system_design_basics",  label_zh:"技术基础", label_jp:"技術基礎", desc:"系统/依赖/变更/可用性等基础概念" },
    { key:"security_basics",       label_zh:"安全基础", label_jp:"セキュリティ基礎", desc:"最小权限/威胁/漏洞/响应等基础" },
    { key:"finance_basics",        label_zh:"财务基础", label_jp:"財務基礎", desc:"成本/预算/ROI 等基础概念" },
  ],
  S_TAGS: [
    { key:"tooling",              label_zh:"工具熟练度", label_jp:"ツール運用", desc:"Jira/Excel/BI/安全工具等（由岗位细化）" },
    { key:"documentation",        label_zh:"文档化", label_jp:"ドキュメンテーション", desc:"PRD/规格/报告/记录的结构化输出" },
    { key:"execution_delivery",   label_zh:"执行推进", label_jp:"実行推進", desc:"把计划推进到交付，解决阻塞" },
    { key:"analytics_sql_bi",     label_zh:"分析技能", label_jp:"分析スキル", desc:"SQL/BI/模型/分析框架等（岗位细化）" },
    { key:"process_standardize",  label_zh:"流程运用与标准化", label_jp:"プロセス運用", desc:"流程建立/遵循/持续优化" },
    { key:"quality_assurance",    label_zh:"质量管理技能", label_jp:"品質管理", desc:"质量标准、检查点、验收与返工控制" },
    { key:"customer_solution",    label_zh:"客户理解与方案", label_jp:"顧客理解・提案", desc:"理解客户场景并形成可落地方案" },
    { key:"risk_control",         label_zh:"风险控制技能", label_jp:"リスク対応", desc:"预案/升级/复盘等降低损失能力" },
  ],
  A_TAGS: [
    { key:"structured_thinking",   label_zh:"结构化思考", label_jp:"構造化思考", desc:"MECE/假设树/因果链拆解复杂问题" },
    { key:"root_cause",            label_zh:"根因分析", label_jp:"原因分析", desc:"从现象到根因，提出可验证对策" },
    { key:"decision_making",       label_zh:"决策与取舍", label_jp:"意思決定", desc:"权衡资源/风险做取舍并说明依据" },
    { key:"cross_team_alignment",  label_zh:"跨部门对齐", label_jp:"合意形成", desc:"促成一致行动与承诺，解决分歧" },
    { key:"planning_roadmap",      label_zh:"规划与路线图", label_jp:"計画策定", desc:"里程碑、资源、风险、指标的计划能力" },
    { key:"learning_agility",      label_zh:"学习敏捷性", label_jp:"学習敏捷性", desc:"快速学习并迁移到新场景" },
    { key:"systems_thinking",      label_zh:"系统思考", label_jp:"システム思考", desc:"全局视角做系统最优而非局部最优" },
    { key:"stakeholder_mgmt",      label_zh:"利益相关方管理", label_jp:"ステークホルダー管理", desc:"识别关键人诉求与影响力并制定策略" },
  ],
  H_DIMS: [
    { key:"ownership",            label_zh:"Ownership/主动性", label_jp:"オーナーシップ", desc:"主动闭环、对结果负责" },
    { key:"time_management",      label_zh:"时间管理", label_jp:"時間管理", desc:"稳定节奏、优先级与抗干扰" },
    { key:"feedback_iteration",   label_zh:"反馈与改进", label_jp:"フィードバック活用", desc:"主动获取反馈、复盘迭代" },
    { key:"quality_mindset",      label_zh:"质量习惯", label_jp:"品質志向", desc:"维持标准、减少“差不多”" },
    { key:"risk_awareness",       label_zh:"风险意识", label_jp:"リスク意識", desc:"预防性识别与规避风险" },
    { key:"collaboration",        label_zh:"协作习惯", label_jp:"協働習慣", desc:"信息共享、降低协作摩擦" },
    { key:"compliance",           label_zh:"合规遵守习惯", label_jp:"コンプライアンス遵守", desc:"规则、留痕、权限与数据合规习惯" },
    { key:"continuous_learning",  label_zh:"持续学习习惯", label_jp:"学習習慣", desc:"稳定学习与沉淀可复用资产" },
  ]
};

const tax = readJson(taxP);
ensureSection(tax, "K_TAGS");
ensureSection(tax, "S_TAGS");
ensureSection(tax, "A_TAGS");
ensureSection(tax, "H_DIMS");

let added = {K:0,S:0,A:0,H:0};

for(const d of PATCH.K_TAGS){
  const r = ensureTag(tax.K_TAGS, d);
  if(r.added) added.K++;
}
for(const d of PATCH.S_TAGS){
  const r = ensureTag(tax.S_TAGS, d);
  if(r.added) added.S++;
}
for(const d of PATCH.A_TAGS){
  const r = ensureTag(tax.A_TAGS, d);
  if(r.added) added.A++;
}
for(const d of PATCH.H_DIMS){
  const r = ensureDim(tax.H_DIMS, d);
  if(r.added) added.H++;
}

tax.meta = tax.meta || {};
tax.meta.version = tax.meta.version || "v0.2";
tax.meta.taxonomy_patch_v0_2_1 = {
  ts: Date.now(),
  note: "taxonomy_v0_2 patch v0.2.1: add K/S/A/H keys aligned with standard_lib tag_map",
  added
};

const backup = taxP + `.bak_patch_v0_2_1_${Date.now()}`;
fs.copyFileSync(taxP, backup);
writeJson(taxP, tax);

console.log("[OK] taxonomy v0.2.1 patched:", { backup, added, K_n:tax.K_TAGS.length, S_n:tax.S_TAGS.length, A_n:tax.A_TAGS.length, H_n:tax.H_DIMS.length });
