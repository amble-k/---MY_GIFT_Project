import fs from "node:fs";

const taxP = "apps/role_fit/data/json/role_fit_taxonomy_v0_2.json";
const jmP  = "apps/role_fit/data/json/job_models_v0_2.json";

const tax = JSON.parse(fs.readFileSync(taxP, "utf-8"));
const jm  = JSON.parse(fs.readFileSync(jmP,  "utf-8"));

const K = Array.isArray(tax.K_TAGS) ? tax.K_TAGS : [];
const S = Array.isArray(tax.S_TAGS) ? tax.S_TAGS : [];
const H = Array.isArray(tax.H_DIMS) ? tax.H_DIMS : [];

const kMap = new Map(K.map(x=>[String(x?.key||x?.id||"").trim(), String(x?.label||"").trim()]));
const sMap = new Map(S.map(x=>[String(x?.key||x?.id||"").trim(), String(x?.label||"").trim()]));
const hMap = new Map(H.map(x=>[String(x?.key||x?.id||"").trim(), String(x?.label||"").trim()]));

function uniq(arr){
  const out=[]; const seen=new Set();
  for(const x of (Array.isArray(arr)?arr:[])){
    const k = String(x||"").trim();
    if(!k || seen.has(k)) continue;
    seen.add(k); out.push(k);
  }
  return out;
}

function labels(keys, map){
  const arr = uniq(keys);
  return arr.map(k=> map.get(k) || k);
}

function toKey(m){
  return String(m?.key||m?.id||m?.value||"").trim();
}

function buildStandard(m){
  const key   = toKey(m);
  const title = String(m?.title_zh||m?.title||key||"").trim();
  const family= String(m?.family||"").trim();
  const jd    = String(m?.jd_text||"").trim();

  const reqK = uniq(m?.required_k_tags);
  const reqS = uniq(m?.required_s_tags);
  const reqH = uniq(m?.required_h_dims);

  const reqK_L = labels(reqK, kMap);
  const reqS_L = labels(reqS, sMap);
  const reqH_L = labels(reqH, hMap);

  // 这段是给“用户看的标准”，不是给开发看的
  const summary = [
    `**岗位标准（为什么这样构成）**：${title} 的核心是把“目标→方案→协作→结果”落到可验证的产出。`,
    jd ? `**典型产出方式**：${jd}` : `**典型产出方式**：围绕岗位目标产生可交付成果，并可被他人验证。`,
    `因此，模型把胜任度拆成 4 个部分：`,
    `- **A（风格/天赋）**：你做事方式是否贴合岗位目标的“默认节奏与决策方式”。`,
    `- **K（知识）**：你是否具备理解问题域与方法论的知识底座。`,
    `- **S（技能）**：你是否能把事情做出来（沟通、解决问题、落地等）。`,
    `- **H（习惯）**：你是否能稳定重复高质量产出（守时、闭环、复盘等）。`
  ].join("\n");

  const standard = {
    version: "standard_v0_1",
    summary,
    // “标准构成”——直接把 required 标签翻译成中文给用户看
    standard_components: {
      K_required: reqK_L,
      S_required: reqS_L,
      H_required: reqH_L
    },
    // “如何证明你符合标准”——引导用户补材料
    evidence_guidance: {
      K: [
        "把与你的专业/证书/培训相关的关键词补全到知识页（越具体越好）。",
        "用 1 个案例说明你如何使用这些知识做出判断/设计方案（可复盘）。"
      ],
      S: [
        "补充 1 个可展示材料（PPT/方案/复盘/邮件纪要/流程图），证明你具备关键技能。",
        "每个技能最好能对应一个‘情境→动作→结果（指标/对比）’。"
      ],
      H: [
        "用 2~3 个细节证明你的习惯稳定：守时、闭环、计划、复盘、抗波动。",
        "可用‘周报/复盘模板/项目节奏’等作为证据。"
      ],
      A: [
        "用一个真实情境描述你的决策/推进方式，并说明对结果的贡献。",
        "如果你的风格与岗位不同，也可以说明你如何调整策略。"
      ]
    },
    // 留给未来：KASH 结构化（先占位，不阻塞现在）
    kash_schema: {
      K: reqK,
      S: reqS,
      H: reqH,
      A: { target: (m?.a_target ?? null), alpha: (m?.a_alpha ?? null) }
    }
  };

  return standard;
}

const modelsMap = jm.models && typeof jm.models==="object" ? jm.models : {};
let touched = 0;

for(const [k, m] of Object.entries(modelsMap)){
  if(!m || typeof m!=="object") continue;
  // 只补齐缺失的 standard.summary，避免覆盖你手工写过的内容
  const has = m.standard && typeof m.standard==="object" && String(m.standard.summary||"").trim();
  if(has) continue;

  m.standard = buildStandard(m);
  touched++;
}

const bak = jmP.replace(/\.json$/i, `.bak_add_standard_${Date.now()}.json`);
fs.writeFileSync(bak, JSON.stringify(jm, null, 2) + "\n", "utf-8");
fs.writeFileSync(jmP,  JSON.stringify(jm, null, 2) + "\n", "utf-8");

console.log("OK patched job_models_v0_2: added standard blocks =", { touched, backup: bak });
