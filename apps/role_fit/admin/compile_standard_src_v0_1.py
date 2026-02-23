import json, math, re
import unicodedata
from pathlib import Path

import pandas as pd

ROOT = Path(__file__).resolve().parents[1]  # -> apps/role_fit
SRC = ROOT / "standard_src"
OUT = ROOT / "data" / "json"

FILES = {
  "docx": "岗位模型标准知识库.docx",
  "calc": "岗位模型标准知识库计算.xlsx",
  "weights": "权重明细表.xlsx",
  "mult": "乘数明细表.xlsx",
  "view": "最终算分视图表.xlsx",
}


def _norms(name: str):
  # mac 文件名可能是 NFD，源码多是 NFC：两种都试
  return [
    name,
    unicodedata.normalize("NFC", name),
    unicodedata.normalize("NFD", name),
  ]

def resolve_src_file(SRC: Path, fn: str) -> Path:
  # 先按原名/NFC/NFD 直接 exists
  for cand in _norms(fn):
    p = SRC / cand
    if p.exists():
      return p
  # 再在目录里遍历比对（防止奇怪的组合形态）
  target_nfc = unicodedata.normalize("NFC", fn)
  target_nfd = unicodedata.normalize("NFD", fn)
  for it in SRC.iterdir():
    if not it.is_file():
      continue
    name_nfc = unicodedata.normalize("NFC", it.name)
    name_nfd = unicodedata.normalize("NFD", it.name)
    if name_nfc == target_nfc or name_nfd == target_nfd:
      return it
  return SRC / fn
def die(msg):
  raise SystemExit(f"[FATAL] {msg}")

def read_xlsx(path: Path):
  xls = pd.ExcelFile(path, engine="openpyxl")
  sheets = {}
  for name in xls.sheet_names:
    df = pd.read_excel(path, sheet_name=name, engine="openpyxl")
    # normalize NaN -> None, keep numbers
    df = df.where(pd.notnull(df), None)
    sheets[name] = df
  return sheets

def parse_w_role(s):
  # "K:0.30|A:0.20|S:0.35|H:0.10|CAPS:0.05"
  if s is None: return {}
  txt = str(s).strip()
  if not txt: return {}
  out = {}
  for part in txt.split("|"):
    part = part.strip()
    if not part or ":" not in part: continue
    k, v = part.split(":", 1)
    k = k.strip()
    try:
      out[k] = float(v)
    except:
      pass
  return out

def parse_csv_list(s):
  if s is None: return []
  txt = str(s).strip()
  if not txt: return []
  return [x.strip() for x in txt.split(",") if x.strip()]

def df_to_records(df: pd.DataFrame):
  recs = df.to_dict(orient="records")
  # ensure plain python types
  def norm(x):
    if isinstance(x, float) and (math.isnan(x) or x is None): return None
    return x
  out = []
  for r in recs:
    out.append({k: norm(v) for k, v in r.items()})
  return out

def main():
  missing = [k for k, fn in FILES.items() if not resolve_src_file(SRC, fn).exists()]
  if missing:
    die(f"MISSING in apps/role_fit/standard_src/: {missing} -> {[FILES[k] for k in missing]}")

  OUT.mkdir(parents=True, exist_ok=True)

  # --- read xlsx ---
  weights_sheets = read_xlsx(resolve_src_file(SRC, FILES["weights"]))
  mult_sheets    = read_xlsx(resolve_src_file(SRC, FILES["mult"]))
  calc_sheets    = read_xlsx(resolve_src_file(SRC, FILES["calc"]))
  view_sheets    = read_xlsx(resolve_src_file(SRC, FILES["view"]))

  # assume first sheet is the main sheet for each (still keep all sheets)
  weights_main = df_to_records(list(weights_sheets.values())[0])
  mult_main    = df_to_records(list(mult_sheets.values())[0])
  calc_main_df = list(calc_sheets.values())[0]
  view_main    = df_to_records(list(view_sheets.values())[0])

  # --- build role_index from calc sheet ---
  calc_main_df = calc_main_df.where(pd.notnull(calc_main_df), None)
  role_index = {}
  for _, row in calc_main_df.iterrows():
    role_code = str(row.get("role_code") or "").strip()
    if not role_code:
      continue
    role_index[role_code] = {
      "role_code": role_code,
      "role_title_jp": row.get("role_title_jp"),
      "industry_l1_code": row.get("industry_l1_code"),
      "industry_l1_jp": row.get("industry_l1_jp"),
      "function_l3_code": row.get("function_l3_code"),
      "function_l3_jp": row.get("function_l3_jp"),
      "level_l5": row.get("level_l5"),
      "bias_theme": row.get("bias_theme"),
      "w_role": parse_w_role(row.get("w_role")),
      "target_default": row.get("target_default"),
      "enabled_item_ids": parse_csv_list(row.get("enabled_item_ids")),
      "item_weight_rule": row.get("item_weight_rule"),
      "target_rule": row.get("target_rule"),
      "standard_version": row.get("standard_version"),
      "frozen_asof": row.get("frozen_asof"),
    }

  # --- build compiled lib ---
  lib = {
    "meta": {
      "schema": "ROLE_FIT_STANDARD_LIB_V0_1",
      "version": "v0.1",
      "source_dir": str(SRC.as_posix()),
      "files": FILES,
    },
    "tables": {
      "weights": {
        "sheets": list(weights_sheets.keys()),
        "rows": len(weights_main),
        "data": weights_main,
      },
      "multipliers": {
        "sheets": list(mult_sheets.keys()),
        "rows": len(mult_main),
        "data": mult_main,
      },
      "roles_calc": {
        "sheets": list(calc_sheets.keys()),
        "rows": int(calc_main_df.shape[0]),
        "role_index_n": len(role_index),
        "role_index": role_index,
      },
      "final_view": {
        "sheets": list(view_sheets.keys()),
        "rows": len(view_main),
        "data": view_main,
      }
    }
  }

  out_lib = OUT / "role_fit_standard_lib_v0_1.json"
  out_idx = OUT / "role_fit_standard_role_index_v0_1.json"

  out_lib.write_text(json.dumps(lib, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
  out_idx.write_text(json.dumps({"meta": lib["meta"], "role_index": role_index}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

  print("[OK] wrote:", out_lib.as_posix())
  print("[OK] wrote:", out_idx.as_posix())
  print("[OK] counts:", {
    "weights_rows": len(weights_main),
    "mult_rows": len(mult_main),
    "roles_rows": int(calc_main_df.shape[0]),
    "role_index_n": len(role_index),
    "view_rows": len(view_main),
  })

if __name__ == "__main__":
  main()
