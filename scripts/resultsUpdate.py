"""
Fill in contest results (places, points, running orders) for the given years
from eurovision-scraper's results.csv (https://github.com/jekrch/eurovision-scraper).

    python3 scripts/resultsUpdate.py 2026
    python3 scripts/resultsUpdate.py 2023 2024 2025 2026 --results path/to/results.csv

Updates main.csv, mainCurrent.csv and contestants.csv in public/. Only the
lines of entries whose results changed are rewritten. An entry that didn't
reach the final keeps whatever place_contest it has, since the source doesn't
rank entries across the two semi-finals.
"""
import argparse
import csv
import io
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
FILES = ["main.csv", "mainCurrent.csv", "contestants.csv"]
DEFAULT_RESULTS = ROOT.parent / "eurovision-scraper" / "data" / "results.csv"

FINAL = {
    "running_final": "running_order",
    "place_final": "place",
    "place_contest": "place",
    "points_final": "points",
    "points_tele_final": "tele_points",
    "points_jury_final": "jury_points",
}
SEMI = {
    "running_sf": "running_order",
    "place_sf": "place",
    "points_sf": "points",
    "points_tele_sf": "tele_points",
    "points_jury_sf": "jury_points",
}


def load_results(path, years):
    results = {}
    with open(path, encoding="utf-8", newline="") as f:
        for row in csv.DictReader(f):
            if row["year"] in years:
                results[(row["year"], row["country_id"], row["round"])] = row
    missing = [y for y in years if not any(key[0] == y for key in results)]
    if missing:
        raise SystemExit(f"no results for {', '.join(missing)} in {path}")
    return results


def new_cells(year, country, results):
    cells = {}
    final = results.get((year, country, "f"))
    if final:
        cells.update({ours: final[theirs] for ours, theirs in FINAL.items()})
    for semi in ("1", "2"):
        row = results.get((year, country, f"sf{semi}"))
        if row:
            cells["sf_num"] = semi
            cells.update({ours: row[theirs] for ours, theirs in SEMI.items()})
    return cells


def to_line(row):
    out = io.StringIO(newline="")
    csv.writer(out, lineterminator="").writerow(row)
    return out.getvalue()


def update(path, years, results):
    with open(path, encoding="utf-8", newline="") as f:
        lines = f.read().split("\n")
    header = next(csv.reader([lines[0]]))
    column = {name: i for i, name in enumerate(header)}
    changed, unknown = 0, []
    for i, line in enumerate(lines[1:], start=1):
        if not line:
            continue
        row = next(csv.reader([line]))
        year, country = row[column["year"]], row[column["to_country_id"]]
        if year not in years:
            continue
        cells = new_cells(year, country, results)
        if not cells:
            unknown.append(f"{year} {country}")
        before = list(row)
        for name, value in cells.items():
            row[column[name]] = value
        if row != before:
            lines[i] = to_line(row)
            changed += 1
    with open(path, "w", encoding="utf-8", newline="") as f:
        f.write("\n".join(lines))
    print(f"{path.name}: {changed} entries updated")
    if unknown:
        print(f"  no results found for: {', '.join(unknown)}")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("years", nargs="+")
    parser.add_argument("--results", type=Path, default=DEFAULT_RESULTS)
    args = parser.parse_args()
    found = load_results(args.results, args.years)
    for name in FILES:
        update(ROOT / "public" / name, args.years, found)
