// Step7 Report v0.1
// - read Step6 explain payload if exists
// - fallback: show Step6 raw localStorage keys
const el = (id)=>document.getElementById(id);

const KEY_STEP1 = "ROLE_FIT_STEP1_ROLE_V3";
const KEY_K     = "ROLE_FIT_STEP2_K_V1";
const KEY_S     = "ROLE_FIT_STEP3_S_V1";
const KEY_A     = "ROLE_FIT_STEP4_A_V1";
const KEY_H     = "ROLE_FIT_STEP5_H_V1";
// Step6 currently does not persist a final report object; we start by reading existing step payloads.
// If you later save a Step6 payload key, add it here:
const KEY_STEP6 = "ROLE_FIT_STEP6_EVAL_V0_1";

function safeParse(s){ try{ return JSON.parse(s); }catch(e){ return null; } }
function loadOne(key){ return safeParse(localStorage.getItem(key) || "null"); }

function esc(x){
  return String(x??"")
    .replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;")
    .replaceAll('"',"&quot;").replaceAll("'","&#39;");
}

function main(){
  const step1 = loadOne(KEY_STEP1);
  const k = loadOne(KEY_K);
  const s = loadOne(KEY_S);
  const a = loadOne(KEY_A);
  const h = loadOne(KEY_H);
  const step6 = loadOne(KEY_STEP6);

  // v0.1: if Step6 stored explain payload, prefer it
  const explain = step6?.explain || step6?.payload?.explain || null;

  // minimal user-facing output
  const roleLabel =
    step1?.job_custom_title ||
    step1?.job_label ||
    step1?.payload?.job_custom_title ||
    step1?.payload?.job_label ||
    "";

  let reportHtml = "";
  let actionsHtml = "";

  if (explain && typeof explain === "object"){
    const title = esc(explain.job_title || roleLabel || "");
    const key   = esc(explain.job_model_key || "");
    const fit   = Number(explain?.fit?.pct ?? 0);

    reportHtml = [
      `<div><b>本次评估岗位：</b>${title || "-"}</div>`,
      `<div><b>岗位模型：</b>${key || "-"}</div>`,
      `<div style="margin-top:8px;"><b>总胜任度：</b>${isFinite(fit)?fit:0}%</div>`,
      `<div style="margin-top:10px;padding-top:10px;border-top:1px dashed rgba(14,18,32,.18);">`,
      `<div style="font-weight:900;margin-bottom:6px;">评分透明</div>`,
      `<div style="color:rgba(14,18,32,.68);line-height:1.7;">`,
      `权重：wA=${esc(explain?.weights?.overall?.wA)} · wH=${esc(explain?.weights?.overall?.wH)} · wCov=${esc(explain?.weights?.overall?.wCov)}`,
      `</div>`,
      `</div>`
    ].join("");

    actionsHtml = [
      `1) 把“命中证据”整理成 1 页可复用材料（案例页/方案页/复盘页）。`,
      `2) 若有缺口，优先补“岗位模型 required”里缺的那一项。`
    ].join("<br/>");

  }else{
    reportHtml = `<div class="mini">未发现 Step6 的 explain 输出（下一步我们会把 Step6 的 explain 写入 localStorage：${esc(KEY_STEP6)}）。当前先展示你已完成的数据。</div>`;
    const has = [
      ["Role", !!step1],
      ["K", !!k],
      ["S", !!s],
      ["A", !!a],
      ["H", !!h],
    ].map(([n,ok])=> `${n}${ok?"✓":"×"}`).join(" / ");
    actionsHtml = `你已完成：${esc(has)}<br/>请先完成 Step6 后再生成完整报告。`;
  }

  el("reportBox").innerHTML = reportHtml || "（无）";
  el("actionsBox").innerHTML = actionsHtml || "（无）";

  el("rawBox").textContent = JSON.stringify({
    step1, k, s, a, h, step6,
    hasExplain: !!explain
  }, null, 2);
}

try{ main(); }catch(e){
  el("reportBox").innerHTML = `<span style="color:#b00020;font-weight:900;">生成失败：</span>${esc(e?.message||String(e))}`;
}
