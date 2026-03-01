#!/usr/bin/env python3
from pathlib import Path
import json, re
import pandas as pd

ROOT = Path(__file__).resolve().parents[1]  # -> apps/role_fit
SRC = ROOT / "standard_src"
OUT = ROOT / "data" / "json"

PACK_FN = "Step6_7_SourceData_Pack_v0.2.1.xlsx"
PACK = SRC / PACK_FN

def die(msg):
    raise SystemExit("[FATAL] " + msg)

def norm_key(x):
    return str(x).strip() if x is not None else ""

def read_sheet(xlsx: Path, name: str):
    try:
        df = pd.read_excel(xlsx, sheet_name=name, engine="openpyxl")
        df = df.where(pd.notnull(df), None)
        return df
    except Exception as e:
        die(f"cannot read sheet={name}: {e}")

def df_records(df):
    recs = []
    for _, row in df.iterrows():
        d = {}
        for k, v in row.to_dict().items():
            kk = norm_key(k)
            if not kk:
                continue
            if isinstance(v, float) and (v != v):
                v = None
            d[kk] = v
        recs.append(d)
    return recs

def parse_json_cell(v):
    if v is None:
        return None
    if isinstance(v, (list, dict)):
        return v
    s = str(v).strip()
    if not s:
        return None
    # tolerate single quotes
    s2 = s.replace("'", '"')
    try:
        return json.loads(s2)
    except Exception:
        # try extract json array/object
        m = re.search(r"(\{[\s\S]*\}|\[[\s\S]*\])", s)
        if m:
            try:
                return json.loads(m.group(1))
            except Exception:
                return None
        return None

def main():
    if not PACK.exists():
        die(f"missing source pack: {PACK.as_posix()} (put it under apps/role_fit/standard_src/)")

    OUT.mkdir(parents=True, exist_ok=True)

    # ---- sheets ----
    # NOTE: if your sheet names differ, change only these 5 names.
    s_tag_item = "SSOT_tag_item_taxonomy"
    s_role_map = "role_to_job_model_key"
    s_rules    = "EvidenceRules_item_id"
    s_req_out  = "required_tags_output"
    s_audit    = "required_items_audit"

    df_tag_item = read_sheet(PACK, s_tag_item)
    df_role_map = read_sheet(PACK, s_role_map)
    df_rules    = read_sheet(PACK, s_rules)
    df_req_out  = read_sheet(PACK, s_req_out)
    df_audit    = read_sheet(PACK, s_audit)

    # ---- outputs ----
    tag_item = df_records(df_tag_item)
    role_map = df_records(df_role_map)
    rules    = df_records(df_rules)
    audit    = df_records(df_audit)

    # required_tags_output: keep both records + a compact index by job_model_key
    req_recs = df_records(df_req_out)
    idx = {}
    for r in req_recs:
        k = norm_key(r.get("job_model_key") or r.get("jobKey") or r.get("key"))
        if not k:
            continue
        idx[k] = {
            "required_k_tags": parse_json_cell(r.get("required_k_json") or r.get("required_k_tags")),
            "required_s_tags": parse_json_cell(r.get("required_s_json") or r.get("required_s_tags")),
            "required_h_dims": parse_json_cell(r.get("required_h_json") or r.get("required_h_dims")),
            "required_a_tags": parse_json_cell(r.get("required_a_json") or r.get("required_a_tags")),
            "required_caps":   parse_json_cell(r.get("required_caps_json") or r.get("required_caps")),
        }

    out_tag_item = OUT / "role_fit_ssot_tag_item_taxonomy_v0_2_1.json"
    out_role_map = OUT / "role_fit_rolecode_to_jobmodelkey_mapping_v0_2_1.json"
    out_rules    = OUT / "role_fit_evidence_rules_itemid_v0_2_1.json"
    out_req_out  = OUT / "role_fit_required_tags_output_v0_2_1.json"
    out_audit    = OUT / "role_fit_required_items_audit_v0_2_1.json"

    out_tag_item.write_text(json.dumps({"meta":{"version":"v0.2.1","source":PACK_FN,"sheet":s_tag_item}, "rows":tag_item}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    out_role_map.write_text(json.dumps({"meta":{"version":"v0.2.1","source":PACK_FN,"sheet":s_role_map}, "rows":role_map}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    out_rules.write_text(json.dumps({"meta":{"version":"v0.2.1","source":PACK_FN,"sheet":s_rules}, "rows":rules}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    out_req_out.write_text(json.dumps({"meta":{"version":"v0.2.1","source":PACK_FN,"sheet":s_req_out}, "rows":req_recs, "index":idx}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    out_audit.write_text(json.dumps({"meta":{"version":"v0.2.1","source":PACK_FN,"sheet":s_audit}, "rows":audit}, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")

    print("[OK] wrote:", out_tag_item.as_posix())
    print("[OK] wrote:", out_role_map.as_posix())
    print("[OK] wrote:", out_rules.as_posix())
    print("[OK] wrote:", out_req_out.as_posix())
    print("[OK] wrote:", out_audit.as_posix())

    print("[OK] counts:", {
        "tag_item_rows": len(tag_item),
        "role_map_rows": len(role_map),
        "rules_rows": len(rules),
        "req_rows": len(req_recs),
        "req_index_n": len(idx),
        "audit_rows": len(audit),
    })

if __name__ == "__main__":
    main()
