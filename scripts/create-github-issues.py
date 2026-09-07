#!/usr/bin/env python3
"""Create Baynote MVP labels, milestones, and issues from docs/issues/*.md.

Requires GitHub CLI (`gh`) authenticated with issues:write on juanzenn/baynote.

  python3 scripts/create-github-issues.py
  python3 scripts/create-github-issues.py --dry-run
"""

from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
ISSUES_DIR = ROOT / "docs" / "issues"
REPO = os.environ.get("GITHUB_REPOSITORY", "juanzenn/baynote")

MILESTONES = [
    {
        "title": "Foundation",
        "description": "App scaffold, Supabase, schema, auth, shell, and settings. Prerequisite for the rest of the MVP.",
    },
    {
        "title": "M1 — Customers & vehicles",
        "description": "Top priority: create a customer and add them a car. Archive instead of delete.",
    },
    {
        "title": "M2 — Imagery",
        "description": "Second priority: iPhone-friendly uploads, vehicle cover photo, before/after job photos.",
    },
    {
        "title": "M3 — Work history & pricing",
        "description": "Timeline, parts, labor, USD cents + markup, next service by date or km.",
    },
    {
        "title": "M4 — Dashboard & polish",
        "description": "Dashboard last, empty/error states, seed data, e2e, Vercel.",
    },
]

LABELS = [
    ("priority:p0", "B60205", "Do this first"),
    ("priority:p1", "D93F0B", "Second wave"),
    ("priority:p2", "FBCA04", "After imagery"),
    ("priority:p3", "0E8A16", "Dashboard and polish"),
    ("type:deps", "5319E7", "Install and pin packages"),
    ("type:feature", "1D76DB", "Product functionality"),
    ("type:user-story", "0075CA", "Mechanic-facing story"),
    ("type:docs", "0052CC", "Specification or docs"),
    ("type:test", "BFDADC", "Automated tests"),
    ("area:foundation", "C5DEF5", "Scaffold, layout, tooling"),
    ("area:auth", "BFD4F2", "Supabase Auth and profiles"),
    ("area:settings", "D4C5F9", "Workshop settings"),
    ("area:customers", "BFDEAD", "Customers"),
    ("area:vehicles", "0E8A16", "Vehicles"),
    ("area:maintenance", "FBCA04", "Maintenance records"),
    ("area:photos", "E99695", "Images and storage"),
    ("area:money", "F9D0C4", "Parts, labor, totals"),
    ("area:dashboard", "C2E0C6", "Dashboard"),
    ("area:ui", "FEF2C0", "Layout and visual design"),
    ("mvp", "000000", "In scope for the first version"),
]


def run_gh(args: list[str], *, input_text: str | None = None) -> subprocess.CompletedProcess[str]:
    return subprocess.run(
        ["gh", *args],
        check=False,
        text=True,
        capture_output=True,
        input=input_text,
    )


def gh_ok(args: list[str], *, input_text: str | None = None) -> str:
    result = run_gh(args, input_text=input_text)
    if result.returncode != 0:
        raise RuntimeError(
            f"gh {' '.join(args)} failed ({result.returncode})\n{result.stderr or result.stdout}"
        )
    return result.stdout


def parse_frontmatter(text: str) -> tuple[dict[str, str], str]:
    if not text.startswith("---\n"):
        raise ValueError("Issue file must start with YAML frontmatter")
    _, rest = text.split("---\n", 1)
    fm, body = rest.split("\n---\n", 1)
    meta: dict[str, str] = {}
    for raw_line in fm.splitlines():
        line = raw_line.strip()
        if not line or line.startswith("#"):
            continue
        key, value = line.split(":", 1)
        meta[key.strip()] = value.strip().strip('"')
    return meta, body.strip() + "\n"


def load_issues() -> list[tuple[Path, dict[str, str], str]]:
    files = sorted(ISSUES_DIR.glob("*.md"))
    if not files:
        raise SystemExit(f"No issue files in {ISSUES_DIR}")
    loaded = []
    for path in files:
        meta, body = parse_frontmatter(path.read_text())
        for required in ("title", "milestone", "labels"):
            if required not in meta:
                raise SystemExit(f"{path.name} missing `{required}` in frontmatter")
        loaded.append((path, meta, body))
    return loaded


def existing_labels() -> set[str]:
    raw = gh_ok(["label", "list", "-R", REPO, "--json", "name", "--limit", "100"])
    return {item["name"] for item in json.loads(raw)}


def existing_milestones() -> dict[str, int]:
    raw = gh_ok(
        [
            "api",
            f"repos/{REPO}/milestones?state=all&per_page=100",
            "--jq",
            "[.[] | {title, number}]",
        ]
    )
    return {item["title"]: item["number"] for item in json.loads(raw)}


def existing_issue_titles() -> set[str]:
    titles: set[str] = set()
    for state in ("open", "closed"):
        raw = gh_ok(
            [
                "issue",
                "list",
                "-R",
                REPO,
                "--state",
                state,
                "--limit",
                "200",
                "--json",
                "title",
            ]
        )
        titles.update(item["title"] for item in json.loads(raw))
    return titles


def ensure_labels(dry_run: bool) -> None:
    have = set() if dry_run else existing_labels()
    for name, color, description in LABELS:
        if name in have:
            print(f"label exists: {name}")
            continue
        print(f"create label: {name}")
        if dry_run:
            continue
        result = run_gh(
            [
                "label",
                "create",
                name,
                "-R",
                REPO,
                "--color",
                color,
                "--description",
                description,
                "--force",
            ]
        )
        if result.returncode != 0:
            raise RuntimeError(result.stderr or result.stdout)


def ensure_milestones(dry_run: bool) -> dict[str, int]:
    have = {} if dry_run else existing_milestones()
    for milestone in MILESTONES:
        title = milestone["title"]
        if title in have:
            print(f"milestone exists: {title} (#{have[title]})")
            continue
        print(f"create milestone: {title}")
        if dry_run:
            have[title] = 0
            continue
        raw = gh_ok(
            [
                "api",
                f"repos/{REPO}/milestones",
                "-f",
                f"title={title}",
                "-f",
                f"description={milestone['description']}",
                "-f",
                "state=open",
            ]
        )
        have[title] = json.loads(raw)["number"]
    return have


def create_issues(dry_run: bool) -> None:
    issues = load_issues()
    have_titles = set() if dry_run else existing_issue_titles()
    for path, meta, body in issues:
        title = meta["title"]
        if title in have_titles:
            print(f"issue exists: {title}")
            continue
        labels = [label.strip() for label in meta["labels"].split(",") if label.strip()]
        print(f"create issue: {title} [{path.name}]")
        if dry_run:
            continue
        args = [
            "issue",
            "create",
            "-R",
            REPO,
            "--title",
            title,
            "--body",
            body,
            "--milestone",
            meta["milestone"],
        ]
        for label in labels:
            args.extend(["--label", label])
        result = run_gh(args)
        if result.returncode != 0:
            raise RuntimeError(f"{title}\n{result.stderr or result.stdout}")
        print(result.stdout.strip())


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--dry-run", action="store_true")
    args = parser.parse_args()

    version = run_gh(["--version"])
    if version.returncode != 0:
        print("GitHub CLI (`gh`) is required.", file=sys.stderr)
        return 1

    ensure_labels(args.dry_run)
    ensure_milestones(args.dry_run)
    create_issues(args.dry_run)
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
