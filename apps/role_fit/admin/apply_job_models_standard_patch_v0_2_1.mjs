import fs from "node:fs";

const jmPath = "apps/role_fit/data/json/job_models_v0_2.json";
const patchPath = "apps/role_fit/data/json/job_models_v0_2_standard_patch_v0_2_1.json"; // 你把文件放到这里

function readJson(p){ return JSON.parse(fs.readFileSync(p,"utf-8")); }
function writeJson(p, obj){ fs.writeFileSync(p, JSON.stringify(obj,null,2)+"\n", "utf-8"); }

const jmAll = readJson(jmPath);
const models = jmAll.models || jmAll; // 兼容 {models:{}} / {}

const patch = readJson(patchPath);
const pModels = patch?.job_models || {};

let touched = 0;
let skipped = 0;
let missing = [];

for (const [roleKey, roleObj] of Object.entries(pModels)){
  const std = roleObj?.standard;
  if (!std) { skipped++; continue; }

  // 规则：优先同名 key；如果不存在，则尝试去掉层级后缀（_l3/_l4/_l5）
  const direct = String(roleKey||"").trim();
  const fallback = direct.replace(/_l\d+$/,"");

  const targetKey =
    (models[direct] ? direct :
     models[fallback] ? fallback : "");

  if (!targetKey){
    missing.push(direct);
    continue;
  }

  const m = models[targetKey];
  m.standard = {
    summary: String(std.summary||"").trim(),
    core_traits: Array.isArray(std.core_traits) ? std.core_traits : [],
    trainable_traits: Array.isArray(std.trainable_traits) ? std.trainable_traits : [],
    evidence_templates: Array.isArray(std.evidence_templates) ? std.evidence_templates : []
  };
  touched++;
}

writeJson(jmPath, jmAll);

console.log("[OK] applied job_model standard patch:", {
  patch_models_n: Object.keys(pModels).length,
  touched,
  missing_n: missing.length,
  missing_sample_12: missing.slice(0,12)
});
