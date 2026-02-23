import fs from "node:fs";

const p = "apps/role_fit/pages/step6_eval/step6_eval.js";
let s = fs.readFileSync(p, "utf-8");

if (s.includes("REPORT_V0_4_NARRATIVE")) {
  console.log("SKIP: already has REPORT_V0_4_NARRATIVE");
  process.exit(0);
}

const anchor = "console.warn(\"[STEP6_REPORT] render failed\", e);";
const idx = s.indexOf(anchor);
if (idx < 0) throw new Error("Anchor not found for insertion: STEP6_REPORT render failed");

const insert = `

  // REPORT_V0_4_NARRATIVE: user-facing narrative report (consultant tone)
  try{
    const rb = document.getElementById("reportBox");
    const ab = document.getElementById("nextActionsBox");
    if (!rb && !ab) return;

    const esc = (x)=>String(x??"")
      .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
      .replaceAll('"',"&quot;").replaceAll("'","&#39;");

    const pct2 = (x)=>Math.round(clamp01(Number(x||0))*100);

    const title = String((jm_eff && (jm_eff.title_zh||jm_eff.title)) || jobModelKey || "").trim();
    const roleName = String(roleLabel || title || "目标岗位").trim();
    const ctxKey = String((window.__ROLE_FIT_STEP6_CTX__?.key)||"-");

    const reqK = Array.isArray(K?.detail?.required) ? K.detail.required : (Array.isArray(jm_eff?.required_k_tags)?jm_eff.required_k_tags:[]);
    const hitK = Array.isArray(K?.detail?.hit) ? K.detail.hit : [];
    const missK = Array.isArray(K_miss) ? K_miss : reqK.filter(t=>!hitK.includes(t));

    const reqS = Array.isArray(S?.detail?.required) ? S.detail.required : (Array.isArray(jm_eff?.required_s_tags)?jm_eff.required_s_tags:[]);
    const hitS = Array.isArray(S?.detail?.hit) ? S.detail.hit : [];
    const missS = Array.isArray(S_miss) ? S_miss : reqS.filter(t=>!hitS.includes(t));

    const fmtInline = (arr, map)=>{
      const xs = Array.isArray(arr)?arr:[];
      if(!xs.length) return "（空）";
      return xs.map(t=>{
        const k = String(t||"");
        const lab = (map && (k in map)) ? map[k] : k;
        return esc(lab);
      }).join(" / ");
    };

    const topN = (arr, n)=> (Array.isArray(arr)?arr:[]).slice(0,n);

    const K_e = Array.isArray(__rf_K_EVID) ? __rf_K_EVID : [];
    const S_e = Array.isArray(__rf_S_EVID) ? __rf_S_EVID : [];
    const K_e_html = __rf_evidenceToHtml(K_e, kMap);
    const S_e_html = __rf_evidenceToHtml(S_e, sMap);

    // --- narrative helpers ---
    const fitPct = pct2(O);
    const matchPct = pct2(O_match);
    const A_pct = pct2(A.score);
    const H_pct = pct2(H.score);
    const K_pct = pct2(K.score);
    const S_pct = pct2(S.score);

    const band = (p)=> p>=85 ? "高匹配" : (p>=70 ? "较匹配" : (p>=55 ? "可努力接近" : "偏离较大"));
    const congrats = (p)=>{
      if (p>=85) return `恭喜你，你与 <b>${esc(roleName)}</b> 的匹配度非常高。`;
      if (p>=70) return `你的画像与 <b>${esc(roleName)}</b> 比较接近，属于“做得起来、做得好”的区间。`;
      if (p>=55) return `你与 <b>${esc(roleName)}</b> 有一定基础，但要达到稳定胜任，需要补齐关键要素。`;
      return `当前你与 <b>${esc(roleName)}</b> 的差距偏大，更建议先调整策略：补关键能力或考虑更匹配的赛道。`;
    };

    // role intro: use standard.summary if exists, else jd_text
    const std = (jm_eff && jm_eff.standard && typeof jm_eff.standard==="object") ? jm_eff.standard : null;
    const roleIntro = String(std?.role_intro || std?.summary || jm_eff?.jd_text || "").trim();

    // “难以复制”优先从 A/H 高的地方讲（更像天赋与习惯）
    const hardToCopy = [];
    if (A_pct>=80) hardToCopy.push("决策与推进风格（A）较强：关键时刻能做判断、能推动达成");
    if (H_pct>=80) hardToCopy.push("可持续交付习惯（H）较强：稳定、能闭环、可靠性高");
    if (!hardToCopy.length) hardToCopy.push("可持续优势尚未完全显性化：建议用案例把优势“证据化”");

    // “可后天提升”优先从缺口说（K/S）
    const learnable = [];
    if (missS.length) learnable.push(`技能缺口：${fmtInline(topN(missS,2), sMap)}（可通过训练+案例沉淀补齐）`);
    if (missK.length) learnable.push(`知识缺口：${fmtInline(topN(missK,2), kMap)}（可通过方法论/证书/项目实践补齐）`);
    if (!learnable.length) learnable.push("关键覆盖项已满足：下一步重点是把能力变成可验证证据（作品/案例/指标）");

    // user current status summary
    const status = [
      `A（风格/天赋）：<b>${A_pct}%</b>`,
      `H（习惯）：<b>${H_pct}%</b>`,
      `K（知识覆盖）：<b>${K_pct}%</b>（${hitK.length}/${reqK.length||0}）`,
      `S（技能覆盖）：<b>${S_pct}%</b>（${hitS.length}/${reqS.length||0}）`,
    ].join(" · ");

    // gap judgement -> “扬长避短” or “换赛道”
    const shouldSwitch = (fitPct < 55) || (missS.length >= Math.max(2, Math.ceil((reqS.length||0)*0.5)));
    const strategy = shouldSwitch
      ? `建议：短期不要硬顶在该岗位的主战场。先补齐最关键的 1~2 个“硬门槛”，或选择一个更匹配的相邻赛道（同族岗位/同情境岗位）。`
      : `建议：以你的优势作为主叙事（能解决什么问题、带来什么结果），同时用最小成本补齐缺口，让“看起来能做”变成“已证明能做”。`;

    // build next actions (more specific)
    const actions = [];
    if (missS.length) {
      actions.push(`1) 先补 1 个关键技能缺口：<b>${esc(fmtInline([missS[0]], sMap))}</b>。产出一份可展示材料（PPT/复盘/方案），并写清：情境→动作→结果（最好有指标）。`);
    } else {
      actions.push(`1) 把命中技能各补 1 个案例：用“情境→动作→结果”写成 4 段话，确保面试官 3 分钟内能判断你的专业度。`);
    }
    if (missK.length) {
      actions.push(`2) 补 1 个知识项并“绑定证据”：<b>${esc(fmtInline([missK[0]], kMap))}</b>。可以是方法论关键词、培训、证书或项目实践，并写明你如何用它解决问题。`);
    } else {
      actions.push(`2) 把知识面“具体化”：增加 3 个更细的领域关键词（行业/业务/模型/流程），避免被误判为泛化经验。`);
    }
    actions.push(`3) 强化可信度：准备 3 个可复用页面（案例页/方案页/复盘页），每页只回答一个问题：我解决了什么、怎么做的、结果是什么。`);

    // report html
    if (rb){
      rb.innerHTML = `
        <div style="font-weight:900;margin-bottom:6px;">岗位胜任度报告（v0.4 叙事版）</div>

        <div style="line-height:1.75;">
          <div style="margin-bottom:8px;">${congrats(fitPct)}</div>

          <div style="color:rgba(14,18,32,.85);">
            <b>你的结果：</b>总胜任度 <b>${fitPct}%</b>（匹配分 ${matchPct}% · ${band(fitPct)}）
            <div style="margin-top:4px;">${status}</div>
          </div>

          <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
            <div style="font-weight:900;margin-bottom:6px;">这个岗位是什么样的</div>
            <div>${esc(roleName)}（模型：<code>${esc(jobModelKey||"-")}</code> · 情境：<code>${esc(ctxKey)}</code>）</div>
            <div style="margin-top:6px;color:rgba(14,18,32,.75);">
              ${roleIntro ? roleIntro.replaceAll("\\n","<br/>") : "（岗位画像说明待补全）"}
            </div>
          </div>

          <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
            <div style="font-weight:900;margin-bottom:6px;">难以复制的关键能力（更像天赋/习惯）</div>
            <div style="color:rgba(14,18,32,.75);">
              ${hardToCopy.map(x=>`· ${esc(x)}`).join("<br/>")}
            </div>
          </div>

          <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
            <div style="font-weight:900;margin-bottom:6px;">可后天提升的能力（花时间能补）</div>
            <div style="color:rgba(14,18,32,.75);">
              ${learnable.map(x=>`· ${esc(x)}`).join("<br/>")}
            </div>
          </div>

          <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
            <div style="font-weight:900;margin-bottom:6px;">你的证据链（可验证）</div>
            <div style="color:rgba(14,18,32,.75);">
              <div>K：命中 ${hitK.length}/${reqK.length||0} · ${esc(fmtInline(hitK, kMap))}</div>
              ${K_e_html ? `<div style="margin-top:6px;">${K_e_html}</div>` : `<div style="margin-top:6px;color:rgba(14,18,32,.55);">（K 暂无证据：建议在知识页补“证书/培训/方法论关键词/行业领域词”）</div>`}
              <div style="margin-top:8px;">S：命中 ${hitS.length}/${reqS.length||0} · ${esc(fmtInline(hitS, sMap))}</div>
              ${S_e_html ? `<div style="margin-top:6px;">${S_e_html}</div>` : `<div style="margin-top:6px;color:rgba(14,18,32,.55);">（S 暂无证据：建议在技能页补“训练/实践/作品集”）</div>`}
            </div>
          </div>

          <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
            <div style="font-weight:900;margin-bottom:6px;">差距与策略（扬长避短 / 是否换赛道）</div>
            <div style="color:rgba(14,18,32,.75);">
              <div><b>差距：</b>S 缺口：${esc(fmtInline(missS, sMap))}；K 缺口：${esc(fmtInline(missK, kMap))}</div>
              <div style="margin-top:6px;"><b>策略：</b>${esc(strategy)}</div>
            </div>
          </div>

          <div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">
            <div style="font-weight:900;margin-bottom:6px;">评分透明（标准是什么）</div>
            <div style="color:rgba(14,18,32,.75);">
              这个岗位模型的“标准”由 4 部分构成：<b>A（风格/天赋）</b>、<b>H（习惯）</b>、<b>K/S 覆盖（是否具备岗位要求）</b>、<b>bonus（可选加成）</b>。<br/>
              公式：Fit = wA·A + wH·H + wCov·Coverage + bonus（权重来自 policy_v0_1）。
            </div>
          </div>
        </div>
      `;
    }

    if (ab){
      ab.innerHTML = `
        <div style="font-weight:900;margin-bottom:6px;">下一步行动（v0.4）</div>
        <div style="color:rgba(14,18,32,.75);line-height:1.75;">
          ${actions.map(x=>`<div style="margin-top:6px;">${x}</div>`).join("")}
        </div>
      `;
    }

  }catch(e){
    console.warn("[STEP6_REPORT_V0_4] failed", e);
  }

`;
s = s.slice(0, idx + anchor.length) + insert + s.slice(idx + anchor.length);

const bak = p + `.bak_narr_${Date.now()}`;
fs.writeFileSync(bak, s, "utf-8");
fs.writeFileSync(p, s, "utf-8");
console.log("OK patched Step6 narrative v0.4:", { file:p, backup:bak });
