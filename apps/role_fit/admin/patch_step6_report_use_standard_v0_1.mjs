import fs from "node:fs";

const p = "apps/role_fit/pages/step6_eval/step6_eval.js";
let s = fs.readFileSync(p, "utf-8");

if (s.includes("REPORT_V0_3_RENDER")) {
  console.log("SKIP: Step6 already patched (REPORT_V0_3_RENDER).");
  process.exit(0);
}

const anchor = "box.innerHTML = html;";
const idx = s.indexOf(anchor);
if (idx < 0) throw new Error("Anchor not found: box.innerHTML = html;");

const insert = `

  // REPORT_V0_3_RENDER: render user-facing standard + evidence + gap + next actions
  try{
    const rb = document.getElementById("reportBox");
    const ab = document.getElementById("nextActionsBox");

    const esc = (x)=>String(x??"")
      .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
      .replaceAll('"',"&quot;").replaceAll("'","&#39;");

    const std = (jm_eff && typeof jm_eff==="object" && jm_eff.standard && typeof jm_eff.standard==="object")
      ? jm_eff.standard
      : null;

    const title = String((jm_eff && (jm_eff.title_zh||jm_eff.title)) || jobModelKey || "").trim();
    const stdSummary = String(std?.summary || "").trim();

    const reqK = Array.isArray(K?.detail?.required) ? K.detail.required : (Array.isArray(jm_eff?.required_k_tags)?jm_eff.required_k_tags:[]);
    const hitK = Array.isArray(K?.detail?.hit) ? K.detail.hit : [];
    const missK = Array.isArray(K_miss) ? K_miss : (reqK.filter(t=>!hitK.includes(t)));

    const reqS = Array.isArray(S?.detail?.required) ? S.detail.required : (Array.isArray(jm_eff?.required_s_tags)?jm_eff.required_s_tags:[]);
    const hitS = Array.isArray(S?.detail?.hit) ? S.detail.hit : [];
    const missS = Array.isArray(S_miss) ? S_miss : (reqS.filter(t=>!hitS.includes(t)));

    const fmtList = (arr, map)=>{
      const xs = Array.isArray(arr)?arr:[];
      if(!xs.length) return "（空）";
      return xs.map(t=>{
        const k = String(t||"");
        const lab = (map && (k in map)) ? map[k] : k;
        return "· " + esc(lab);
      }).join("<br/>");
    };

    const fmtInline = (arr, map)=>{
      const xs = Array.isArray(arr)?arr:[];
      if(!xs.length) return "（空）";
      return xs.map(t=>{
        const k = String(t||"");
        const lab = (map && (k in map)) ? map[k] : k;
        return esc(lab);
      }).join(" / ");
    };

    // Evidence blocks
    const K_e = (Array.isArray(__rf_K_EVID) ? __rf_K_EVID : []);
    const S_e = (Array.isArray(__rf_S_EVID) ? __rf_S_EVID : []);
    const K_e_html = __rf_evidenceToHtml(K_e, kMap);
    const S_e_html = __rf_evidenceToHtml(S_e, sMap);

    // Build report (user-facing)
    if (rb){
      const lines = [];
      lines.push(\`<div style="font-weight:900;margin-bottom:6px;">岗位胜任度报告（v0.3）</div>\`);
      lines.push(\`<div>本次评估岗位：<b>\${esc(roleLabel||title||"")}</b></div>\`);
      lines.push(\`<div>岗位模型：<b>\${esc(jobModelKey||"")}</b> <span style="color:rgba(14,18,32,.55)">（情境：\${esc((window.__ROLE_FIT_STEP6_CTX__?.key)||"-") }）</span></div>\`);
      lines.push(\`<div style="margin-top:8px;padding-top:8px;border-top:1px dashed rgba(14,18,32,.18);">\` +
        \`<div style="font-weight:900;margin-bottom:6px;">岗位标准是什么</div>\` +
        (stdSummary ? \`<div style="line-height:1.7;">\${stdSummary.replaceAll("\\n","<br/>")}</div>\`
                   : \`<div style="line-height:1.7;">（该岗位模型尚未提供标准说明）</div>\`) +
      \`</div>\`);

      // Standard components (show required)
      lines.push(\`<div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">\` +
        \`<div style="font-weight:900;margin-bottom:6px;">标准构成（模型要求）</div>\` +
        \`<div style="line-height:1.7;">\` +
        \`A（风格/天赋）目标：<b>\${esc(String(jm_eff?.a_target ?? "-"))}</b> · 你的 A：<b>\${pct(A.score)}%</b><br/>\` +
        \`H（习惯）：你的 H：<b>\${pct(H.score)}%</b>（可持续产出稳定性）<br/>\` +
        \`K（知识要求）：<br/>\${fmtList(reqK, kMap)}<br/>\` +
        \`S（技能要求）：<br/>\${fmtList(reqS, sMap)}\` +
        \`</div>\` +
      \`</div>\`);

      // Evidence chain (verifiable)
      lines.push(\`<div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">\` +
        \`<div style="font-weight:900;margin-bottom:6px;">你的证据链（可验证）</div>\` +
        \`<div style="line-height:1.7;">\` +
        \`K 覆盖：<b>\${pct(K.score)}%</b>（\${hitK.length}/\${reqK.length || 0}） · 命中：\${fmtInline(hitK, kMap)}<br/>\` +
        (K_e_html ? \`<div style="margin-top:6px;">\${K_e_html}</div>\` : \`<div style="margin-top:6px;color:rgba(14,18,32,.55);">（K 暂无证据匹配记录：请在知识页补充“证书/培训/领域关键词/方法论”）</div>\`) +
        \`<div style="margin-top:8px;"></div>\` +
        \`S 覆盖：<b>\${pct(S.score)}%</b>（\${hitS.length}/\${reqS.length || 0}） · 命中：\${fmtInline(hitS, sMap)}<br/>\` +
        (S_e_html ? \`<div style="margin-top:6px;">\${S_e_html}</div>\` : \`<div style="margin-top:6px;color:rgba(14,18,32,.55);">（S 暂无证据匹配记录：请在技能页补充“训练/实践/作品集”）</div>\`) +
        \`</div>\` +
      \`</div>\`);

      // Gaps & priority
      lines.push(\`<div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">\` +
        \`<div style="font-weight:900;margin-bottom:6px;">缺口与优先级</div>\` +
        \`<div style="line-height:1.7;">\` +
        \`K 缺口：<br/>\${fmtList(missK, kMap)}<br/>\` +
        \`S 缺口：<br/>\${fmtList(missS, sMap)}\` +
        \`</div>\` +
      \`</div>\`);

      // Transparency
      lines.push(\`<div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">\` +
        \`<div style="font-weight:900;margin-bottom:6px;">评分透明</div>\` +
        \`<div style="line-height:1.7;">\` +
        \`总胜任度：<b>\${pct(O)}%</b>（匹配分：\${pct(O_match)}%）<br/>\` +
        \`公式：Fit = wA·A + wH·H + wCov·Coverage + bonus<br/>\` +
        \`权重：wA=0.45 · wH=0.20 · wCov=0.35（Coverage=K/S 覆盖的加权）\` +
        \`</div>\` +
      \`</div>\`);

      rb.innerHTML = lines.join("<br/>");
    }

    // Next actions (guided)
    if (ab){
      const actions = [];
      const missTopS = (Array.isArray(missS)?missS:[]).slice(0,2);
      const missTopK = (Array.isArray(missK)?missK:[]).slice(0,2);

      if (missTopS.length){
        actions.push(\`1) 优先补齐技能缺口：\${missTopS.map(t=> (sMap && (t in sMap)) ? sMap[t] : t).join(" / ")}。建议：补 1 份可展示材料（PPT/复盘/方案），让技能变成可验证证据。\`);
      }else{
        actions.push(\`1) 你已覆盖该岗位模型的关键技能项。下一步建议：把“命中技能”各补 1 个案例（情境→动作→结果/指标），提升可信度。\`);
      }

      if (missTopK.length){
        actions.push(\`2) 知识补齐：\${missTopK.map(t=> (kMap && (t in kMap)) ? kMap[t] : t).join(" / ")}。建议：补充证书/培训/方法论关键词，并给 1 个应用案例。\`);
      }else{
        actions.push(\`2) 知识面已满足模型要求。下一步建议：补 1 条“领域/行业”关键词（更具体），避免被误判为泛化经验。\`);
      }

      actions.push(\`3) 把你的材料结构化：准备 3 个可复用页面（案例页/方案页/复盘页），面试官能在 3 分钟内判断你的专业度。\`);

      ab.innerHTML = actions.map(x=>\`<div style="margin-top:6px;">\${esc(x)}</div>\`).join("");
    }
  }catch(e){
    console.warn("[STEP6_REPORT] render failed", e);
  }

`;

s = s.slice(0, idx + anchor.length) + insert + s.slice(idx + anchor.length);

const bak = p + `.bak_report_${Date.now()}`;
fs.writeFileSync(bak, s, "utf-8");
fs.writeFileSync(p, s, "utf-8");
console.log("OK patched Step6 report v0.3:", { file:p, backup:bak });
