#!/usr/bin/env python3
"""Build performers.json (+ copy images) from the curated Hot Rats roster note.

Source of truth: the vault roster markdown (human-curated bios/images/logistics),
NOT the raw form CSV. To refresh after new sign-ups: update the roster note in the
vault, then re-run `python3 build.py`. Never hand-edit performers.json.
"""
import json
import re
import shutil
from pathlib import Path

VAULT = Path("/Users/jon/Documents/Obsidian/vault/Hot Rats")
ROSTER = VAULT / "Hot Rats - Performer Roster.md"
ALUMNI = VAULT / "Hot Rats - Past Performers Log.md"
ATTACH = VAULT / "attachments"

ROOT = Path(__file__).resolve().parent
IMG_OUT = ROOT / "images"
JSON_OUT = ROOT / "performers.json"          # public-safe — shipped to the site / committed
PRIV_OUT = ROOT / "performers.private.json"  # full contacts — gitignored, local booking use

# fields removed from the public site (third-party PII)
PRIVATE_FIELDS = ("emails", "phones", "contactRaw")

MD_LINK = re.compile(r"\[([^\]]+)\]\((https?://[^)]+)\)")
BARE_URL = re.compile(r"(https?://[^\s)]+)")
EMAIL = re.compile(r"[\w.\-]+@[\w.\-]+\.\w+")
PHONE = re.compile(r"(?:\+?\d[\d ]{7,}\d)")


def links_in(text):
    """All markdown links in a string -> [{text,url}]; falls back to bare URLs."""
    out = [{"text": m.group(1), "url": m.group(2)} for m in MD_LINK.finditer(text)]
    if not out:
        out = [{"text": u, "url": u} for u in BARE_URL.findall(text)]
    return out


def slug(name):
    return re.sub(r"[^a-z0-9]+", "-", name.lower()).strip("-")


def norm_name(name):
    """Loose key for matching across roster and alumni log (lowercase, no punctuation)."""
    return re.sub(r"\s+", " ", re.sub(r"[^a-z0-9 ]+", " ", name.lower())).strip()


def alumni_names():
    """First column of the markdown table in the past-performers log -> normalised name set."""
    if not ALUMNI.exists():
        return set()
    names = set()
    for ln in ALUMNI.read_text(encoding="utf-8").splitlines():
        if not ln.lstrip().startswith("|"):
            continue
        cells = [c.strip() for c in ln.strip().strip("|").split("|")]
        first = cells[0] if cells else ""
        if not first or first.lower() in ("name", "") or set(first) <= set("-: "):
            continue
        names.add(norm_name(first))
    return names


def parse():
    raw = ROSTER.read_text(encoding="utf-8")
    if raw.startswith("---"):
        raw = re.split(r"\n---\n", raw, maxsplit=1)[1]

    performers = []
    category = None
    cur = None
    buf = []

    def flush():
        nonlocal cur, buf
        if cur is not None:
            cur["_block"] = "\n".join(buf)
            performers.append(cur)
        cur, buf = None, []

    for line in raw.splitlines():
        if line.startswith("## "):
            flush()
            heading = line[3:].strip()
            category = None if heading in ("About",) else heading
            continue
        if line.startswith("### ") and category:
            flush()
            head = line[4:].strip()
            m = re.match(r"^(.*?)\s*\(([^)]+)\)\s*$", head)
            name = (m.group(1) if m else head).strip()
            pronouns = (m.group(2).strip() if m else "")
            cur = {"name": name, "pronouns": pronouns, "category": category}
            buf = []
            continue
        if cur is not None:
            buf.append(line)

    flush()

    alset = alumni_names()
    cleaned = []
    for p in performers:
        block = p.pop("_block", "")

        # image
        img = re.search(r"attachments/([^\s)]+)", block)
        p["image"] = img.group(1) if img else None
        if not img:
            note = re.search(r"\*Image:\s*([^\n*]+)\*", block)
            p["imageNote"] = note.group(1).strip() if note else None

        # top-level bullets: "- **Key:** value"
        fields = {}
        link_groups = {}
        cur_group = None
        for ln in block.splitlines():
            mb = re.match(r"^- \*\*(.+?):\*\*\s*(.*)$", ln)
            sub = re.match(r"^\s{2,}- \s*(.*)$", ln)
            if mb:
                key = mb.group(1).strip().lower()
                val = mb.group(2).strip()
                if key in ("video links", "image links", "links"):
                    cur_group = key
                    link_groups.setdefault(key, [])
                    if val:
                        link_groups[key] += _labelled_links(val)
                else:
                    cur_group = None
                    fields[key] = val
            elif sub and cur_group:
                link_groups[cur_group] += _labelled_links(sub.group(1).strip())

        act = fields.get("act", "")
        duration = ""
        if "·" in act:
            parts = [s.strip() for s in act.split("·")]
            act_type, duration = parts[0], " · ".join(parts[1:])
        else:
            act_type = act

        contact_raw = fields.get("contact", "")
        emails = EMAIL.findall(contact_raw)
        phones = [re.sub(r"\s+", " ", x).strip() for x in PHONE.findall(contact_raw.replace(",", " "))]

        socials = links_in(fields.get("socials", ""))
        media = []
        for g in ("video links", "image links", "links"):
            media += link_groups.get(g, [])

        acc = fields.get("accessibility", "")
        scheduling_flag = bool(re.search(r"do not schedule first|not.*first on the bill", acc, re.I))

        cleaned.append({
            "id": slug(p["name"]),
            "name": p["name"],
            "pronouns": p["pronouns"],
            "category": p["category"],
            "performedBefore": norm_name(p["name"]) in alset,
            "actType": act_type,
            "duration": duration,
            "based": fields.get("based", ""),
            "location": _primary_location(fields.get("based", "")),
            "bio": fields.get("bio", ""),
            "tech": fields.get("tech / venue", ""),
            "accessibility": None if acc in ("", "—", "None", "No") else acc,
            "schedulingFlag": scheduling_flag,
            "socials": socials,
            "contactRaw": contact_raw,
            "emails": emails,
            "phones": phones,
            "media": media,
            "image": p["image"],
            "imageNote": p.get("imageNote"),
        })
    return cleaned


def _labelled_links(text):
    """A sub/inline link entry; label is text before the URL, else the md link text."""
    md = list(MD_LINK.finditer(text))
    if md:
        return [{"text": m.group(1), "url": m.group(2)} for m in md]
    out = []
    for u in BARE_URL.findall(text):
        label = text.split(u)[0].strip().rstrip(":").strip(" ·") or u
        out.append({"text": label, "url": u})
    return out


def _primary_location(based):
    if not based:
        return ""
    first = re.split(r"[,(]", based)[0].strip()
    return first or based.strip()


def copy_images(performers):
    IMG_OUT.mkdir(exist_ok=True)
    copied = 0
    for p in performers:
        if p["image"]:
            src = ATTACH / p["image"]
            if src.exists():
                shutil.copy2(src, IMG_OUT / p["image"])
                copied += 1
            else:
                p["image"] = None
    return copied


def public_view(performers):
    out = []
    for p in performers:
        q = {k: v for k, v in p.items() if k not in PRIVATE_FIELDS}
        q["emails"], q["phones"], q["contactRaw"] = [], [], ""  # keep shape, drop data
        out.append(q)
    return out


def main():
    performers = parse()
    copied = copy_images(performers)
    # full version (gitignored) for local/booking use; public-safe version ships
    PRIV_OUT.write_text(json.dumps(performers, indent=2, ensure_ascii=False), encoding="utf-8")
    JSON_OUT.write_text(json.dumps(public_view(performers), indent=2, ensure_ascii=False), encoding="utf-8")
    cats = sorted({p["category"] for p in performers})
    locs = sorted({p["location"] for p in performers if p["location"]})
    alums = [p["name"] for p in performers if p["performedBefore"]]
    print(f"performers: {len(performers)} | images copied: {copied}")
    print(f"performed-before: {len(alums)} -> {', '.join(alums) or '(none)'}")
    print(f"categories: {', '.join(cats)}")
    print(f"locations:  {', '.join(locs)}")
    missing = [p["name"] for p in performers if not p["image"]]
    if missing:
        print(f"no image:   {', '.join(missing)}")


if __name__ == "__main__":
    main()
