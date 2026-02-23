import fs from "node:fs";

const taxP = "apps/role_fit/data/json/role_fit_taxonomy_v0_2.json";

const WARN_KEYS = [
  "collaboration",
  "continuous_learning",
  "stress_resilience",
  "conflict_handling",
  "ambiguity_handling",
  "change_management",
  "negative_feedback",
  "ethics_grayzone",
  "customer_incident",
  "reprioritization"
];

function readJson(p){ return JSON.parse(fs.readFileSync(p,"utf-8")); }
function writeJson(p, j){ fs.writeFileSync(p, JSON.stringify(j,null,2)+"\n","utf-8"); }
function keyOf(x){ return String(x?.key || x?.id || x?.value || "").trim(); }

function ensureArray(obj, k){
  if(!(k in obj) || !Array.isArray(obj[k])) obj[k] = [];
}

function addDim(arr, k, labelZh, labelJp, desc){
  if(arr.some(x=>keyOf(x)===k)) return false;
  arr.push({
    key: k,
    label: labelZh || labelJp || k,
    label_zh: labelZh || "",
    label_jp: labelJp || "",
    desc: desc || ""
  });
  return true;
}

// 先给一套可用的 zh/jp/desc（后续你给正式文案我再批量替换）
const META = {
  collaboration:       { zh:"协作习惯", jp:"協働習慣", desc:"信息共享、降低协作摩擦、形成稳定配合" },
  continuous_learning: { zh:"持续学习习惯", jp:"学習習慣", desc:"稳定学习与沉淀可复用资产" },
  stress_resilience:   { zh:"抗压韧性", jp:"レジリエンス", desc:"在压力下保持稳定输出与恢复能力" },
  conflict_handling:   { zh:"冲突处理", jp:"対立調整", desc:"在分歧冲突中推进对齐与可执行决策" },
  ambiguity_handling:  { zh:"不确定性应对", jp:"曖昧耐性", desc:"信息不完整时仍能推进试验与闭环" },
  change_management:   { zh:"变更管理", jp:"変更管理", desc:"面对变更能同步影响、控风险、稳交付" },
  negative_feedback:   { zh:"负面反馈应对", jp:"ネガフィードバック対応", desc:"吸收批评并转成改进动作，不情绪化" },
  ethics_grayzone:     { zh:"灰度伦理判断", jp:"倫理グレーゾーン判断", desc:"灰度边界下保持合规与底线" },
  customer_incident:   { zh:"客户事故处置", jp:"顧客インシデント対応", desc:"客户侧事故的响应、升级、复盘能力" },
  reprioritization:    { zh:"优先级重排", jp:"優先順位見直し", desc:"目标变化时重排优先级并保持节奏" },
};

const tax = readJson(taxP);
ensureArray(tax, "H_DIMS");
ensureArray(tax, "K_TAGS");
ensureArray(tax, "S_TAGS");
ensureArray(tax, "A_TAGS");

let added = 0;
for(const k of WARN_KEYS){
  const m = META[k] || {zh:k, jp:k, desc:""};
  const ok = addDim(tax.H_DIMS, k, m.zh, m.jp, m.desc);
  if(ok) added++;
}

tax.meta = tax.meta || {};
tax.meta.taxonomy_patch_v0_2_2 = {
  ts: Date.now(),
  note: "add missing tag_map keys into taxonomy.H_DIMS (from standard_lib_smoke warn list)",
  added_h_dims: added,
  keys: WARN_KEYS
};

const backup = taxP + `.bak_patch_v0_2_2_${Date.now()}`;
fs.copyFileSync(taxP, backup);
writeJson(taxP, tax);

console.log("[OK] patched taxonomy warn keys -> H_DIMS:", { backup, added_h_dims: added, H_n: tax.H_DIMS.length });
