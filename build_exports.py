"""Merge raw NESFIC 2026 winners, problem statements, and enriched profiles into final deliverables."""

from collections import Counter
import csv
import json
from pathlib import Path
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

    ps_map = {p["problem_id"]: p for p in problem_statements}
    enr_map = {e["application_id"]: e for e in enriched_list}
    return raw_winners, problem_statements, ps_map, enr_map


def merge_records(raw_winners, ps_map, enr_map):
    merged = []
    for w in raw_winners:
        app_id = w["application_id"]
        ps = ps_map.get(w["problem_id"], {})
        enr = enr_map[app_id]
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
            }
        )
    return merged


def write_json(merged):
    with open("nesfic26_winners_enriched.json", "w", encoding="utf-8") as f:
        json.dump(
            {
                "total_winners": len(merged),
                "total_problem_statements": len({r["problem_id"] for r in merged}),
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
    ]
    with open("nesfic26_winners_enriched.csv", "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        for row in merged:
            out = dict(row)
            out["profile_links"] = " | ".join(row["profile_links"])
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


def write_xlsx(merged, problem_statements):
    wb = openpyxl.Workbook()

    # Sheet 1: All Winners
    ws = wb.active
    ws.title = "All Winners"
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
        "Profile Links",
        "Match Confidence",
        "Notes",
    ]
    style_header(ws, headers)

    conf_fills = {
        "High": PatternFill(start_color="E2EFDA", end_color="E2EFDA", fill_type="solid"),
        "Medium": PatternFill(start_color="FFF2CC", end_color="FFF2CC", fill_type="solid"),
        "Low": PatternFill(start_color="FCE4D6", end_color="FCE4D6", fill_type="solid"),
        "Not Found": PatternFill(start_color="F2F2F2", end_color="F2F2F2", fill_type="solid"),
    }

    for row_idx, r in enumerate(merged, start=2):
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
            "\n".join(r["profile_links"]),
            r["match_confidence"],
            r["notes"],
        ]
        for col_idx, val in enumerate(vals, start=1):
            cell = ws.cell(row=row_idx, column=col_idx, value=val)
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            if col_idx == 14 and val in conf_fills:
                cell.fill = conf_fills[val]

    col_widths = [16, 14, 38, 32, 20, 24, 30, 34, 34, 34, 36, 42, 40, 16, 32]
    for i, w in enumerate(col_widths, start=1):
        ws.column_dimensions[get_column_letter(i)].width = w
    ws.auto_filter.ref = f"A1:{get_column_letter(len(headers))}{len(merged) + 1}"

    # Sheet 2: Problem Statements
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

    # Sheet 3: Summary Stats
    ws_sum = wb.create_sheet("Summary Stats")
    style_header(ws_sum, ["Metric", "Value"])
    conf_counts = Counter(r["match_confidence"] for r in merged)
    type_counts = Counter(r["challenge_type"] for r in merged)
    stats_rows = [
        ("Total Winners", len(merged)),
        ("Total Problem Statements", len(problem_statements)),
        ("Departmental Challenge Winners", type_counts.get("Departmental", 0)),
        ("Industry Challenge Winners", type_counts.get("Industry", 0)),
        ("Blank Official Organisation Entries", sum(1 for r in merged if not r["organisation"].strip())),
        ("Enrichment Confidence: High", conf_counts.get("High", 0)),
        ("Enrichment Confidence: Medium", conf_counts.get("Medium", 0)),
        ("Enrichment Confidence: Low", conf_counts.get("Low", 0)),
        ("Enrichment Confidence: Not Found", conf_counts.get("Not Found", 0)),
    ]
    for row_idx, (k, v) in enumerate(stats_rows, start=2):
        ws_sum.cell(row=row_idx, column=1, value=k)
        ws_sum.cell(row=row_idx, column=2, value=v)
    ws_sum.column_dimensions["A"].width = 38
    ws_sum.column_dimensions["B"].width = 16

    wb.save("nesfic26_winners_enriched.xlsx")


def write_markdown_report(merged, problem_statements):
    by_ps = {}
    for r in merged:
        by_ps.setdefault(r["problem_id"], []).append(r)

    conf_counts = Counter(r["match_confidence"] for r in merged)
    lines = [
        "# NESFIC 2026 Stream 1 Winners — Comprehensive Directory",
        "",
        "Source: [startup.assam.gov.in/nesfic26/result](https://startup.assam.gov.in/nesfic26/result) & [startup.assam.gov.in/nesfic26/problem-statements](https://startup.assam.gov.in/nesfic26/problem-statements)",
        "",
        f"- **Total Winners:** {len(merged)} (152 Departmental, 30 Industry)",
        f"- **Total Problem Statements:** {len(problem_statements)} (53 Departmental, 10 Industry/MSME)",
        f"- **Profile Enrichment Confidence:** High: {conf_counts.get('High', 0)} | Medium: {conf_counts.get('Medium', 0)} | Low: {conf_counts.get('Low', 0)} | Not Found: {conf_counts.get('Not Found', 0)}",
        "",
        "---",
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
            lines.append(f"- **Sources:** {links}")
            if w["notes"]:
                lines.append(f"- **Notes:** {w['notes']}")
            lines.append("")
        lines.append("---")
        lines.append("")

    with open("nesfic26_winners_report.md", "w", encoding="utf-8") as f:
        f.write("\n".join(lines))


def main():
    raw_winners, problem_statements, ps_map, enr_map = load_data()
    merged = merge_records(raw_winners, ps_map, enr_map)
    assert len(merged) == 182, f"Expected 182 merged records, got {len(merged)}"
    assert len({r["problem_id"] for r in merged}) == 63

    write_json(merged)
    write_csv(merged)
    write_xlsx(merged, problem_statements)
    write_markdown_report(merged, problem_statements)

    public_dir = Path("public")
    if public_dir.exists():
        import shutil
        shutil.copy2("nesfic26_winners_enriched.json", public_dir / "nesfic26_winners_enriched.json")
        shutil.copy2("nesfic26_problem_statements.json", public_dir / "nesfic26_problem_statements.json")

    print("Successfully generated JSON, CSV, XLSX, and Markdown report for 182 winners.")


if __name__ == "__main__":
    main()
