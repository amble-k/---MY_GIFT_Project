#!/usr/bin/env python3
# ROLE_FIT explainability pack compiler v0.1 (stable)
# - reads Step6_7_Explainability_Library_Pack_v0.1.xlsx from apps/role_fit/standard_src/
# - outputs apps/role_fit/data/json/role_fit_explainability_lib_v0_1.json
from pathlib import Path
import json
import time

import pandas as pd

SCRIPT = Path(__file__).resolve()
ROOT = SCRIPT.parents[1]          # .../apps/role_fit
SRC  = ROOT / "standard_src"
OUTD = ROOT / "data" / "json"
XLSX = SRC / "Step6_7_Explainability_Library_Pack_v0.1.xlsx"
OUT  = OUTD / "role_fit_explainability_lib_v0_1.json"

SHEET_ACTION = "Item_Action_Templates"
SHEET_CAPS   = "CAPS_Definitions"
SHEET_A_MAP  = "A_Tag_Scoring_Map"
SHEET_H_REF  = "H_Dim_Key_Reference"
SHEET_H_RULE = "H_Scoring_Rules"

def die(msg: str):
  raise SystemExit("[FATAL] " + msg)

def norm(v):
  # pandas NaN -> None; keep numbers/bools/strings
  try:
    if v is None:
      return None
    # pandas uses float('nan')
    if isinstance(v, float) and (v != v):
      return None
    return v
  except Exception:
    return v

def df_rows(df):
  if df is None:
    return []
  df = df.where(pd.notnull(df), None)
  rows = []
  for _, r in df.iterrows():
    d = {}
    for k in df.columns:
      d[str(k)] = norm(r.get(k))
    rows.append(d)
  return rows

def df_cols(df):
  return [str(c) for c in list(df.columns)] if df is not None else []

def read_xlsx_all(path: Path):
  # returns dict[sheet] = df
  return pd.read_excel(path.as_posix(), sheet_name=None, engine="openpyxl")

def pick_rows(sheets, name):
  df = sheets.get(name)
  if df is None:
    return []
  return df_rows(df)

def pick_cols(sheets, name):
  df = sheets.get(name)
  if df is None:
    return []
  return df_cols(df)

def main():
  if not SRC.exists():
    die(f"missing dir: {SRC.as_posix()} (put xlsx under apps/role_fit/standard_src/)")
  if not XLSX.exists():
    die(f"missing: {XLSX.as_posix()} (put it under apps/role_fit/standard_src/)")

  OUTD.mkdir(parents=True, exist_ok=True)

  sheets = read_xlsx_all(XLSX)

  # raw_sheets (for audit) — keep cols + rows (dict list)
  raw_sheets = {}
  for sh, df in sheets.items():
    raw_sheets[sh] = {
      "cols": df_cols(df),
      "rows": df_rows(df),
      "rows_n": int(df.shape[0]),
      "cols_n": int(df.shape[1]),
    }

  # compile: action_templates
  action_rows = pick_rows(sheets, SHEET_ACTION)
  action_templates = []
  for r in action_rows:
    item_id = str((r.get("item_id") or "")).strip()
    if not item_id:
      continue
    action_templates.append({
      "item_id": item_id,
      "dimension": (r.get("dimension") or None),
      "item_name_zh": r.get("item_name_zh"),
      "item_name_jp": r.get("item_name_jp"),
      "action_template_zh": r.get("action_template_zh"),
      "action_template_jp": r.get("action_template_jp"),
      "suggested_evidence_forms": r.get("suggested_evidence_forms"),
      "timeframe_suggested": r.get("timeframe_suggested"),
      "success_metric_hint": r.get("success_metric_hint"),
      "version": r.get("version"),
      "frozen_asof": r.get("frozen_asof"),
    })

  # compile: evidence_templates (CAPS definitions)
  caps_rows = pick_rows(sheets, SHEET_CAPS)
  evidence_templates = []
  for r in caps_rows:
    cid = str((r.get("caps_item_id") or "")).strip()
    if not cid:
      continue
    evidence_templates.append({
      "caps_item_id": cid,
      "caps_category": r.get("caps_category"),
      "meaning_zh": r.get("meaning_zh"),
      "meaning_jp": r.get("meaning_jp"),
      "score_range": r.get("score_range"),
      "interpret_high": r.get("interpret_high"),
      "interpret_low": r.get("interpret_low"),
      "explain_rule": r.get("explain_rule"),
      "report_sentence_template_zh": r.get("report_sentence_template_zh"),
      "report_sentence_template_jp": r.get("report_sentence_template_jp"),
      "version": r.get("version"),
      "frozen_asof": r.get("frozen_asof"),
    })

  # compile: trait_mappings (keep raw rows; Step7 will consume)
  a_map_rows = pick_rows(sheets, SHEET_A_MAP)
  h_ref_rows = pick_rows(sheets, SHEET_H_REF)
  trait_mappings = {
    "A_Tag_Scoring_Map": a_map_rows,
    "H_Dim_Key_Reference": h_ref_rows,
  }

  # compile: domain_weights (H_Scoring_Rules is field/value list)
  h_rule_rows = pick_rows(sheets, SHEET_H_RULE)
  domain_weights = []
  for r in h_rule_rows:
    field = str((r.get("field") or "")).strip()
    if not field:
      continue
    domain_weights.append({"field": field, "value": r.get("value")})

  lib = {
    "meta": {
      "schema": "ROLE_FIT_EXPLAINABILITY_LIB_V0_1",
      "version": "v0.1",
      "source": XLSX.name,
      "source_dir": SRC.as_posix(),
      "ts": int(time.time() * 1000),
      "sheets": list(sheets.keys()),
    },
    "counts": {
      "action_templates": len(action_templates),
      "evidence_templates": len(evidence_templates),
      "trait_map_a_rows": len(a_map_rows),
      "trait_map_h_rows": len(h_ref_rows),
      "domain_weights_rows": len(domain_weights),
      "raw_sheets": len(raw_sheets),
    },
    "action_templates": action_templates,
    "evidence_templates": evidence_templates,
    "trait_mappings": trait_mappings,
    "domain_weights": domain_weights,
    "raw_sheets": raw_sheets,
  }

  OUT.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
  print("[OK] wrote:", OUT.as_posix())
  print("[OK] counts:", lib["counts"])

if __name__ == "__main__":
  main()
