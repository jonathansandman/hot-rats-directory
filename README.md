# Hot Rats — Performer Directory

Mobile-first, booker-facing directory for Hot Rats cabaret performers. Filter by act
type / location, search, and one-tap through to each performer's Instagram, video,
email and phone. Pure static site — no backend, no database.

## How it works

- **`performers.json`** is the "database" — one object per performer.
- It is **generated**, never hand-edited. Source of truth is the curated roster note
  in the Obsidian vault: `vault/Hot Rats/Hot Rats - Performer Roster.md`.
- **`build.py`** parses that note, copies performer images into `images/`, and writes
  `performers.json`.
- `index.html` + `app.js` load the JSON and render the directory client-side.

## Update after new sign-ups

1. Update the roster note in the vault (or regenerate it from the Google Form CSV).
2. Re-run the build:
   ```bash
   python3 build.py
   ```
3. Commit + push. Pages redeploys automatically.

## Run locally

Must be served over http (the page `fetch`es JSON — `file://` is blocked):

```bash
python3 -m http.server 8000
# open http://localhost:8000
```

## Publish (GitHub Pages, free)

```bash
gh repo create hot-rats-directory --private --source=. --push   # or create on github.com
```

Then in the repo: **Settings → Pages → Source: `main` / root**. URL appears within a
minute: `https://<you>.github.io/hot-rats-directory/`.

> **Privacy:** this is an *unlisted booker view* — it contains performer contact
> details and logistics. The page sets `noindex,nofollow`, but anyone with the link
> can open it. Don't post the URL publicly. For a public promo version, regenerate a
> JSON without `contactRaw` / `emails` / `phones`.

## Missing assets

Two performers have no image and fall back to an initials tile:
`Becca Harper / Lorenzo Razzi` and `Sofía Marlasca Aparicio`. Drop a JPG into the
vault `attachments/` folder, reference it in the roster note, and re-run `build.py`.
