import fs from "node:fs";

function readJson(p){ return JSON.parse(fs.readFileSync(p,"utf-8")); }
function ok(msg, obj){ console.log("[OK]", msg, obj?JSON.stringify(obj,null,2):""); }
function bad(msg, obj){ console.log("[FAIL]", msg, obj?JSON.stringify(obj,null,2):""); process.exitCode = 1; }

const jm = readJson("apps/role_fit/data/json/job_models_v0_2.json");
const models = jm.models || jm;
const keys = Object.keys(models);

const patchP = "apps/role_fit/data/json/job_models_v0_2_standard_patch_v0_2_1.json";
const hasPatch = fs.existsSync(patchP);
ok("job_models_v0_2 loaded", { models_n: keys.length, hasPatchJson: hasPatch });

let stdN = 0, stdMissing = [];
for(const k of keys){
  const m = models[k];
  const std = m && m.standard;
  const okStd = std && typeof std==="object" && String(std.summary||"").trim().length>0;
  if(okStd) stdN++; else stdMissing.push(k);
}
if(stdN>0) ok("job_models standard blocks present", { stdN, missingN: stdMissing.length, missing_sample_10: stdMissing.slice(0,10) });
else bad("NO standard blocks found in job_models_v0_2.json", { stdN, missingN: stdMissing.length });

const step7p = "apps/role_fit/pages/step7_report/step7_report.js";
const step7 = fs.readFileSync(step7p, "utf-8");
const markers = [
  "JOB_MODELS_URL",
  "jm.standard",
  "std?.summary",
  "std.core_traits",
  "std.trainable_traits",
  "std.evidence_templates",
  "你与岗位模型的关系",
  "证据链"
];
const miss = markers.filter(x=>!step7.includes(x));
if(miss.length===0) ok("Step7 uses standard-based narrative (markers all found)");
else bad("Step7 missing narrative markers", { missing_markers: miss });

const step6p = "apps/role_fit/pages/step6_eval/step6_eval.js";
const step6 = fs.readFileSync(step6p,"utf-8");
const hasSaveEval = step6.includes('localStorage.setItem("ROLE_FIT_STEP6_EVAL_V0_1"') || step6.includes('localStorage.setItem(KEY_STEP6');
const hasExplain = step6.includes('ROLE_FIT_STEP6_EXPLAIN_V0_1') || step6.includes("explain_v0_1");
if(hasSaveEval && hasExplain) ok("Step6 persists eval+explain", { hasSaveEval, hasExplain });
else bad("Step6 does NOT persist eval/explain as expected", { hasSaveEval, hasExplain });

console.log("\n=== SUMMARY ===");
console.log("models_n =", keys.length);
console.log("standard_blocks_n =", stdN);
console.log("exit_code =", process.exitCode||0);
