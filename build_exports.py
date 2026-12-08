"""Merge raw NESFIC 2026 winners (Stream 1, Stream 2, Patent), problem statements, and enriched profiles into final deliverables."""

from collections import Counter
import csv
import json
from pathlib import Path
import shutil
import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter


def load_data():
    with open("nesfic26_winners_raw.json", "r", encoding="utf-8") as f:
        raw_winners = json.load(f)["winners"]
    with open("nesfic26_problem_statements.json", "r", encoding="utf-8") as f:
        problem_statements = json.load(f)["problem_statements"]
    with open("nesfic26_enriched_profiles.json", "r", encoding="utf-8") as f:
        enriched_list = json.load(f)

    comp_map = {}
    if Path("nesfic26_company_details.json").exists():
        with open("nesfic26_company_details.json", "r", encoding="utf-8") as f:
            for c in json.load(f):
                comp_map[c["company_name"].strip()] = c

    stream2_list = []
    if Path("nesfic26_stream2_enriched.json").exists():
        with open("nesfic26_stream2_enriched.json", "r", encoding="utf-8") as f:
            stream2_list = json.load(f)

    patent_list = []
    if Path("nesfic26_patent_enriched.json").exists():
        with open("nesfic26_patent_enriched.json", "r", encoding="utf-8") as f:
            patent_list = json.load(f)

    ps_map = {p["problem_id"]: p for p in problem_statements}
    enr_map = {e["application_id"]: e for e in enriched_list}
    return raw_winners, problem_statements, ps_map, enr_map, comp_map, stream2_list, patent_list


def merge_records(raw_winners, ps_map, enr_map, comp_map):
    merged = []
    for w in raw_winners:
        app_id = w["application_id"]
        ps = ps_map.get(w["problem_id"], {})
        enr = enr_map[app_id]
        org_key = w["organisation"].strip()
        comp = comp_map.get(org_key)
        merged.append(
            {
                "challenge_type": w["challenge_type"],
                "problem_id": w["problem_id"],
                "problem_title": w["problem_title"],
                "department_or_partner": ps.get("department_or_partner", ""),
                "problem_tags": "; ".join(ps.get("tags", [])),
                "application_id": app_id,
                "winner_name": w["winner_name"],
                "organisation": w["organisation"],
                "education": enr["education"],
                "current_role_and_affiliation": enr["current_role_and_affiliation"],
                "expertise_and_domain": enr["expertise_and_domain"],
                "skills": enr["skills"],
                "relevant_background": enr["relevant_background"],
                "profile_links": enr.get("profile_links", []),
                "match_confidence": enr["match_confidence"],
                "notes": enr["notes"],
                "company_details": comp,
            }
        )
    return merged


def write_json(merged, stream2_list, patent_list):
    with open("nesfic26_winners_enriched.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "total_winners": len(merged),
                "total_problem_statements": len({r["problem_id"] for r in merged}),
                "total_stream2": len(stream2_list),
                "total_patent": len(patent_list),
                "winners": merged,
            },
            f,
            ensure_ascii=False,
            indent=2,
        )


def write_csv(merged):
    fieldnames = [
        "challenge_type",
        "problem_id",
        "problem_title",
        "department_or_partner",
        "problem_tags",
        "application_id",
        "winner_name",
        "organisation",
        "education",
        "current_role_and_affiliation",
        "expertise_and_domain",
        "skills",
        "relevant_background",
        "profile_links",
        "match_confidence",
        "notes",
        "company_cin",
        "company_hq",
        "company_website",
        "company_turnover",
        "company_paid_up_capital",
        "company_funding",
    ]
    with open("nesfic26_winners_enriched.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in merged:
            comp = row.get("company_details") or {}
            out = {k: row.get(k, "") for k in fieldnames if not k.startswith("company_")}
            out["profile_links"] = " | ".join(row["profile_links"])
            out["company_cin"] = comp.get("cin_or_llpin", "")
            out["company_hq"] = comp.get("headquarters", "")
            out["company_website"] = comp.get("company_website", "")
            out["company_turnover"] = comp.get("turnover_or_revenue", "")
            out["company_paid_up_capital"] = comp.get("paid_up_capital", "")
            out["company_funding"] = comp.get("funding_or_grants", "")
            writer.writerow(out)


def style_header(ws, headers):
    header_fill = PatternFill(start_color="1F4E78", end_color="1F4E78", fill_type="solid")
    header_font = Font(bold=True, color="FFFFFF", size=11)
    for col_idx, title in enumerate(headers, start=1):
        cell = ws.cell(row=1, column=col_idx, value=title)
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="left", vertical="center", wrap_text=True)
    ws.freeze_panes = "A2"
    ws.row_dimensions[1].height = 28


def format_founders_text(founders):
    parts = []
    for fd in founders or []:
        parts.append(
            f"{fd.get('founder_name', '')} ({fd.get('role', 'Founder')}) — "
            f"Edu: {fd.get('education', 'Not found')} | "
            f"Expertise: {fd.get('expertise_and_domain', 'Not found')} | "
            f"Skills: {fd.get('skills', 'Not found')}"
        )
    return "\n".join(parts)


def write_xlsx(merged, problem_statements, comp_map, stream2_list, patent_list):
    wb = openpyxl.Workbook()

    conf_fills = {
        "High": PatternFill(start_color="E2EFDA", end_color="E2EFDA", fill_type="solid"),
        "Medium": PatternFill(start_color="FFF2CC", end_color="FFF2CC", fill_type="solid"),
        "Low": PatternFill(start_color="FCE4D6", end_color="FCE4D6", fill_type="solid"),
        "Not Found": PatternFill(start_color="F2F2F2", end_color="F2F2F2", fill_type="solid"),
    }

    # Sheet 1: Stream 1 Winners
    ws = wb.active
    ws.title = "Stream 1 Winners"
    headers = [
        "Challenge Type",
        "Problem ID",
        "Problem Title",
        "Department / Partner",
        "Application ID",
        "Winner Name",
        "Organisation (Official)",
        "Education",
        "Current Role & Affiliation",
        "Expertise & Domain",
        "Skills",
        "Relevant Background",
        "Company Turnover / Revenue",
        "Company CIN / HQ",
        "Profile Links",
        "Match Confidence",
        "Notes",
    ]
    style_header(ws, headers)

    for row_idx, r in enumerate(merged, start=2):
        comp = r.get("company_details") or {}
        cin_hq = " | ".join(x for x in [comp.get("cin_or_llpin", ""), comp.get("headquarters", "")] if x and x != "Not found")
        vals = [
            r["challenge_type"],
            r["problem_id"],
            r["problem_title"],
            r["department_or_partner"],
            r["application_id"],
            r["winner_name"],
            r["organisation"],
            r["education"],
            r["current_role_and_affiliation"],
            r["expertise_and_domain"],
            r["skills"],
            r["relevant_background"],
            comp.get("turnover_or_revenue", ""),
            cin_hq,
            "\n".join(r["profile_links"]),
            r["match_confidence"],
            r["notes"],
        ]
        for col_idx, val in enumerate(vals, start=1):
            cell = ws.cell(row=row_idx, column=col_idx, value=val)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            if col_idx == 16 and val in conf_fills:
                cell.fill = conf_fills[val]

    col_widths = [16, 14, 36, 30, 20, 24, 28, 32, 32, 32, 34, 38, 28, 28, 38, 16, 30]
    for i, w in enumerate(col_widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(merged) + 1}"

    # Sheet 2: Stream 2 Winners
    ws_s2 = wb.create_sheet("Stream 2 Winners")
    s2_headers = [
        "Entity Name", "CIN / LLPIN", "Inc. Year", "Headquarters",
        "Sector & Products", "Website", "Turnover / Revenue", "Paid-up Capital",
        "Funding / Grants", "Founders (Comprehensive)", "Company Links", "Confidence", "Notes"
    ]
    style_header(ws_s2, s2_headers)
    for row_idx, s in enumerate(stream2_list, start=2):
        vals = [
            s["entity_name"], s["cin_or_llpin"], s["incorporation_year"], s["headquarters"],
            s["sector_and_products"], s["company_website"], s["turnover_or_revenue"], s["paid_up_capital"],
            s["funding_or_grants"], format_founders_text(s["founders"]),
            "\n".join(s.get("company_links", [])), s["company_confidence"], s["notes"]
        ]
        for col_idx, val in enumerate(vals, start=1):
            cell = ws_s2.cell(row=row_idx, column=col_idx, value=val)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
    for i, w in enumerate([30, 22, 12, 24, 36, 26, 28, 20, 28, 50, 34, 14, 30], start=1):
        ws_s2.column_dimensions[get_column_letter(i)].width = w

    # Sheet 3: Patent Winners
    ws_pat = wb.create_sheet("Patent Winners")
    pat_headers = [
        "Entity Name", "Patent Details", "CIN / LLPIN", "Inc. Year", "Headquarters",
        "Sector & Products", "Website", "Turnover / Revenue", "Paid-up Capital",
        "Funding / Grants", "Founders (Comprehensive)", "Company Links", "Confidence", "Notes"
    ]
    style_header(ws_pat, pat_headers)
    for row_idx, p in enumerate(patent_list, start=2):
        vals = [
            p["entity_name"], p["patent_details"], p["cin_or_llpin"], p["incorporation_year"],
            p["headquarters"], p["sector_and_products"], p["company_website"],
            p["turnover_or_revenue"], p["paid_up_capital"], p["funding_or_grants"],
            format_founders_text(p["founders"]), "\n".join(p.get("company_links", [])),
            p["company_confidence"], p["notes"]
        ]
        for col_idx, val in enumerate(vals, start=1):
            cell = ws_pat.cell(row=row_idx, column=col_idx, value=val)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
    for i, w in enumerate([32, 42, 22, 12, 24, 36, 26, 28, 20, 28, 50, 34, 14, 30], start=1):
        ws_pat.column_dimensions[get_column_letter(i)].width = w

    # Sheet 4: Stream 1 Company Details
    ws_comp = wb.create_sheet("Company Details (Stream 1)")
    comp_headers = [
        "Company Name", "CIN / LLPIN", "Inc. Year", "Headquarters",
        "Sector & Products", "Website", "Turnover / Revenue", "Paid-up Capital",
        "Funding / Grants", "Key Founders / Directors", "Company Links", "Confidence", "Notes"
    ]
    style_header(ws_comp, comp_headers)
    for row_idx, c in enumerate(sorted(comp_map.values(), key=lambda x: x["company_name"]), start=2):
        vals = [
            c["company_name"], c["cin_or_llpin"], c["incorporation_year"], c["headquarters"],
            c["sector_and_products"], c["company_website"], c["turnover_or_revenue"],
            c["paid_up_capital"], c["funding_or_grants"], c["key_founders_or_directors"],
            "\n".join(c.get("company_links", [])), c["company_confidence"], c["notes"]
        ]
        for col_idx, val in enumerate(vals, start=1):
            cell = ws_comp.cell(row=row_idx, column=col_idx, value=val)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
    for i, w in enumerate([32, 22, 12, 24, 36, 26, 28, 20, 28, 36, 34, 14, 30], start=1):
        ws_comp.column_dimensions[get_column_letter(i)].width = w

    # Sheet 5: Problem Statements
    ws_ps = wb.create_sheet("Problem Statements")
    ps_headers = [
        "Problem ID",
        "Category",
        "Problem Title",
        "Department / Partner",
        "Description",
        "Tags",
        "Winner Count",
    ]
    style_header(ws_ps, ps_headers)
    winner_counts = Counter(r["problem_id"] for r in merged)
    for row_idx, ps in enumerate(problem_statements, start=2):
        vals = [
            ps["problem_id"],
            ps["category"],
            ps["problem_title"],
            ps["department_or_partner"],
            ps["description"],
            "; ".join(ps.get("tags", [])),
            winner_counts.get(ps["problem_id"], 0),
        ]
        for col_idx, val in enumerate(vals, start=1):
            cell = ws_ps.cell(row=row_idx, column=col_idx, value=val)
            cell.alignment = Alignment(vertical="top", wrap_text=True)

    ps_widths = [14, 16, 42, 36, 52, 34, 14]
    for i, w in enumerate(ps_widths, start=1):
        ws_ps.column_dimensions[get_column_letter(i)].width = w
    ws_ps.auto_filter.ref = f"A1:{get_column_letter(len(ps_headers))}{len(problem_statements) + 1}"

    # Sheet 6: Summary Stats
    ws_sum = wb.create_sheet("Summary Stats")
    style_header(ws_sum, ["Metric", "Value"])
    conf_counts = Counter(r["match_confidence"] for r in merged)
    type_counts = Counter(r["challenge_type"] for r in merged)
    stats_rows = [
        ("Stream 1 Total Winners", len(merged)),
        ("Stream 1 Problem Statements", len(problem_statements)),
        ("Stream 1 Departmental Winners", type_counts.get("Departmental", 0)),
        ("Stream 1 Industry Winners", type_counts.get("Industry", 0)),
        ("Stream 2 Open Challenge Winners", len(stream2_list)),
        ("Patent Category Winners", len(patent_list)),
        ("Stream 1 Companies Enriched", len(comp_map)),
        ("Stream 1 Confidence: High", conf_counts.get("High", 0)),
        ("Stream 1 Confidence: Medium", conf_counts.get("Medium", 0)),
        ("Stream 1 Confidence: Low", conf_counts.get("Low", 0)),
        ("Stream 1 Confidence: Not Found", conf_counts.get("Not Found", 0)),
    ]
    for row_idx, (k, v) in enumerate(stats_rows, start=2):
        ws_sum.cell(row=row_idx, column=1, value=k)
        ws_sum.cell(row=row_idx, column=2, value=v)
    ws_sum.column_dimensions["A"].width = 38
    ws_sum.column_dimensions["B"].width = 16

    wb.save("nesfic26_winners_enriched.xlsx")


def write_markdown_report(merged, problem_statements, stream2_list, patent_list):
    by_ps = {}
    for r in merged:
        by_ps.setdefault(r["problem_id"], []).append(r)

    conf_counts = Counter(r["match_confidence"] for r in merged)
    lines = [
        "# NESFIC 2026 Winners — Comprehensive Directory (Stream 1, Stream 2 & Patent)",
        "",
        "Source: [startup.assam.gov.in/nesfic26/result](https://startup.assam.gov.in/nesfic26/result) & [startup.assam.gov.in/nesfic26/problem-statements](https://startup.assam.gov.in/nesfic26/problem-statements)",
        "",
        f"- **Stream 1 Winners:** {len(merged)} (152 Departmental, 30 Industry) across {len(problem_statements)} problem statements",
        f"- **Stream 2 Open Challenge Winners:** {len(stream2_list)}",
        f"- **Patent Category Winners:** {len(patent_list)}",
        f"- **Stream 1 Profile Confidence:** High: {conf_counts.get('High', 0)} | Medium: {conf_counts.get('Medium', 0)} | Low: {conf_counts.get('Low', 0)} | Not Found: {conf_counts.get('Not Found', 0)}",
        "",
        "---",
        "",
        "# Part 1: Stream 1 Winners by Problem Statement",
        "",
    ]

    for ps in problem_statements:
        pid = ps["problem_id"]
        winners = by_ps.get(pid, [])
        lines.append(f"## {pid} — {ps['problem_title']}")
        lines.append(f"**Category:** {ps['category']} | **Department / Partner:** {ps['department_or_partner']}")
        lines.append("")
        lines.append(f"> {ps['description']}")
        lines.append("")
        for idx, w in enumerate(winners, start=1):
            org = w["organisation"] if w["organisation"] else "_Not listed_"
            links = ", ".join(f"[Link {i+1}]({u})" for i, u in enumerate(w["profile_links"])) if w["profile_links"] else "_None_"
            lines.append(f"### {idx}. {w['winner_name']} (`{w['application_id']}`)")
            lines.append(f"- **Official Organisation:** {org} | **Confidence:** `{w['match_confidence']}`")
            lines.append(f"- **Education:** {w['education']}")
            lines.append(f"- **Role & Affiliation:** {w['current_role_and_affiliation']}")
            lines.append(f"- **Expertise & Domain:** {w['expertise_and_domain']}")
            lines.append(f"- **Skills:** {w['skills']}")
            lines.append(f"- **Relevant Background:** {w['relevant_background']}")
            comp = w.get("company_details")
            if comp:
                lines.append(f"- **Company CIN / HQ / Website:** {comp.get('cin_or_llpin', 'Not found')} | {comp.get('headquarters', 'Not found')} | {comp.get('company_website', 'Not found')}")
                lines.append(f"- **Company Turnover / Capital:** {comp.get('turnover_or_revenue', 'Not publicly disclosed')} | Paid-up: {comp.get('paid_up_capital', 'Not found')}")
            lines.append(f"- **Sources:** {links}")
            if w["notes"]:
                lines.append(f"- **Notes:** {w['notes']}")
            lines.append("")
        lines.append("---")
        lines.append("")

    lines.append("# Part 2: Stream 2 — Open Challenge Winners (31)")
    lines.append("")
    for idx, s in enumerate(stream2_list, start=1):
        lines.append(f"## {idx}. {s['entity_name']}")
        lines.append(f"- **CIN / LLPIN:** {s['cin_or_llpin']} | **Inc. Year:** {s['incorporation_year']} | **HQ:** {s['headquarters']}")
        lines.append(f"- **Sector & Products:** {s['sector_and_products']}")
        lines.append(f"- **Turnover / Revenue:** {s['turnover_or_revenue']} | **Paid-up Capital:** {s['paid_up_capital']}")
        lines.append(f"- **Funding / Grants:** {s['funding_or_grants']}")
        lines.append(f"- **Website:** {s['company_website']}")
        for fd in s.get("founders", []):
            lines.append(f"  - **Founder — {fd['founder_name']}** ({fd['role']}): Edu: {fd['education']} | Expertise: {fd['expertise_and_domain']} | Skills: {fd['skills']}")
        lines.append("")

    lines.append("---")
    lines.append("")
    lines.append("# Part 3: Patent Category Winners (4)")
    lines.append("")
    for idx, p in enumerate(patent_list, start=1):
        lines.append(f"## {idx}. {p['entity_name']}")
        lines.append(f"- **Patent Details:** {p['patent_details']}")
        lines.append(f"- **CIN / LLPIN:** {p['cin_or_llpin']} | **Inc. Year:** {p['incorporation_year']} | **HQ:** {p['headquarters']}")
        lines.append(f"- **Sector & Products:** {p['sector_and_products']}")
        lines.append(f"- **Turnover / Revenue:** {p['turnover_or_revenue']} | **Paid-up Capital:** {p['paid_up_capital']}")
        for fd in p.get("founders", []):
            lines.append(f"  - **Founder — {fd['founder_name']}** ({fd['role']}): Edu: {fd['education']} | Expertise: {fd['expertise_and_domain']} | Skills: {fd['skills']}")
        lines.append("")

    with open("nesfic26_winners_report.md", "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    raw_winners, problem_statements, ps_map, enr_map, comp_map, stream2_list, patent_list = load_data()
    merged = merge_records(raw_winners, ps_map, enr_map, comp_map)
    assert len(merged) == 182, f"Expected 182 merged records, got {len(merged)}"
    assert len({r["problem_id"] for r in merged}) == 63

    write_json(merged, stream2_list, patent_list)
    write_csv(merged)
    write_xlsx(merged, problem_statements, comp_map, stream2_list, patent_list)
    write_markdown_report(merged, problem_statements, stream2_list, patent_list)

    public_dir = Path("public")
    if public_dir.exists():
        for fname in [
            "nesfic26_winners_enriched.json",
            "nesfic26_problem_statements.json",
            "nesfic26_stream2_enriched.json",
            "nesfic26_patent_enriched.json",
        ]:
            if Path(fname).exists():
                shutil.copy2(fname, public_dir / fname)

    print("Successfully generated JSON, CSV, XLSX, and Markdown report for Stream 1 (182), Stream 2 (31), and Patent (4).")


if __name__ == "__main__":
    main()
