# valegian.github.io — Rebuild + Personal Collection Tracker

**Status:** All seven phases done. Open items in §12.
**Owner:** Valerio Giannini
**Last updated:** 2026-09-20 (rev 31 — reading prices by hand, when TCGdex cannot)

This file is both the plan and the progress log. Section 13 is the running log —
append to it, never rewrite history. Checkboxes in §11 are the source of truth for
"what is next".

---

## 1. Goal

Replace the abandoned Angular 12 site with a coherent multi-section personal site, and
add a password-gated **Personal** area holding a Pokémon collection tracker and
wishlists — mine, plus one each for Tommy and Lotad, who I shop for in Japan and who can
check their list and what they owe me.

Scope for v1: **Japanese-language, ungraded, Near Mint single cards.** Graded slabs,
sealed product and Western cards are out of scope but must not be designed out.

Constraints: zero cost with **zero risk of ever being billed**, no database to
administer, **no server of any kind**, minimum ongoing maintenance, works on a Galaxy
S10 in a Japanese card shop with no signal.

---

## 2. Settled decisions

| # | Decision |
|---|---|
| 1 | Stay on **GitHub Pages**, keep `valegian.github.io`. Buy a domain later if ever. |
| 2 | **TCGdex** is the only catalog/price source. No API key anywhere. |
| 3 | Headline market value is Cardmarket **`avg30`**, verified against Cardmarket's own site. |
| 4 | **Astro** static site; the repo is the database. |
| 5 | Personal data **encrypted client-side** (WebCrypto, AES-256-GCM). |
| 6 | **I am the only writer.** Friends are read-only. **No server.** |
| 7 | My writes: **fine-grained PAT held in the browser**, repo-scoped, `contents: write`. |
| 8 | Admin password `cvalgian`; friends unlock with their own names. |
| 9 | Front page shows liteinfer, variantGPT and the SpecForge fork. |

### 2.1 Why rev 7 deleted a whole platform

Revisions 4–6 carried a Cloudflare Worker. It existed for exactly one reason: **GitHub
tokens have no per-path scope**, so *"Tommy may write `wishlists/tommy.enc` and nothing
else"* is inexpressible, and letting friends edit their own lists therefore needed an
authorisation layer that GitHub does not provide.

**Making friends read-only removes the requirement, not just the symptom.** With one
writer — me, the repo owner — authorisation is already solved by GitHub itself, and a
PAT is simply GitHub recognising me as myself.

What that deletes, permanently: the Cloudflare account, the Worker source, `wrangler`,
the Worker secret and its yearly rotation, the path allowlist, server-side rate
limiting, the `authProof`/HKDF split, 409 retry handling, CORS configuration, and the
break-glass script that existed to cover the Worker failing. **The entire Phase 5 of rev
6 disappears.**

What it costs: friends cannot add cards themselves — they tell me, I add it. Accepted as
a manual step; no tooling is being built for it.

---

## 3. Site map

```
/                       Front page — current bio + most recent projects
/projects               All projects, personal and academic
/university             Full academic history, recomposed
/personal        🔒     Unlock with a password. What you see depends on which one:
   ├── cvalgian         → Collection tab + all three wishlists + combined shopping view
   ├── tommy            → Tommy's list only, read-only
   └── lotad            → Lotad's list only, read-only
```

### 3.1 Front page

Bio as **AI Tech Lead / AI Inference Engineer**, plus recent non-university work:

| Project | What it is |
|---|---|
| **[liteinfer](https://github.com/ValeGian/liteinfer)** | Lightweight, hackable LLM inference engine built from scratch — paged KV cache, prefix caching, tensor parallelism, `torch.compile`, CUDA graphs. On PyPI. Main project. |
| **[variantGPT](https://github.com/ValeGian/variantGPT)** | GPT-2 with interchangeable attention: MHA, MQA, GQA, sliding-window, linear, sparse (BigBird), MLA (DeepSeek-V2). |
| **[SpecForge](https://github.com/ValeGian/SpecForge)** | Fork of `sgl-project/SpecForge` — speculative decoding training. Shown as an open-source contribution. |

✅ **Done 2026-09-19:** both repo descriptions were empty and are now set (§13).

### 3.2 University section

Everything kept — exams, transcripts, coursework — but recomposed: degree summary cards,
a real exam table per degree (PDFs stay as downloads), coursework projects grouped by
course instead of one flat list.

Exam data now lives in `src/data/transcripts.json`, extracted from the two PDFs
(§13 rev 11). **The student ID in both PDFs is deliberately not carried over** — it is a
personal identifier with no reason to be on a public page. Note the PDFs themselves are
served publicly at `/resources/…` and do contain it; if that matters, they should be
redacted or moved behind the gate.

Derived figures — weighted averages, credit totals — are **computed in the component,
never stored**, so they cannot drift from the exam rows behind them.

---

## 4. Data sources

### 4.1 TCGdex — the only source v1 needs

`https://api.tcgdex.net/v2/ja/...` — free, **no API key, no account, no billing
relationship of any kind**, `Access-Control-Allow-Origin: *`.

184 Japanese sets, using the **exact set IDs already in the spreadsheet** (capitalised,
zero-padded). Per card: Japanese name, rarity, official image, dex id, and
`pricing.cardmarket` (`low`, `avg`, `trend`, `avg1`, `avg7`, `avg30`, `idProduct`,
`updated`), refreshed daily.

**Match on variant, not just card.** `variants_detailed[]` carries a separate
`idProduct` and price block per printing (normal / holo / reverse). Picking the card and
ignoring the variant silently values the wrong product.

### 4.2 Price accuracy — verified against Cardmarket's own website

Checked in a real browser (Cardmarket 403s plain HTTP clients), 2026-09-19, against a
TCGdex snapshot stamped 2026-09-18 22:54 UTC:

| Card | Field | Cardmarket web | TCGdex | Δ |
|---|---|---|---|---|
| Giratina VSTAR s12a 261 | `low` | 142,50 € | 148 € | 3,9 % |
| | **`avg30`** | 258,62 € | 252,58 € | **2,3 %** |
| | `avg7` | 307,78 € | 241,53 € | 27 % ⚠ |
| Charizard ex sv2a 201 | `low` | 240,00 € | 240 € | **exact** |
| | **`avg30`** | 397,08 € | 399,08 € | **0,5 %** |
| | `avg1` | 250,00 € | 375 € | 33 % ⚠ |

1. TCGdex genuinely relays Cardmarket.
2. **`avg30` is the headline value.** Most stable, best agreement.
3. `avg1` / `avg7` hidden until the Phase 4 calibration week validates them.
4. **`low` is never presented as a value** — cheapest listing in *any* condition, damaged
   included. Confirmed by cross-checking tcggo's `lowest_near_mint` on the same product
   IDs: higher on every card above €3.

### 4.3 Near Mint — what it changes

**No query change.** TCGdex exposes no condition parameter and no free source has
condition-filtered *sold* averages for Japanese singles.

`avg30` is a **condition-blended** average of completed sales. Japanese singles sell
overwhelmingly NM, so on modern cards it tracks NM closely and if anything understates
it. The gap widens on the 1996 cards, where played copies are a large share of sales —
those are manual overrides anyway. `condition: "NM"` is recorded per card regardless: it
costs nothing and it is what you need the day you sell. UI label is honest: *"Cardmarket
30-day average, all conditions"*.

### 4.4 Historical prices

The Cardmarket/EUR series starts when the pipeline goes live and grows daily. Each
snapshot stores `avg7`/`avg30` alongside the spot value, so day one already has a 30-day
trailing view.

JustTCG was dropped on correctness grounds: its history is **TCGplayer/USD**, and
splicing that onto a Cardmarket/EUR series fabricates a step change at the join. A wrong
history is worse than a short one.

### 4.5 Rejected

| Source | Verdict | Reason (verified) |
|---|---|---|
| tcggo / RapidAPI | ❌ | Your key tested: Japanese catalog needs ULTRA, you're on BASIC. Useful once — it exposed the `low` vs `lowest_near_mint` distinction. |
| PriceCharting | ❌ | Paid; *"Historic prices and historic sales are not supported."* eBay/US/USD. |
| Cardmarket official API | ❌ | Approved professional sellers only. |
| pokemontcg.io / Scrydex | ❌ | English sets only. |

### 4.6 FX

`api.frankfurter.dev` — free, no key, CORS `*`, ECB rates, historical dates. Used for
**new** yen purchases. Your existing `0,006169` figures are the rates you actually paid
at and are kept verbatim.

---

## 5. Cost, and whether the repo can grow forever

### 5.1 €0, structurally

**No payment method exists anywhere in the stack, and after rev 7 there is not even a
second account:**

| Component | Account | Billing possible |
|---|---|---|
| TCGdex | none — no key, no signup | no such thing as a bill |
| Frankfurter FX | none | no |
| GitHub Pages + Actions | yours, existing | free; **unlimited Actions minutes on public repos** |
| Repo as database | — | free |

| Collection size | API calls/day | Actions runtime/day | Cost |
|---|---|---|---|
| 46 (today) | ~46 | ~15 s | €0 |
| 500 | ~500 | ~2 min | €0 |
| 2 000 | ~2 000 | ~8,5 min | €0 |

### 5.2 The repo cannot grow infinitely — the real limits

| Limit | Value | Kind |
|---|---|---|
| Repository size | < 1 GB recommended, < 5 GB strongly | soft — warning email past 5 GB |
| **Published Pages site** | **1 GB** | **hard** |
| Single file | 100 MiB | hard |
| Pages bandwidth | 100 GB/month | soft |

Git history is append-only, so deleting a file never shrinks the repo.

| Collection size | Repo growth/year | Years to the 5 GB warning |
|---|---|---|
| 46 | 0,7 MB | ~7 000 |
| 500 | 7,5 MB | ~660 |
| 2 000 | 30 MB | ~165 |

Finite, irrelevant in any human timeframe. Levers if it ever mattered: downsample
history older than 12 months to weekly, move archived years to a Release asset, or reset
history on an orphan branch. Not scheduled work — written down so the answer exists.

**One rule this does force: card images are never committed.** They are hot-linked from
`assets.tcgdex.net`. Photos of pending cards are the exception, resized to ≤ 200 KB.

---

## 6. Architecture

```
valegian.github.io/
├── src/                            Astro site
│   ├── pages/
│   │   ├── index.astro             bio + recent projects
│   │   ├── projects/  university/
│   │   └── personal/               🔒 gated island
│   └── components/ layouts/ styles/
├── public/                         ← copied verbatim into the build output
│   ├── favicon.ico
│   ├── resources/                  degree transcripts (PDF)
│   └── data/                       ← everything fetched at runtime
│       ├── watchlist.json          cardIds to price. No owners, no prices, no targets.
│       ├── prices/latest.json
│       ├── prices/daily/2026-09-19.json
│       ├── fx/rates.json
│       ├── catalog-overrides.json
│       ├── photos/
│       └── personal/               ← ciphertext. I write all of it.
│           ├── keyring.enc         every file key, wrapped under `cvalgian`
│           ├── collection.enc
│           ├── valerio.enc         my wishlist
│           ├── tommy.enc           Tommy's list + purchases + settlements
│           └── lotad.enc
├── scripts/                        snapshot-prices · resolve-pending · build-watchlist
│                                   migrate-sheet · audit · admin-commit
└── .github/workflows/              deploy.yml · prices.yml
```

**Data lives under `public/`, split by when it is read.** Build-time content
(`profile.json`) sits in `src/data/` and is imported; anything the browser or the daily
Action fetches at runtime sits in `public/data/` and is served verbatim at `/data/…`.
That means the price job writes straight to the path the site serves, with no copy step
and no build indirection. *(Deviation from rev 7, which put these at the repo root;
adopted in Phase 1 because Astro already serves `public/` unmodified.)*

**Why the plaintext vs `personal/` split matters.** The price pipeline only needs to know
*which cards to price*. `watchlist.json` is the union of every cardId across the
collection and all wishlists, with no owner, no price paid and no target. So the daily
Action never touches personal data and **never needs a decryption key**.

**One file per person, not two.** Rev 6 split each friend into a writable wishlist and a
read-only ledger, so the server could enforce "friends can't touch bought cards" at the
path level. With friends read-only that enforcement has no job to do, so the split is
deleted and each friend is a single file holding their wanted cards, their purchases and
their settlements.

### 6.1 Collection item

```json
{
  "id": "itm_0001",
  "status": "resolved",
  "cardId": "S12a-261", "variantId": "jr7oetx1mqug9",
  "setId": "S12a", "number": "261",
  "nameJa": "ギラティナVSTAR", "nameEn": "Giratina VSTAR",
  "condition": "NM", "isGraded": false, "quantity": 1,
  "purchase": {
    "date": "2026-10-01", "dateIsBootstrap": true,
    "amount": 140, "currency": "EUR",
    "amountEur": 140.0, "fxRate": 1.0, "fxSource": "user-recorded"
  },
  "acquiredFrom": null, "notes": ""
}
```

`amountEur` and `fxRate` are **frozen at purchase time and never recomputed.**

### 6.2 Friend file

```json
{
  "owner": "Tommy",
  "items": [
    {
      "id": "wish_0007",
      "status": "wanted",
      "cardId": "M6-113",
      "nameJa": "メガレックウザex", "nameEn": "Mega Rayquaza ex",
      "setId": "M6", "number": "113",
      "targetPriceEur": 400,
      "priority": "high",
      "notes": "only if well centred, no back whitening",
      "addedAt": "2026-09-20"
    },
    {
      "id": "wish_0003",
      "status": "bought",
      "cardId": "SV2a-201",
      "boughtAt": "2026-10-14",
      "targetPriceEur": 350,
      "purchase": { "amount": 52000, "currency": "JPY",
                    "amountEur": 287.6, "fxRate": 0.00553, "fxSource": "frankfurter" },
      "notes": "Akihabara, Hareruya2"
    }
  ],
  "settlements": [ { "date": "2026-11-02", "amountEur": 150, "note": "cash" } ]
}
```

`targetPriceEur` is the friend's own number, relayed by them, never market-derived. The
UI shows it next to the live `avg30` with an *under / over target* marker.

`owes = Σ(bought items' amountEur) − Σ(settlements)`, **computed, never stored**, so it
cannot drift from the purchases behind it.

**My own list behaves differently on purchase:** a bought item becomes a collection item
and leaves `valerio.enc`, with `acquiredFrom` preserving the link. A friend's item stays
in their file, flips to `bought`, and feeds their balance. Friends' cards must never
touch my portfolio totals — that is a unit test in Phase 7.

### 6.3 Pending cards — for the Japan trip

`status: "pending"` is a first-class state. Add a card the catalog has never heard of by
typing what you know, plus a photo:

```json
{
  "id": "itm_0192", "status": "pending",
  "hint": { "setName": "30th Celebration", "setCode": "M6a", "number": "045",
            "nameJa": "ピカチュウ" },
  "photoUrl": "data/photos/itm_0192.jpg",
  "purchase": { "date": "2026-10-14", "amount": 1200, "currency": "JPY",
                "amountEur": 6.64, "fxRate": 0.00553, "fxSource": "frankfurter" },
  "pendingSince": "2026-10-14"
}
```

The daily job re-queries TCGdex by set code + number + name and promotes on a hit.
Surfaced as a **"Pending catalog data (N)"** panel with days-waiting, a GitHub Issue
updated on each resolution, and a flag past 60 days.

Purchase price, quantity, photo and trip-spend totals all work while pending. Market
value shows *"awaiting data"* — never €0, which would silently drag down totals.

**Measured lag (2026-09-19):** 30th Celebration released worldwide 2026-09-16, JP code
**M6a**. TCGdex Japanese `M6a`: **absent (404)**. TCGdex English `30th`: catalogued on
release day, 158 cards, **no prices**. Previous JP set `M6` ストームエメラルダ
(2026-07-31): complete and fully priced. **A set bought on release day in Japan will sit
pending for weeks.** That is the case this design exists for.

---

## 7. Security

Four roles, but only one of them writes.

### 7.1 Encryption is the access control

The repo is public, so every personal file is ciphertext. With no server, the password
is not a curtain over plaintext — **it is the decryption key**, and it is the only thing
standing between a stranger and the data. That is what makes a "friend account" mean
something without any account system, signup, or email.

- Each file has a random **AES-256-GCM** key `K_file`.
- `K_file` is wrapped under `PBKDF2-SHA256(password, per-file salt, 600 000 iterations)`.
- `keyring.enc` holds every `K_file` wrapped under `cvalgian`, so my password opens
  everything — collection, all three lists, the combined shopping view.
- `viewer-keyring.enc` holds **the same keys wrapped under a second password**, which is
  the whole of the read-only account (§7.5).
- A friend's password opens exactly one file.

No key, proof or password ever leaves the browser: there is nowhere to send it.
Rev 6's `authProof`/HKDF split existed solely to keep the Worker from being able to
decrypt; with no Worker, it is deleted.

Changing a password re-wraps that file's `K_file` and nothing else.

### 7.2 My write path

A **fine-grained PAT**, scoped to this one repository, `contents: write` and nothing
else, pasted once into the admin screen and held in `localStorage`. Writes go through the
GitHub Contents API. Chosen over editing JSON on a laptop because adding cards happens in
a shop in Japan, on a phone.

**Residual risk, stated plainly.** `localStorage` is readable by any script running on
the origin, so an XSS bug on my own site could exfiltrate the token. The site has no
user-generated content and no third-party scripts, which is where XSS normally comes
from, but the risk is not zero. What bounds it: the token writes one public repo whose
contents are already public, and `contents: write` **cannot touch `.github/workflows/`**
— that needs a separate permission it will not have. The worst outcome is commits I
revert and a token I rotate. No money, no private data, no other repo reachable.

**Mitigations, all Phase 5:** one-year expiry with a calendar reminder; an explicit
*Forget token on this device* button; the token never written to a file, URL or log;
writes batched so a shopping session is one commit rather than forty; a visible
*N unsynced* badge so a failed flush cannot pass unnoticed.

### 7.3 Honest assessment of `cvalgian`

Eight lowercase letters derived from your handle. Against a generic attacker with
PBKDF2 at 600 k iterations this is expensive — roughly 2×10¹¹ candidates, hundreds of
GPU-years. Against someone who knows you and builds a wordlist of *your-name variants*,
it is a small search space.

The exposure is **read-only and offline**: the ciphertext is public and can be attacked
forever. What is behind it is card purchase prices and a small IOU ledger. Note that with
rev 7 the password no longer authorises any write — it only decrypts — so a guess cannot
change anything, only read.

Proportionate, and `cvalgian` is fine. If you want free margin, append three or four
random characters — `cvalgian-7q2f` — which moves it out of any plausible name wordlist
at no usability cost. Your call; not a blocker.

Friends' passwords being their own first names means their lists are protected against
casual discovery only. For a card wishlist and a small balance that is the right level —
just don't put anything else in there.

### 7.4 Audit log — still worth having

Git stores every revision forever, but `.enc` files diff as opaque blobs, so GitHub's
diff view is useless on them. `scripts/audit.mjs` (~40 lines) walks `git log` for a file,
decrypts each revision with the keyring, and prints a **semantic diff** — items added,
removed, fields changed, old value → new value, with timestamps.

With one writer its job changes from catching other people to catching *me*: a mis-tap
that overwrote a purchase price, or a stale offline queue that flushed an old copy of a
list. Combined with `git revert`, that is a complete recovery story. Phase 7.

### 7.5 The read-only account

Set with `npm run data:viewer`, which asks for the admin password and a new one and
writes `viewer-keyring.enc`. `--remove` deletes it.

**Read-only is not a rule the interface enforces.** A password in this design only ever
decrypts; making a change reach the repository takes a GitHub token, and that token lives
in one browser's `localStorage` on one device. This account is never given one, so its
writes have nowhere to go — GitHub refuses them. The hidden buttons are a courtesy, not
the mechanism.

What it can do: everything I can see. Collection, every purchase price, every wishlist,
what each friend owes, all history and charts. What it cannot do: add, edit, delete, mark
a card bought, or publish.

Two consequences worth stating plainly:

- **A second password on the same keys means the vault is only as strong as the weaker
  of the two.** The default `masuda-method-shiny-1996` is 24 characters and four
  unrelated words, so it is the stronger of the pair, not the weaker — see §7.3 on what
  `cvalgian` is actually worth.
- **Rotating it does not retract it.** The ciphertext is public and git keeps every
  revision, so anyone who kept a copy of the old `viewer-keyring.enc` keeps their access
  to the revisions it covered. Rotation protects the future, never the past.

`scripts/test-crypto.mjs` asserts the read-only keyring carries exactly the keys the
admin keyring carries — the two are wrapped separately, so a reissued key would otherwise
leave a reader quietly looking at an older version of a file.

---

## 8. Feature spec

### 8.1 Collection tab — admin only

| # | Feature | Detail |
|---|---|---|
| 1 | **Add card** | Name search (JA or EN) → live TCGdex results with thumbnails → pick printing **and variant** → fields auto-fill → enter price + currency → FX for that date → commit. Unknown card → `pending`. |
| 2 | **Delete card** | One tap, confirm. Git history is the undo. |
| 3 | **Search + filter** | Free text (JA+EN), set, series, rarity, condition, **purchase-date range**, paid range, value range, P&L range, gainers/losers, pending-only. Client-side. |
| 4 | **Card detail** | Image, `avg30`, value chart, paid price, absolute and % P&L, plus **source + `updated` timestamp on every price**. |
| 5 | **Collection totals** | Invested, current value, P&L, value-over-time chart, best/worst performers, per-set breakdown. |
| 6 | **Trip spend** | The date-range filter drives a persistent summary bar — *cards bought, total spent, current value, P&L* for the window. Presets: *Japan trip*, *this month*, *this year*, *all time*. |

### 8.2 Wishlists

| # | Feature | Who | Detail |
|---|---|---|---|
| 7 | **Own list** | friend, read-only | One list. Wanted cards show target price beside live `avg30` with an *under / over target* marker. Bought cards sit inline, greyed, badged `✓ bought €287,60`. |
| 8 | **Balance** | friend, read-only | Running **total owed** at the top; every purchase and every settlement itemised below it. No surprises, no need to ask. |
| 9 | **Combined shopping view** | admin | **Every wanted card across all three lists on one flat page**, owner badge per row, sorted by priority then set. Filters: owner, set, under-target-only, priority. Built for walking a shop without switching tabs. |
| 10 | **Manage any list** | admin | Add, edit, delete, reprioritise items on my list and both friends' lists. |
| 11 | **Mark bought** | admin | One tap → price in ¥ or € → FX applied → *my* item moves to the collection; a *friend's* item flips to `bought` in place and lands in their balance. |
| 12 | **Settlements** | admin | Record a repayment against a friend's balance. |

### 8.3 A card the catalog is behind on

TCGdex carries a Japanese set in two stages, and the gap between them is months. Four
cases, and what each one does:

| The catalog has | Picture | Prices |
|---|---|---|
| 1. Japanese entry, with artwork | its own | polled daily |
| 2. Japanese entry, no artwork yet | English twin's, if the numbering matches; otherwise none until the daily job finds it | **polled daily** — the Japanese entry is what was found, so the price is the right one |
| 3. No Japanese entry, English twin exists | English twin's | **not polled** — the English card is a different Cardmarket product, so a reading would be wrong. Starts when the Japanese set appears |
| 4. Neither | a photograph | not polled |

Case 2 is not the exception it sounds like: every card in M2a, M4, M5, M6 and SV11W has
Cardmarket prices and no picture at all. Case 3 is what happens on release day.

Both cases correct themselves without anyone doing anything. Case 3's card is pending, so
`scripts/resolve-pending.mjs` promotes it and pricing begins. Case 2's card is already
resolved and would never be revisited, so `public/data/artwork.json` handles it: the
price job already fetches every watched card daily, and it now records where each card's
picture is. `picture()` prefers that over whatever was stored, so artwork appears the day
TCGdex uploads it — no vault write, nothing to remember.

**The numbering does not carry across, not even for a simultaneous worldwide release.**
Assumed at first, and wrong: Cardmarket lists the Japanese Moltres as `m6a 105` and
`m6a 006`, where the English set has its two Moltres at `011` and `130`. No offset, no
pattern. A pairing therefore supplies a **name and a picture, never a number**. A card
added from a stand-in asks for the number printed on it, because only the card knows;
a wanted card, which nobody is holding, is stored without one and stays out of the retry
queue. A wrong match is worse than no match — it would attach another card's price
silently, the day the set is published.

### 8.4 Cardmarket's averages move weekly, not daily — settled 2026-09-23

**This section was wrong from 20 to 23 September and the correction is the point of it.**
The averages are not frozen and TCGdex is not at fault: Cardmarket recomputes them about
once a week, and everything below was three days of midweek readings mistaken for a dead
field.

Five consecutive snapshots, catalogue readings only:

| boundary | cards | avg1 | avg7 | avg30 | trend | low |
|---|---|---|---|---|---|---|
| 19→20 Sep | 43 | 0 | 0 | 0 | 29 | 15 |
| **20→21 Sep** | 60 | **58** | **59** | **59** | 50 | 13 |
| 21→22 Sep | 72 | 0 | 0 | 0 | 51 | 18 |
| 22→23 Sep | 72 | 0 | 0 | 0 | 46 | 10 |

One boundary moved, and it moved properly: median 2.9%, largest −16.1% (`M6-088`
16.43 → 13.78). The change arrived in data stamped **Sunday 20 September**. TCGdex's own
`updated` stamp advanced every single day throughout — 18th, 19th, 20th, 21st, 22nd — so
it was re-reading Cardmarket faithfully the whole time; the averages behind it simply had
not changed.

What that overturns:

- **Nothing to report upstream.** The issue the daily job opened on 21 September
  ("Cardmarket averages have stopped moving") was closed as a false alarm.
- **The detector was measuring the wrong thing.** Comparing one day against the day before
  meant it fired on every day that was not a Monday. It now asks whether the averages have
  moved across a window longer than one refresh cycle, and refuses to answer at all with
  less history than that — `scripts/lib/freeze.mjs`, seven tests.
- **So was the hand-reading queue**, which called three identical days "frozen" and so
  queued 72 of 73 cards. Same fix; the queue is now one card.
- **And the trend-gap rule was worse than useless.** It queued a card when `avg30` sat 8%
  or more from `trend`, on the reasoning that the laggard would be `avg30`. The median gap
  across the watchlist is 9.8%, so it fired on 42 of 72 — and on the three cards ever
  checked by hand against Cardmarket, the wide gap was **trend** being wrong: `M6-110`'s
  real thirty-day average was 388.36 where `avg30` said 436.50 (+12%) and `trend` said
  297.77 (−23%). It no longer queues anything; a gap over 25% is printed beside a card
  that is queued for another reason.
- **`avg30` stands as the basis.** It is refreshed weekly rather than continuously, which
  is a property of the measure, not a defect.

The prediction that follows, and is worth checking: the next move should appear in the
**28 September** snapshot. Two more boundaries settle whether the cadence is weekly or
merely irregular.

The original measurements are kept below, because they were correct as measurements — it
was the conclusion drawn from three days of them that was not.

#### What was measured on 20 September (conclusion superseded)

Measured 2026-09-20 on `S12a-212`, the same minute in both places:

| | TCGdex | Cardmarket | |
|---|---|---|---|
| avg30 | 109.69 | 104.46 | +5.0% |
| avg7 | 81.30 | 92.53 | −12.1% |
| avg1 | 84.00 | 93.00 | −9.7% |
| **low** | **65.00** | **65.00** | exact |
| **trend** | **75.17** | **75.17** | exact |

`low` and `trend` match to the cent. Only the three rolling averages disagree — and across
25 watched cards, between two refresh cycles, `low` changed on 11 and `trend` on 20 while
`avg30`, `avg7` and `avg1` changed on **none**. A one-day average cannot be identical on
twenty-five cards a day apart, so this is a dead field rather than a quiet market.

Three explanations were tested and rejected:

- **Wrong variant.** The card has one variant and the `-holo` fields on it are null, so the
  plain fields are the right ones to read.
- **Multi-server caching.** A TCGdex maintainer notes in
  [issue #2337](https://github.com/tcgdex/cards-database/issues/2337) that prices refresh
  once a day on a timer tied to server start, and that `eu` is served by three machines —
  which is why `updated` differs between identical requests. Twelve requests for one card
  returned four different timestamps and **identical values**, so the servers agree; the
  jitter explains the timestamp, not the discrepancy.
- **A short listing history.** The youngest set in the sample is 604 days old and the
  oldest 1752, so nothing here is inside its first 30 days.

No open TCGdex issue covers it. `updated` is TCGdex's own fetch time, not the age of the
numbers, so it cannot be used to detect this.

**What is in place:** `scripts/snapshot-prices.mjs` now compares each day against the last
and reports when the averages are unchanged on 95% of shared cards while `low`/`trend` are
not; the workflow opens one issue. The day is still recorded — a gap cannot be backfilled.

**Corrected 2026-09-20.** For a while the site answered a request for `avg30` with
`trend` wherever the catalog's average was the frozen one, on the reasoning that a live
figure beats a dead one. Measured against Cardmarket's real 30-day average, that was
wrong — the stale average is much the closer estimate:

| card | real avg30 | stale avg30 | trend |
|---|---|---|---|
| SV2a-201 | 397.08 | 399.08 (+0.5%) | 357.63 (−9.9%) |
| M6-110 | 388.36 | 436.50 (+12.4%) | 297.77 (−23.3%) |
| S12a-212 | 104.46 | 109.69 (+5.0%) | 75.17 (−28.0%) |

A stale reading of the right measure beats a live reading of a different one, and the
error in the stale average tracks how fast the card is moving rather than being unbounded.
So `avg30` means `avg30` again; the screen says when a figure came from the catalog and
may be behind; `trend` appears only when it is chosen.

**Decided:** keep pricing on `avg30`. `avg1` is not a substitute — it is a mean of one
day's completed sales, so it is zero-sample on a quiet card, and it is frozen in exactly
the same way, so switching would trade a stable wrong number for a noisy one. `trend` is
live and would work, but it is a different measure and would change the meaning of every
figure already recorded.

**What fills the gap:** `PRICES-BY-HAND.md`, a procedure for reading the figure off
Cardmarket in a browser on the days there is time for it. `npm run price:todo` says what
is outstanding and, critically, what was already read today; `npm run price:record` files
one reading into that day's snapshot as `cardmarket/manual`. It is not a schedule and
missing days costs nothing.

**Superseded note:** whether to keep pricing on `avg30`. `trend` is live and matched
Cardmarket exactly, and is Cardmarket's own smoothed estimate, so it is the better headline
while this lasts — but switching changes the meaning of every figure already recorded, so
it is the owner's call, not a silent fix.

Scraping the site for the averages is not an option for the daily job: Cloudflare serves a
challenge to non-browser clients, and `robots.txt` itself cannot be fetched. A real browser
loads the pages fine, which is what the hand-checked override path already exists for.

**Every other route to Cardmarket's own figures was checked and none is open free:**

| Route | Verdict |
|---|---|
| Official Cardmarket API | Closed. *"Currently, we are not accepting applications for access to the Cardmarket API."* |
| tcggo via RapidAPI | The Japanese catalog needs the ULTRA tier; the key on hand is BASIC (§4.5) |
| cardmarketapi.com | 10 requests a day free, paid above that |
| CardMarket API on RapidAPI | Published by **tcggopro** — the same vendor as the tcggo listing above, so the same tier wall |
| PokemonPriceTracker | Japanese cards, but **TCGplayer** prices: US market in dollars, not Cardmarket |
| Poketrace | Free tier is *"US market and raw-only access"* — Cardmarket is not in it |
| pokemontcg.io | Free and generous, but English sets only |

Checked 2026-09-20 and none of them is interesting. The two that looked closest fail on
the same point in different ways: the RapidAPI Cardmarket listing is tcggopro, already
rejected because the Japanese catalog sits behind ULTRA, and the ones with Japanese
coverage price against TCGplayer rather than Cardmarket. Nothing free gives Japanese
cards at Cardmarket prices.

The paid ones are all mirrors that scrape Cardmarket themselves, so they buy convenience
rather than a better source, and they break the rule that this costs nothing.

**`trend` is accurate. Settled 2026-09-20 against the website on three more cards:**

| card | TCGdex 18 Sep | TCGdex 19 Sep | website on 20 Sep |
|---|---|---|---|
| SV2a-201 | 390.85 | **357.63** | **357.63** |
| S12a-261 | 309.81 | 303.63 | 310.31 |
| SV2a-202 | 140.81 | 133.31 | 129.66 |

Charizard matches to the cent. The other two are 2.2% and 2.7% out because the website
was already showing the 20 September guide while TCGdex still held the 19th: Cardmarket
regenerates at about 02:00 UTC and TCGdex fetches at 22:54, so the chain is inherently one
guide behind. That is a known lag, not an error, and it is the same lag for every field.

**This also settles what is wrong with avg30.** On those same three cards, across those
same two guides and inside the same API response, `trend` moved every time and `avg30` did
not move at all. A lagged feed cannot explain that, because `trend` moves. Different
website scoping cannot explain it either, because `trend` matches. The only explanation
left is that TCGdex's ingestion of the average fields has stopped while the rest flows. It is Cardmarket's own smoothed
estimate, computed from completed sales, and it is what their product pages show as the
price. Pricing on it would cost nothing and need no hand-reading — the objection is that
it is a different measure from `avg30`, so every figure already recorded changes meaning.

#### Reversed 2026-10-05: the site values on `trend`

The weekly-cadence conclusion above made a prediction — the next refresh should land in
the **28 September** snapshot — and it is now falsified. The averages last moved in the
**21 September** file and have not moved since, on any card, for fourteen days. TCGdex's
own `updated` stamp advanced every one of those days and `trend` changed on 42 of 46
owned cards on 4 October, so the feed is being read and only the averages are dead.

The 20 September argument for keeping `avg30` was that the error in a stale average is
bounded by how fast the card moves. Measured again on 4 October against Cardmarket's live
product pages, on the four most valuable cards in the collection, that bound is gone — it
is set by how long the catalog has been dead, which is outside our control and only grows:

| card | real avg30 | ours (stale avg30) | | `trend` | |
|---|---|---|---|---|---|
| SV2a-201 | 373.34 | 397.08 | +6.4% | 332.49 | −10.9% |
| S12a-261 | 256.84 | 258.62 | +0.7% | 256.68 | −0.1% |
| SV1a-080 | 150.19 | 168.03 | +11.9% | 145.70 | −3.0% |
| SV1S-101 | 157.87 | 158.27 | +0.3% | 165.36 | +4.7% |
| **total** | **938.24** | **982.00** | **+4.7%** | **900.23** | **−4.1%** |

Accuracy is a draw: mean absolute error 4.8% against 4.7%, in opposite directions. So the
decision is not made on accuracy. It is made on the failure each one produces. A stale
average draws a flat line, and a flat line reads as a stable market rather than a broken
feed — which is the worst outcome available here. `trend` is live, so the chart tells the
truth about whether anything is happening, and its error does not accumulate.

**What it costs, stated rather than buried.** `trend` is a different measure, not a
fresher `avg30`: the median gap between them across the watchlist is 9.8%, the switch
moved the headline from €2,670.71 to €2,519.46 — −5.7% with no market behind it — and on
SV2a-201, the single most valuable card, trend sits 10.9% under the real 30-day average.
Every figure recorded before today was an `avg30`, so the series is redrawn on `trend`
throughout rather than spliced; the daily files have always carried all four fields, so
that needed no recomputation and the choice stays reversible from the chips.

**What is on screen.** The headline names its measure ("price trend"). Under the basis
chips, once the averages have stood still for longer than a refresh cycle, one line says
when they last moved and how long ago. That date is computed over every day on record by
`averagesLastMoved` in `scripts/lib/freeze.mjs` and published in `prices/index.json`.

**Why a new detector rather than the existing one.** `frozenVerdict` counts its window in
files, not days, and the five-day hole left by the 404 outage stretched the last eleven
files back to 19 September — so the window still contained the 21 September refresh, 1 of
43 cards read as unmoved, and it reported nothing while the feed had been dead a
fortnight. `averagesLastMoved` asks a question no gap can dodge: when did any card last
move. `frozenVerdict` is left in place for the daemon's issue report and is still
window-blind; see §12.

### 8.5 Sets the catalog has not published yet

TCGdex publishes the English side of a worldwide release first. Four days after the 30th
Anniversary launch it carried the English `30th` set complete with artwork for all 158
cards, and no Japanese `M6a` at all — so a card bought on release day could not be found
by name, by number, or at all.

`MIRRORED_SETS` in `src/personal/lib/tcgdex.ts` pairs the missing Japanese set with its
English twin. A hit from the twin is shown as a stand-in, labelled *awaiting the Japanese
catalog*, and saving one records a **pending** card under the Japanese set code and
number — never the English card id, because that is a different Cardmarket product and
would be priced wrong. `scripts/resolve-pending.mjs` fills it in when the set arrives.

Three things keep it from becoming debt: stand-ins sort below real results and are capped
at six unless the query names the set, so a plain search is unaffected; the row disables
itself once TCGdex has the Japanese set, so forgetting to prune the table costs nothing;
and the set is fetched once per session rather than per keystroke.

Other free catalogues were checked and rejected: `apitcg.com` needs an API key,
`api.pokemontcg.io` was unreachable and is English-only regardless.

### 8.6 What read-only friends cost

Every wishlist change comes through me: they message me a card, I add it with the same
picker I use for my own (feature 10). Accepted as a manual step — no importer, no paste
format, no public search page. If it ever becomes tedious, a bulk importer is ~50 lines
and can be added then.

---

## 9. Mobile — designed for a Galaxy S10 in a shop

The S10 is **360 × 760 CSS px**. That is the design target, not an afterthought.

- **No tables on mobile.** The collection is a list of cards — thumbnail, name, paid,
  current value, P&L delta. Tables appear at ≥ 768 px.
- **Shopping mode is the phone's primary view.** Large rows, 44 px minimum touch targets,
  target price and market price side by side, owner badge, one prominent *Bought* button.
  No hover-only affordances anywhere.
- **Thumb-reachable actions** in a bottom bar, not a top-right corner.
- **Filters in a bottom sheet**, with active filters as removable chips.
- **Works offline.** Data cached in IndexedDB; the app opens and is fully usable with no
  signal; writes queue and flush on reconnect behind an explicit *N unsynced* badge.
  Japanese shop basements have no signal.
- **Currency entry defaults to ¥** while the trip date range is active.
- **Charts are touch-first** — tap for a readout, no hover tooltips, collapse to
  sparklines below 400 px.
- Thumbnails lazy-loaded from `assets.tcgdex.net`; full art only on the detail view.
- Friends' read-only view is the same layout minus every edit affordance — not a
  disabled-looking version of the admin UI.

---

## 10. Migration

### 10.1 The 3 unmatched cards — all resolved, no photos needed

**`CLK` #1 Squirtle.** Cardmarket lists it as *Squirtle (CLK 001)* in "Pokémon Card Game
Classic: Blastoise & Suicune ex Deck" — **avg30 €19,53** against the ¥650 (€4,01) paid.
Your `CLK` code came straight from Cardmarket. TCGdex has no Classic-deck sets in any
language → `catalog-overrides.json`, price refreshed by hand, `source: manual`.

**The two "Expansion Pack" cards — solved.**

> **1996 Japanese cards print the National Pokédex number, not a collector number.** Your
> Charmander reads **No.004** because Charmander is dex #4. It is the 14th card in the set.

| Your row | Real card | localId | dexId |
|---|---|---|---|
| Bulbasaur #1 | `PMCG1-001` フシギダネ | 001 | **1** ✔ |
| Charmander #4 | `PMCG1-014` ヒトカゲ | **014** | **4** ✔ |
| *(control)* | `PMCG1-004` ビードル | 004 | 13 — Weedle, not yours |

Both from 拡張パック (1996-10-20). TCGdex carries no Cardmarket prices for this set →
manual overrides. Cardmarket has them under expansion "Expansion Pack" (from €0,34 and
€0,50) and **does not number that set at all**, which is why no lookup could have
matched. This is also where the NM caveat in §4.3 matters most.

### 10.2 Settled inputs

- **FX**: `0,006169` figures kept verbatim, `fxSource: "user-recorded"`.
- **Purchase dates**: existing cards get the bootstrap date, flagged
  `dateIsBootstrap: true` so charts never imply unmeasured history.
- **Condition**: all NM.
- **Bio**: AI Tech Lead / AI Inference Engineer.

### 10.3 Other sheet defects

Name drift between tabs and `Set Id = "-"` on two rows both disappear once `cardId` is the
key. The `Market Values` tab (`—` everywhere, `#ERROR!` total) is replaced.

### 10.4 Japanese ↔ English names

From **PokéAPI** `/pokemon-species/{id}` (`ja-Hrkt` + `en`, verified リザードン ↔
Charizard) plus a suffix map (`ex / V / VSTAR / VMAX / …`). Generated at build time into a
static lookup, never fetched at runtime.

---

## 11. Phases

### Phase 1 — Repo reset  ✅ **complete**
- [x] Archive Angular app on branch `legacy-angular`
- [x] Strip `src/`, `angular.json`, `karma.conf.js`, `package-lock.json`, `docs/`
- [x] Scaffold Astro 5.18, wire `deploy.yml` to Pages
- [x] Port `resources/me.json` → `src/data/profile.json`; transcripts to `public/resources/`
- [x] Switch Pages `build_type` from `legacy` to `workflow`
- [x] Hello-world deploy green — run 35459651204, https://valegian.github.io/ HTTP 200

### Phase 2 — Design system + public sections  ✅ **complete**
- [x] Type/spacing/colour tokens, light + dark, 360 px-first
- [x] Layout + navigation
- [x] Front page: bio + liteinfer / variantGPT / SpecForge
- [x] Projects section
- [x] University section, recomposed
- [x] 360 px verified with zero horizontal overflow on all three pages; AA contrast on
      both themes; zero client JavaScript shipped

### Phase 3 — Data layer  ✅ **complete**
- [x] Schemas + CI validation: collection, overrides, watchlist
- [x] `migrate-sheet.mjs`: 46 cards, FX verbatim, bootstrap dates, condition NM
- [x] `catalog-overrides.json`: CLK Squirtle, PMCG1-001, PMCG1-014
- [x] `pending` state modelled end to end, with schema tests both ways
- [x] `build-watchlist.mjs` → public `watchlist.json`, 43 cards
- [x] JA↔EN name table generated from PokéAPI, translates 45/45
- [x] Totals reconcile to €1218,97
- [x] Wishlist schema, and `validate.mjs` checks the decrypted working copies

### Phase 4 — Price pipeline  ✅ **built**
- [x] `snapshot-prices.mjs` — TCGdex, variant-aware → `latest.json` + `daily/<date>.json`
- [x] `resolve-pending.mjs` — retry, publish the answer, open an issue
- [x] `prices.yml` daily cron at 06:20 UTC, commit only on change; verified end to end
- [x] Liveness alerting: one reusable issue on failure, not one per day
- [x] `build-watchlist.mjs` also emits `pending.json`
- [x] **Calibration automated** — `scripts/calibrate.mjs` runs in the daily job and
      answers the `avg7`/`avg1` question from the snapshots themselves. No manual week.
- [x] Staleness banner in the UI — done in Phase 6
- [x] ~~Frankfurter FX cache~~ — **dropped.** The rate is looked up once when a card is
      added and frozen into the purchase record, so there is nothing to cache. A daily
      rates file would have been a rewritten file earning its keep for nobody.

### Phase 5 — Crypto + write path  ✅ **built**
- [x] WebCrypto module: PBKDF2 → AES-GCM wrap/unwrap, keyring
- [x] `encrypt-personal.mjs` — plaintext under `.local/` → `.enc` under `public/data/`
- [x] Unlock screen; roles resolved purely by which file a password opens
- [x] Batched commit client (Git Data API, one commit per save, never forces a ref)
- [x] `scripts/admin-commit.mjs` — laptop break-glass, refuses to run if `.local/` is staged
- [x] Tests: 24 checks, including that a friend password opens exactly one file
- [x] PAT unlock UI, offline queue, unpublished-count badge, *Forget token* — done in
      Phase 6 (rev 17)

### Phase 6 — Personal area UI  ◐ **read side done, write side next**
- [x] Collection tab: list, filters, sort, detail, totals
- [x] Trip-spend date-range summary (the date filter drives the figures)
- [x] Wishlists: per-list view, combined shopping view, target vs market
- [x] Friend read-only view + balance + settlements
- [x] Mobile verified at a true 360 px viewport
- [x] Add and delete cards, TCGdex picker, pending path
- [x] PAT unlock, offline queue, batched commits, unpublished-count badge, Forget token
- [x] Mark bought, both behaviours
- [x] Staleness banner
- [x] Editing a **wishlist** item in place
- [x] Editing a **collection** card in place
- [x] Photo upload for pending cards
- [x] Value-over-time charts, for the collection and per card

### Phase 7 — Hardening  ✅ **complete**
- [x] `scripts/audit.mjs` — decrypt-and-diff history
- [x] 30 unit tests: P&L, totals, filters, sorting, ledger balance,
      wishlist→collection transition, **friend items never entering collection totals**,
      key stability, watchlist privacy
- [x] README: add a card, recover, rotate the PAT, change a password
- [x] Spreadsheet archived — **to `.local/archive/`, not `data/archive/`**: it holds
      purchase prices, and the append-only rule applies to it too
- [x] CI runs schema, encryption and unit tests on every push
- [ ] Integration test against recorded TCGdex fixtures — the live calls are covered by
      the pipeline running daily; deferred as low value

---

## 12. Still open

1. **Bio copy** — a few lines for the front page. Deferred by you; needed in Phase 2.
2. *(optional)* Strengthen `cvalgian` with a random suffix (§7.3). Recommended, not a
   blocker.
3. *(optional, later)* JustTCG as a clearly-separate TCGplayer/USD series. Default: no.
4. **Public watchlist, or encrypted with an Actions secret?** It lists which cards are in
   the collection, nothing more. Default: leave it public (§13 rev 13).
5. **Recording a sale.** There is no "sold" today — only Remove, which deletes the card and
   the gain with it. Needs a decision on whether a sold card stays visible and what it does
   to the totals (§13 rev 34).
6. **Nine Cardmarket expansion slugs still unconfirmed** — SV3a, SV4a, SV5K, SV5M, SV6,
   SV7a, SV8, SV8a, SV9. Their links are built the same way as the fifteen that were
   confirmed, so they are very likely right, but they have not been opened. `npm run
   links:check` lists them; one page load each finishes it (§13 rev 36).
7. **`frozenVerdict` is still window-blind.** It counts its window in files rather than
   days, so a gap in the history stretches it and it can miss a freeze — which is exactly
   what happened on 4 October (§8.4). The screen no longer depends on it: the staleness
   date comes from `averagesLastMoved`, which a gap cannot fool. What is left is the
   daemon's issue report, which can still stay quiet through an outage. Fixing it means
   windowing by date and refusing to answer with too few readings inside it.
8. **When the catalog's averages come back, revisit the basis.** The 5 October switch to
   `trend` (§8.4) was made because the averages had been dead a fortnight, not because
   `trend` is the better measure — on accuracy the two were level. If `prices/index.json`
   starts reporting a recent `averagesLastMoved` again, `avg30` deserves another hearing.

---

## 13. Progress log

### 2026-12-23 — rev 75 (Lara Mini is in vLLM) ✅

- vLLM merged Lara Mini (#67978): the open-source row and the Selected work row say it
  is in Transformers and vLLM; SGLang and TensorRT-LLM stay in review.

### 2026-12-23 — rev 74 (open source is a selection) ✅

- **"Open source" is now "Selected open-source work"**, which says these are highlights,
  as "Selected work" does, and ends with a "More on GitHub" link to the profile.
  `RuledIndex` takes an optional `more` link for that. No list or count of the rest: a
  GitHub search for my pull requests currently misses two of them (Transformers #50819
  and vLLM #67978), and the recap of rev 68 repeated the highlights. The profile README
  takes the same heading, without the link: it is the GitHub page itself.

### 2026-12-23 — rev 73 (DFlash2 among the draft models) ✅

- The speculative-decoding row lists DFlash2 with Medusa, EAGLE-3 and DSpark. It is
  trained but not in production, so the row says that the first three went to production.
- Quantization says how the models get there: the bio and the 4-bit row name
  quantization-aware training and distillation (QAT, QAD), to NVFP4 and INT4.

### 2026-12-23 — rev 72 (the figure opens the title) ✅

- **The figure is the first word of the title**, on the same line, bold in the accent,
  outside the link's underline: "**2.2×** faster Qwen4 speculative decoding". The column
  of rev 71 kept it apart from the words it qualifies, which read badly; it is gone, with
  its `data-metrics` flag and the `--size-metric` token. Rows are back to rev 70's grid.

### 2026-12-23 — rev 71 (a row can lead with its figure) ✅

- **A row's headline is the result, not the project.** `IndexRow` takes an optional
  `metric` ("3×", "2.2×"), set large in the accent and read on into the title ("3×" "lower
  peak-load p99 latency in production"). A section with any figure gives them a column of
  their own from 40rem, so they line up; at 360px the figure sits above its title. New
  token `--size-metric`.
- **Titles say what was achieved**; the project and its status move to the row's meta
  line ("vLLM · Merged"). Selected work leads with 3× (p99) and 2× (decoding); Open
  source with Lara Mini in Transformers v5.24.0, 2.2× (vLLM) and 1.9× (Speculators).
- `index.astro` types the sections from `IndexRow`'s props, so a row field is declared
  once. Verified at 360px and 1280px, light and dark: no horizontal overflow; zero client
  JavaScript still.

### 2026-12-23 — rev 70 (open source: vLLM NaN fix) ✅

- **New highlight: vLLM #75056 (merged).** GDN prefill left NaN in the KV-cache null
  block that sliding-window attention reads. Gains on the row: over 4× the draft
  acceptance for Qwen4 + DFlash2 (22% → 97% in our runs, 13% → 62% in vllm#76585), up to
  2.2× faster decoding (89 → 200 tok/s, measured in #76585), and Lara Mini without NaN on
  Ampere GPUs. Same bullet in the profile README.

### 2026-12-15 — rev 69 (open source: highlights only) ✅

- **The recap row is gone, and so is everything that kept it current**: the stats
  script, its schema and data file, its test, and the Open source workflow. Deploy again
  follows Prices only. The recap counted the highlighted pull requests too, so it
  repeated the rows above it.
- The section is the hand-picked highlights of rev 68, under the same rule: merged pull
  requests only, except Lara Mini, whose ports are listed while in review.

### 2026-12-15 — rev 68 (open source: highlights, then a recap that stays current) ✅

- **The Open source section is now a few hand-picked highlights and one recap row.** The
  highlights stay in `profile.json`. The recap ("3 merged pull requests in …", linking to
  the full list on GitHub) is `src/data/open-source.json`, which
  `npm run data:open-source` writes from GitHub's search API.
- **Only merged pull requests count**, in public projects that are neither mine nor
  Translated's. One merged into someone's fork does not count: it has not reached the
  project. Among the highlights, Lara Mini is the exception: its ports are listed while in
  review.
- **The Open source workflow refreshes the recap weekly** (Mondays 05:47 UTC) and commits
  only when it changes; Deploy follows it as it follows Prices. The profile README
  (ValeGian/ValeGian) copies the same `summary` an hour later, so the wording lives here
  only.
- Highlights now: Lara Mini model support (Transformers merged; vLLM, SGLang and
  TensorRT-LLM in review) and whole-matrix Muon in vLLM Speculators (#1556, merged).
  Dropped: the TensorRT-LLM and SGLang bug-report row and the vLLM EPLB issue, which are
  not merged pull requests.
- 2 tests, 149 passing.

### 2026-11-12 — rev 67 (a bought tile shows its target, not the market) ✅

- **A bought tile in grid view now shows the bought price, then `target €…` where
  `market €…` was.** The market price decides nothing once a card is bought; what it cost
  next to what it was wanted at is what is worth reading. The market price is still in
  the card's detail.
- Wanted tiles are unchanged: target, then market, because the market price is what a
  target is judged against in a shop.
- `tileFigures` now chooses both figures on a tile and replaces rev 65's
  `tileLeadFigure`. 4 tests, 147 passing.

### 2026-11-12 — rev 66 (code changes are tested on push) ✅

- **The Data workflow now also runs on `src/**`, `tests/**`, `package.json` and
  `package-lock.json`.** It already ran the unit tests, but only on pushes that touched
  data, scripts or schemas, and the Deploy workflow only builds. So a code-only push was
  never tested. The `history.test.ts` failure (rev 64) surfaced on a phone's data push
  instead, and from there it also stopped `npm run validate` running.
- A site-copy change now triggers a run too. That is about 20 seconds, which is cheaper
  than missing a broken test.

### 2026-11-12 — rev 65 (a bought tile shows what it cost) ✅

- **In grid view, a bought card's tile now leads with what it was bought for**, in the bold
  spot where a wanted card shows its target. The target stopped mattering once the card was
  bought; the price is what the friend pays back. The "bought" badge underneath labels it.
  A bought card with no purchase on record reads `paid —` rather than showing the target,
  which would be mistaken for the price paid.
- `tileLeadFigure` chooses between the two. The paid figure has its own `paid-price` class
  with the same style as `target-price`, so the markup does not call a price paid a target.
- List view is unchanged: it already shows `bought €…` on the row.
- 3 tests, 146 passing. Not checked in a browser, which needs the vault unlocked.

### 2026-11-12 — rev 64 (a chart's window ends at the last day on record) ✅

- **The Data workflow had failed on every browser update since the calendar passed
  mid-October.** The cause was the `history.test.ts` failure noted in rev 60. Because unit
  tests run before `npm run validate` in `data.yml`, **the data files pushed from the
  phone were not being validated**. That step runs again now.
- **The cause was in the code, not the fixture.** `withinRange` measured the 1M, 6M and
  1Y windows back from `Date.now()`, but `daysNeeded` measures 1W back from the last file
  on record. The two disagreed about when "now" is, and the test's September data fell
  out of the month window once a month had passed. The 6M and 1Y tests would have
  followed in March and August 2027.
- **Every range is now measured back from `index.lastDay`.** Today is only used when no
  day is on record. A series now depends only on the data it is drawn from. A gap in the
  price job no longer shortens the month chart either: it still shows a month of readings.
- **What this costs:** after a long outage, 1M shows the last month that has data, not
  an empty chart. The dates on the axis and the staleness line under the basis chips
  (rev 56) already show how old it is.
- Two tests: old history stays charted when measured from the last day, and today is
  used when there is no day on record. 143 passing, none failing. The three
  `market.test.ts` errors from `astro check` (rev 60) remain; CI does not run `astro check`.

### 2026-11-12 — rev 63 (a new price starts in euros) ✅

- **Add card and Bought now start in EUR, not JPY.** This reverses the "yen by default:
  these are bought in Japan" choice. Yen is still one tap away in the select.
- **One constant, `DEFAULT_CURRENCY` in `types.ts`.** The two forms each had their own
  `'JPY'`. They now share one value, so they cannot disagree about what a blank price is
  in. The Bought form's starting state is now `blankBuy`, which mirrors add-card's
  `blankFields`.
- **EUR is listed first** in every currency select (add card, Bought / Change price, the
  collection edit form). Change price and Edit still open in whatever currency the
  purchase was recorded in.
- `parseAmount` already reads a euro decimal written either way (`12,50` and `12.50` are
  both 12.5), so nothing there had to change.
- 3 tests in `default-currency.test.ts`, 140 passing. Same single `history.test.ts`
  failure as rev 60.

### 2026-11-12 — rev 62 (a bought card can come off a friend's list) ✅

- **Bought rows and tiles on a friend's list now have Remove**, beside Change price. For
  a card returned, or marked bought by mistake. Before this, the only way to undo a
  purchase was editing `.local/` on a laptop.
- **What they owe follows with nothing else to update.** The balance is summed from the
  bought cards on the list (§6.2), so removing one takes its cost out of "Owes me" on the
  same save.
- **The armed button names the amount**: `Remove? −€6.72`, with a title saying who will
  owe that much less. A wanted card still just asks `Remove?`. `removalLabels` decides
  which.
- **Settlements are not touched.** Money handed over stays handed over. If it now exceeds
  what was bought, "Owes me" goes negative, which is the truth: that much is owed back.
- **`deleteWish` now refuses an unknown card or list** instead of saving a file with
  nothing changed. A missing list used to throw a bare `TypeError`.
- The buttons only appear for the admin with write access (`canEdit`), like Change price.
- 5 tests, 137 passing. The one failure is still `history.test.ts` from rev 60, and
  `astro check` still reports only the three `market.test.ts` errors from rev 60.
- Not checked in a browser: that needs the vault unlocked.

### 2026-11-11 — rev 61 (Ditto's picture moved) ✅

- **`M6a-121` lost its picture.** The PriceCharting image from rev 50 (`corrpd2i5xhfosaz4kvo`)
  now returns 404, because PriceCharting replaced the product's image under a new id
  (`vdq6grhrhk4om22t`). The new one was read off the product page in a real browser
  (curl still gets 403) and checked by eye: メタモン, HP 70, **M6a 121/103 AR**, 30th stamp,
  illus. Ounishi.
- Neither better source has it yet: TCGdex `image` is null and the derived path is a 404.
  The publisher's database lists only Ditto 093/103 for M6a.
- **A PriceCharting link can rot without warning**, and the only symptom is an empty
  frame. All 133 `artwork.json` links were checked and return 200 today. `M6a-114` is the
  only other PriceCharting entry.

### 2026-11-11 — rev 60 (correcting what a bought card cost) ✅

- **A card bought for a friend can have its price corrected.** Bought rows and tiles on a
  friend's list now have a **Change price** button. It opens the same form as **Bought**,
  filled in with the price on record, and saving changes what that friend owes. Before
  this, a price typed wrong in a shop could only be fixed by editing `.local/` on a laptop.
  My own bought cards already had this, through **Edit** on the collection card.
- **One rule for when a rate is fetched**, now shared by both forms (`revisePurchase` in
  `fx.ts`). Change only the amount and the rate on record is kept. Change the currency or
  the date and that day's rate is fetched. The date of a friend's card is not editable, so
  a new currency there is priced on the day it was bought, not today.
- **A behaviour change on the collection side.** Changing only the amount used to fetch
  the rate again. The result is the same for a Frankfurter rate, but a rate written down
  at the time (`user-recorded`) was replaced. It is kept now, and a typo can be fixed
  offline.
- Building a purchase was copied in three places (add card, mark bought, edit card). It is
  now `purchaseAt`.
- `reviseBoughtPrice` refuses a card that has not been bought. A wanted card with a
  purchase would count towards what its owner owes before anyone had bought it.
- 16 new tests. Two failures were already there and are not from this change:
  `history.test.ts` "each range reads the resolution it was defined with" has a fixed
  September fixture against a `1m` window measured from today, so it started failing when
  the calendar moved on. `tests/market.test.ts` lines 115/123/131 fail `astro check`
  because the `assert.ok` message is `string | undefined`.
- **Not handled:** if the rate lookup fails (offline, with a new currency), the form does
  nothing and says nothing. **Bought** has always behaved this way.

### 2026-10-14 — rev 59 (three pictures, one of them a different card) ✅

- **`M1S-088`, `SV11B-104` and `M2a-239` showed a wrong picture or none.** TCGdex lists all
  three with a null `image`, so `picture()` fell through to the derived asset path. For
  `M2a` and `SV11B` that path is a 404, hence the empty frame. **For `M1S` it is worse:
  `ja/M/M1S/088` is served, and it is card 084/063 — アセロラのいたずら SR, not メガラティアス
  ex.** TCGdex has the file under the wrong number, so a 200 from a derived path proves
  nothing about which card it is.
- All three now come from the publisher's database, in `artwork.json`, each matched by the
  number and rarity on its detail page and then checked by eye: `048474` is 088/063 SAR,
  `049999` is 239/193 SAR, `047928` is 104/086 AR. Each name has 3–25 printings, so the
  name alone identified none of them.
- **Open risk:** the daily job lets a TCGdex `image` overwrite an `artwork.json` entry. If
  TCGdex fills `M1S-088` with the same mislabeled file, the wrong card comes back. Worth
  checking after `M1S` gets its scans.
- `M2a-245` is watched and has no TCGdex artwork either (null `image`, derived path 404).
  It may be covered by a stored `imageBase`; not checked, as that needs the vault open.

### 2026-10-05 — rev 58 (Mercari, and a picture that belongs to the card) ✅

- **Mercari under every card**, beside Cardmarket and PriceCharting. Always a search and
  labelled as one: Mercari lists sellers, not products, so there is no page per card to
  harvest. The query is the set code and the collector number, lowercase — what is printed
  on the card and what a Japanese seller types in a title. It needs no `market.json` entry,
  so a card still waiting on TCGdex gets this link when it gets no other. Verified against
  the live site: `m6a 124` returns the right card, ¥999–¥6,000.
- **It is also the only one of the three that prices the Japanese market.** Cardmarket and
  PriceCharting are both European references; this is what the card actually sells for
  where it is bought, which is the figure a target should be sanity-checked against.
- **Fixed a latent `NaN`.** The Cardmarket search term was `String(Number(number))`, which
  turns a collector number that is not a numeral into the literal `"NaN"` — `neo4-DL`
  (Dark Espeon) is one. It never showed because that card's exact link had been harvested
  by hand. `searchNumber` strips the padding without the arithmetic, and is shared with
  the Mercari query.
- **Scraggy and Fuecoco ex had no picture on Lotad's list while they had one on mine**, and
  the reason is the design rather than the data: the English stand-in lived on the wishlist
  *item* as `imageBase`, so the picture belonged to whoever added the card. Added later
  through search, the same card came with nothing. `artwork.json` is keyed by card, so a
  picture written there is every list's picture.
- **`npm run artwork:borrow`** fills it for the 53 watched M6a cards that had no entry,
  taking the English 30th Celebration scans. Nothing is extrapolated: only the pairs
  hand-verified in `set-map-30th.json` are used — the offset is 6, then 25, 24 and 23 — and
  each pair is checked against the English set's own card name before its image is taken,
  so a renumbering stops it rather than silently mispairing. All 53 passed; no skips.
- Borrowing is temporary by construction: `snapshot-prices.mjs` rebuilds artwork.json as
  `{ ...previous, ...fetched }`, so the day TCGdex scans the Japanese card its own image
  replaces the borrowed one with nothing to remember.
- Five tests on the Mercari links, including the `NaN` case and the catalog-less card.
  117 passing.
- **The catalog's averages moved again on 5 October**, after fourteen days still. The
  staleness line is gone from the screen on its own, which is what it was built to do.
  §12.8 — whether `avg30` should take the default back — is now a live question rather
  than a hypothetical.

### 2026-10-05 — rev 57 (ask them first, marked on the card) ✅

- **A friend's wanted card can carry a `contact` marker**, meaning: ask them before buying
  this one. It is set from the edit form — a single tick, "Ask Tommy before buying" — and
  read as a solid pill beside the priority tag, in the list, on the grid tile and in the
  card detail next to the person who wants it.
- **Solid where the priority tags are outlined.** The others are properties of the card to
  be weighed up; this one is an instruction, and it has to survive being glanced at in a
  shop with a card in the other hand. It borrows the accent already in use rather than
  introducing a colour, so nothing else on the screen had to get louder to compete.
- **Three conditions, two of them the point.** The marker never appears on my own list,
  because there is nobody to ask, and it disappears once the card is bought, because the
  question has been answered — leaving it there would have me ringing someone about a card
  already in the binder. `shouldShowContact` is exported and tested for exactly that.
- **Absent rather than false.** Unticking removes the field instead of writing `false`, so
  a hundred and fifty-six cards do not each carry a flag nobody set.
- `OWN_LIST` now names which list is mine, in `types.ts`. It was the string `'valerio'` in
  two places that both meant "this one is not a friend's", and the new rule would have made
  it three.
- Four tests, 112 passing. `shouldContactOwner` added to `schemas/wishlist.schema.json`,
  which is `additionalProperties: false`, so this was not optional.

### 2026-10-05 — rev 56 (the collection is valued on `trend`) ⚠️

- **The site now values and charts on `trend` by default, not `avg30`.** This reverses
  rev 30's decision, and the reasoning — both measurements, and what they do and do not
  settle — is in §8.4 under "Reversed 2026-10-05". The short version: the catalog's
  averages have not moved since 21 September, measured against Cardmarket on the four
  most valuable cards the two bases are now equally wrong in opposite directions (+4.7%
  against −4.1%), so the tie is broken on failure mode rather than accuracy. A dead field
  draws a flat line and a flat line reads as a stable market.
- **The headline moved €2,670.71 → €2,519.46 on the switch alone.** No market behind it.
  Recorded here so a later reader does not mistake it for a crash.
- **One constant, not four defaults.** `DEFAULT_BASIS` in `money.ts` is what `quote`,
  `marketValue`, `value`, `cardSeries` and `holdingsSeries` all take. The previous
  arrangement repeated `'avg30'` at each signature, which is how a decision becomes a
  parameter nobody owns.
- **The screen says which measure it used.** The collection headline carries the measure's
  name under it, and names it only when every priced card agrees — a mixed total is not
  called by the name of its commonest field.
- **A staleness line that a gap cannot hide.** `averagesLastMoved` walks every day on
  record and answers when any card's averages last changed; `build-history.mjs` publishes
  it in `prices/index.json` and the personal area prints it under the basis chips once it
  is older than a refresh cycle. Today it reads **21 September**.
  This was written because `frozenVerdict` missed the freeze entirely: its window is
  counted in files, and the five-day hole from the 404 outage stretched it back far enough
  to still contain a refresh. That detector is still blind in the same way — §12.7.
- Ten tests added (five on the default basis and the measure names, five on
  `averagesLastMoved` including the gap case and the hand-read case). 108 passing.
- **What this costs:** `trend` is a different measure, not a fresher average. Median gap
  to `avg30` across the watchlist is 9.8%, and on SV2a-201 it sits 10.9% below the real
  30-day average. `avg30` is still collected, still one tap away on the chips, and §12.8
  says to revisit the default if the catalog ever starts refreshing it again.

### 2026-10-04 — rev 55 (a 404 from TCGdex gets one second chance) ✅

Following rev 54: the daily job now asks again when TCGdex answers 404, once, after
1.2 seconds. A 404 is normally an answer and asking twice is waste — but TCGdex's `eu`
is several machines that do not all carry a new set at the same moment, which is what
cost five days of history, so here it is worth doubting exactly once.

Twice is the whole budget. Without a cap every run would pay the delay for every card
that genuinely does not exist, for ever. Any other 4xx is still taken at its word on the
first answer.

Three tests: a 404 followed by a 200 recovers in two requests, a permanent 404 gives up
after two rather than five, and a 400 costs one.

Note the deliberate difference from the browser's `cardDetail`, which does **not** retry a
404: there the id came from a person who may have typed a card that does not exist, while
here it came from the watchlist, so the card is known to exist and a 404 is more likely to
be the catalog than the truth.

### 2026-10-04 — rev 54 (six days of prices lost to a guard doing its job) 🔴→✅

**The daily job has failed every day since 29 September.** It ran each morning, said

    Only 78 of 146 watched cards priced. Refusing to write a partial day.

and wrote nothing. Six days of history are gone and cannot be recovered — TCGdex serves
only today. It did report itself: issue #2, commented on daily. Nobody was reading issues.

**The cause is that TCGdex's servers disagree about whether M6a exists.** It was published
on 28 September; from the 29th, every M6a card returns **404 to GitHub's runners** while
the same request from this laptop returns 200 — twenty-six consecutive 200s here against
sixty-eight 404s in CI on the same morning. §8.4 already recorded that `eu` is served by
three machines; this is the same split, with a new set on some of them and not others.

Nothing was wrong with the other seventy-eight cards, and refusing the day threw those
away too. **The guard no longer vetoes.** A thin day is written with whatever was read —
which is exactly what a daily file expresses, a card that could not be read being simply
absent — and `latest.json` carries the rest forward at their old timestamps. The shortfall
writes `.partial-day.md`, and a new workflow step opens or comments on an issue. Only a
total failure, nothing priced at all, still refuses: an empty file records nothing.

The lesson is about the guard, not the catalog: it was built to stop a corrupt day being
written, and instead it stopped six good-enough days from being written at all. A rule
that refuses data should be surer that refusing costs less than accepting.

Two things asked for while this was being traced:

- **Grid is the default view.** The picture is what matches a card to the one in the rack.
- **The target price now leads.** It was the grey one and the market price was at full
  strength and unlabelled, so the eye landed on the figure that is not the decision. The
  target is ink and semibold, the market price muted, smaller and named — "€5.00  market
  €10.29". Weight and colour only; nothing boxed.

### 2026-10-04 — rev 53 (a tab per person, instead of every list at once) ✅

The wishlists had a pair of chips reading "One shopping list" and "By person", and *By
person* stacked all three lists on one page: three names, three budgets and a hundred and
fifty rows to scroll past to reach the third. They are tabs now — **Everyone · Valerio ·
Tommy · Lotad** — in a second strip below Collection and Wishlists, smaller and with a
lighter rule, because the strip above chooses what you are looking at and this only
chooses whose.

The combined list keeps its place as the first tab: walking a shop with every wanted card
on one page is what it is for, and it is still the default. Which tab is open is
remembered for the session like the sort and the view, and opening a different list closes
any card detail belonging to the one being left.

**Three uses of `--space-5`, a token that does not exist.** An undefined custom property
makes the whole declaration invalid, so the new tab strip rendered as
"EveryoneValerioTommyLotad" with no gap at all — caught by looking at the page rather than
by any check, since it is valid CSS referring to a name nobody defined. The other two were
mine from earlier revisions: `.market-links` has had **no top margin since rev 36**, and a
button's padding only worked because it carried a fallback. The scale runs 1, 2, 3, 4, 6,
8, 12, 16, 24 — there is no 5.

### 2026-09-30 — rev 52 (what each list would cost at the prices it wants) ✅

Every wishlist now carries **Budget at target**: the sum of the target prices of the cards
still wanted on it. Valerio €1,227.00 over 84 cards, Tommy €792.00 over 19, Lotad €1,605.00
over 53, and €3,624.00 across the combined view — which is the sum of the three, because a
card two people want is two cards to buy and appears twice in that view.

Three decisions worth stating:

- **Targets, not market prices.** A target is the only figure on a wanted card that is a
  decision rather than an observation, so it is the one that answers "what am I setting
  aside". The market value is already on every row beside it.
- **A card wanted at any price is counted apart, never as zero.** The line reads "19 cards"
  or "17 cards, 2 at any price". Treating an open target as free would understate a budget
  by exactly the cards most likely to be expensive.
- **It follows the filter.** Filtering to high priority gives the high-priority budget —
  €15.00 of Valerio's €1,227.00. A figure that ignored the control directly above it would
  be read as belonging to the list below it. The parts add back: 1,212 + 15 = 1,227.

A bought card is no longer something to pay for and drops out. Five tests cover the
arithmetic, including that 0.1 + 0.2 does not reach the screen as 0.30000000000000004.

### 2026-09-30 — rev 51 (every card has a picture; Dark Espeon, which no catalog has) ✅

**Seventeen cards had no picture and now none do** — nothing on either list or in the
collection is blank. Each was identified by the number printed on the card itself, never
by name alone, because every one of them shares its name with another card in the same
set:

- **Nine from the publisher's own database**, whose page states "141 / 103", "188 / 184"
  and so on: M6a 141/142/165, S8b 188/189/193/195/210, M1L 068/088, SV5M 073/074.
- **Five from PriceCharting** — M6a 127/129/131/132/133 — which sit in the 104–137 block
  the publisher has still not posted. Each confirmed by its page title.

Two things worth recording. The id-in-step rule holds only inside a block: `050718` is
card 141 and `050719` is 142, but `050742` is card **101**, not 165. Every id was checked
rather than extrapolated. And **PriceCharting is behind Cloudflare now** — 403 to curl even
on a product page, where a week ago it served plain HTML. The links resolver can no longer
run unattended; the browser still works, at a human pace.

**Dark Espeon is on Tommy's list at €145.** It could not be found in the search because it
is not in the catalog: TCGdex's Japanese `neo4` is machine-translated from the English set
— its cards read *軽いサンフロラ*, *暗いforretress*, and one is still called *Pineco* — and
it contains no Dark Espeon at all. Cardmarket has the Japanese print, in an expansion it
tracks **without collector numbers**: the product title is literally `Dark Espeon ()`.

So it is a catalog override, like the 1996 cards: id `neo4-DL` after Cardmarket's own slug
rather than a number that does not exist, artwork borrowed from the English print — the
same illustration with translated text — and the price transcribed from the page. **avg30
€194.15**, avg7 €249.41, avg1 €249.95, trend €289.62, from €80. A €145 target is well under
the thirty-day average, which is the point of a target.

The override price schema kept only `avg30`, `trend` and `low`, from before rev 37 decided
every figure was worth keeping. A hand reading sees all of them and they cannot be
recovered later, so it now accepts `avg7`, `avg1` and `avg` too.

**"No. 196" is Espeon's Pokédex number**, which Neo-era Japanese cards print on the face —
the same way the Nidorina card read "No.030". It is not a collector number, and that is
recorded in the item's notes so it is not mistaken for one later.

### 2026-09-28 — rev 50 (the last two pictures, from a source that serves them openly) ✅

`M6a-114` and `M6a-121` have their artwork. Not from Cardmarket, whose image host answers
403 to anything off their own site — that is a deliberate measure and copying a protected
scan into a public repository is not the answer to it. **PriceCharting serves its images
openly**, from Google Cloud Storage, 200 with our own referer and nothing to work around,
and we already hold verified deep links to both cards from rev 45.

Both were checked by eye against the card itself before being used, not merely by which
page they came from: the first reads **M6a 114/103 AR**, ニドリーナ, HP 90, illus. Taiga
Kasai; the second **M6a 121/103 AR**, メタモン, HP 70, illus. Ounishi — each with the 30th
anniversary Pikachu stamp. Right cards, right rarity, right set.

They live in `artwork.json`, which is the correct home for exactly this: the daily job
merges rather than replaces it and only overwrites a card when it finds a scan of its own,
so these stand until TCGdex publishes M6a and step aside the moment it does. `picture()`
now accepts a finished file there as well as an asset base, the same distinction
`imageBase` has always made.

That leaves `S8b-193` as the only card on either list with no picture anywhere.

### 2026-09-28 — rev 49 (a picture you choose, for the cards no catalog has scanned) ✅

The wishlist edit form now takes a picture, the way the collection's add form always has.
It exists because two cards proved there is no other route: `M6a-114` and `M6a-121` are
illustration rares in a set TCGdex published without scanning any of its 176 cards, the
English printing has those species only as commons — a different artwork entirely — and
the publisher's own database has not posted the 104–137 block.

**Cardmarket has the scans and they cannot be used.** Their pages gave the right images —
`907879.jpg` and `907886.jpg`, each confirmed by the product title and the rule in
PRICES-BY-HAND.md §4 — but `product-images.s3.cardmarket.com` answers **403 to anything
off their site**, with or without a referer. Hotlinking would put a broken frame on the
page, and copying a deliberately protected scan into a public repository is not something
to do to the people every price here depends on.

- The file is written to `public/data/photos/wish-<owner>-<id>.jpg`. The owner is in the
  name because wish ids restart on every list, so Valerio's `wish_0007` and Lotad's would
  otherwise be the same photograph.
- **A chosen picture now outranks `imageBase`.** It used to lose to it, which would have
  made the field useless on exactly the cards it is for — most of the 30th set shows an
  illustration borrowed from the English printing. A real scan in `artwork.json` still
  wins over both, so the day a catalog publishes one it takes over by itself.

Driven in the browser rather than argued: the field appears, a 220×300 image is prepared
to a 2 KB JPEG and previewed, saving queues both the vault write and the photo at the
right path, and once that file is served the row and the detail panel both show it.

### 2026-09-28 — rev 48 (a new set has no averages, and that nearly cost a day of history) ✅

Resolving the 30th set put 65 M6a cards on the watchlist, which grew from 73 to 138. A dry
run of the daily job then refused to write at all:

    Only 76 of 138 watched cards priced. Refusing to write a partial day.

The cause is a property of a newly listed set rather than a fault. M6a arrives from
Cardmarket with `avg`, `low` and `trend` populated and **`avg1`, `avg7` and `avg30` all
null** — there are no completed sales yet to average. The job kept a reading only when it
had `avg30`, so sixty-one cards fell out, coverage dropped to 55%, and the loss guard did
exactly what it was built to do. It would have done it every day until Cardmarket computed
an average, and **a refused day is a hole that cannot be filled in later** — the one loss
this project treats as unrecoverable.

A reading is now kept when it carries any figure the site can value on — `avg30`, `avg7`,
`avg1` or `trend`. Not `low`: that is the cheapest listing in any condition, which is a
damaged copy as often as not, and nothing is ever valued on it. Coverage went from 76 to
118 of 138 and the job writes again. `price:todo` uses the same rule, so a card with a
trend and no average is no longer called unpriced.

What this looks like on screen: those cards show their trend, labelled "price trend", and
start showing an average the day Cardmarket computes one. Where a hand-read average exists
from September it is replaced by the fresher catalog reading, which will move some M6a
figures noticeably — `M6a-105` was read by hand at 10.29 on the 20th and the catalog now
reports a trend of 5.00 with no average at all.

Four cards still have no usable figure anywhere — `M6a-104`, `M6a-133`, `M6a-146` and
`SV11W-171` — and keep their hand-read values through the carry-forward.

**The staleness detector fired for the first time, on real evidence.** `SV1S-101` has had
an identical `avg30` for ten readings, which is longer than any refresh cycle seen. It is
the first card with ten days on file; the rest reach that in two days, and if they all fire
together that is the answer to §8.4 rather than noise.

### 2026-09-28 — rev 47 (two Meowth that could never resolve, and a schema that forbade the truth) ✅

Both reported from use. Neither was what it looked like.

**Two Meowth were stuck for good.** `wish_0081` and `wish_0082` were added from an English
stand-in, and that path deliberately stores no number and no hint — the English number is
not the Japanese one (§8.3), and a wrong one attaches another card's price permanently. The
cost is that such an item has no card id, no number *and* no hint, so it has no price, its
row cannot be opened, and the retry queue cannot see it: it would have sat there for ever.

Now that M6a is published they could be identified from the catalog itself. Each species
appears twice in the set — once plainly and once in the alternate-art block — and in that
block each appears exactly once, so the match is unambiguous: 30th-141 *Galarian Meowth* is
**M6a-117 ガラル ニャース**, 30th-144 *Meowth* is **M6a-120 ニャース**. The artwork he had
already picked was right; only the identity was missing.

**The two blocks are not aligned, and this is the clearest evidence yet.** Side by side they
look like they should be, but M6a-115 アローラ ニャース is verified as 30th-139 while the
naive alignment gives 30th-135 (Morpeko). Pairing is by species name inside the block, never
by position — §8.3 in one screenful.

**Ten missing pictures borrowed, two refused.** The M6a cards he has just added have no
artwork because TCGdex publishes a set before scanning it. Ten of them pair to an English
alternate art by species and now show it. `M6a-114` (Nidorina) and `M6a-121` (Ditto) are
refused: the English set has those species only as ordinary cards, which is a different
illustration. They stay blank until the set is scanned, as does `S8b-193`, which TCGdex has
never scanned either. Twelve pairs added to `set-map-30th.json`, which now holds 58.

**And the wishlist schema forbade what resolving a card produces.** Its rule was "if an item
has a hint it must have `pendingSince` and must not have a `cardId`", but `applyResolutions`
keeps the hint on purpose — it is what was read off the physical card and the only record if
a match turns out wrong — so every card resolved this week was invalid. The rule now applies
only while the card is unresolved. The loop it was guarding against cannot happen anyway:
`derivePublicFiles` tests the card id first.

This went unnoticed because CI has no `.local/` to validate, so the daily job never checked
a wishlist. Worth remembering when reading a green pipeline.

### 2026-09-28 — rev 46 (TCGdex published the 30th set; resolving it must not blank the art) ✅

**TCGdex now has M6a — "30th CELEBRATION", 176 cards** — published some time after today's
06:20 run, which is why the wishlist still showed 79 cards awaiting the catalog and why
searching for them failed until today. It also has M6 (ストームエメラルダ, 113), M5, M2a
and M4. **None of them has artwork**: every one of the 176 M6a cards has a null image.

That combination is a trap, and it was one line from being sprung. `applyResolutions` set
`item.imageBase = found.imageBase ?? ''`, so the moment the retry queue matched these
cards the browser would have replaced 77 working borrowed pictures — English stand-ins and
the official-database scans — with empty strings. The catalog is authoritative about which
card something is, not about what it looks like. It now keeps whatever picture the item
already had until the catalog has one of its own.

Verified in the browser rather than argued: with the fix, all 77 wishlist rows resolve to
their M6a ids and all 77 keep their pictures.

`resolutions.json` is published with the 77 matches, so the cards resolve on the next
visit rather than waiting for tomorrow's run.

**Search was never broken** — it was the catalog that was empty. Measured today against the
live API: "Moltres" puts M6a-006 and M6a-105 ninth and tenth, "m6a pikachu" returns 24 M6a
cards top-first, and "M6a 105" resolves exactly. Artwork-less cards sort last by design,
which is right in general and is why the new set sits low in an unscoped search; scoping
the query to the set is the way through, and is what PRICES-BY-HAND.md already says.

**The weekly-cadence prediction failed.** Rev 44 predicted the next move in the 28
September snapshot. Nine boundaries now, and the averages moved on exactly one of them:

| boundary | avg30 | trend |
|---|---|---|
| 20→21 Sep | **59/60** | 50 |
| 21→22 … 27→28 Sep | 0 every day | 46–68, except 0 on 23→24 |

Sunday→Monday came round again and nothing moved, so it is not weekly. One refresh in
nine days, cadence unknown. The detector added in rev 44 needs no change — it reports a
run longer than ten days, which is now four days away and will be the real evidence. The
23→24 boundary is its own oddity: a fresh upstream stamp and 72 cards, with *nothing*
changed, not even trend.

**Toolchain note:** `npm run check` and `npm test` cannot run on this machine — Claude
Code's own native binary is missing, and both fork child processes through it. `npm run
build` and the plain scripts work, so this change was verified by building and driving the
real page. Repair: `npm install -g @anthropic-ai/claude-code`.

### 2026-09-23 — rev 45 (every market link confirmed, and the queue emptied) ✅

- **All 26 Cardmarket expansion slugs are now confirmed against real pages**, the last
  nine today: SV3a, SV4a, SV5K, SV5M, SV6, SV7a, SV8, SV8a, SV9. Each was checked by
  loading the very link the site builds and seeing exactly one product whose code matched
  the card — `sv3a069`, `sv4a339`, `sv5K080`, `sv5M074`, `sv6104`, `sv7a073`, `sv8131`,
  `sv8a218`, `sv9102`. Nothing is derived from a set name any more.
- **`SV11W-171` has a price.** It was the one card TCGdex could not price — its only
  variant carries no Cardmarket pricing — but the card is listed there perfectly well, so
  it was read by hand: avg30 41.04, avg7 38.06, avg1 36.00, trend 37.23, from 26.00. The
  product page it was read from is now its exact Cardmarket link.
- **The hand-reading queue is empty**: nothing outstanding for the first time since it was
  built. What is left is the 79 cards with no catalog entry, which are waiting on TCGdex to
  publish M6/M6a rather than on anything anyone can do.

Cloudflare challenged on the eleventh page load and cleared itself after a wait, which is
consistent with the allowance described in PRICES-BY-HAND.md.

### 2026-09-23 — rev 44 (the averages were never frozen; they move weekly) ✅

Three more days of snapshots settled the question §8.4 had open, and the answer is that
the premise was wrong. Cardmarket recomputes its averages about once a week: across five
boundaries they moved on 58–59 of 60 cards at exactly one of them, and on none at the
other three, while `trend` and `low` moved daily and TCGdex's `updated` stamp advanced
daily. The move was real — median 2.9%, largest −16.1%.

Everything built on "the averages are dead" was therefore measuring against a cadence
that does not exist:

- **The daily detector** compared one day against the day before, so it fired on every day
  that was not a Monday. Now in `scripts/lib/freeze.mjs` with seven tests: it judges a
  window longer than one refresh cycle, and returns no verdict at all with less history
  than that, because "unchanged" and "not yet refreshed" are the same picture.
- **`.frozen-prices.md` was committed to the repository** by one of my `git add -A` runs on
  the 20th. The workflow step that opens the issue is guarded by `hashFiles(…) != ''`, so
  it ran on every build whatever the detector decided — that, not the detector, is what
  opened issue #1. Untracked and gitignored now, with the other two per-run reports.
- **The queue** called three identical days frozen and so listed 72 of 73 cards. Same fix.
- **The trend-gap rule is gone.** It queued a card when `avg30` sat 8% or more from
  `trend`; the median gap is 9.8%, so it fired on 42 of 72 and meant nothing. Worse, its
  premise was backwards — on all three cards ever checked against Cardmarket the wide gap
  was `trend` being wrong, not `avg30`. A gap over 25% is now printed beside a card queued
  for another reason, and triggers nothing.

The queue is **one card**: `SV11W-171`, which has no Cardmarket pricing on any variant.
Issue #1 closed with the evidence; §8.4 rewritten, keeping the original measurements,
which were sound — it was the conclusion drawn from three days of them that was not.

**Prediction to check:** if the cadence is weekly the next move lands in the 28 September
snapshot.

### 2026-09-20 — rev 43 (a wishlist grouped by set, and a layout that survives a reload) ✅

Sorting by person and then by set already worked — **By person** plus **Sort: Set** — but
nothing on screen said so. The set code sat in small grey text on each row, so thirty
cards deep the order was invisible, which is the opposite of what the order is for.

- **A heading wherever the set changes**, in both the per-person and the combined view,
  and in list and grid. It names the set as a person would say it and counts the run:
  "30th Celebration JP · 51 cards", "Storm Emeralda · 7 cards". The names come from the
  market data, which holds Cardmarket's own expansion names, so M6 reads as *Storm
  Emeralda* rather than something plausible. Sticky, because a run can be fifty cards.
- Runs, not groups: the list is already ordered and re-grouping it would quietly override
  the order asked for. Headings appear only under Sort: Set; anywhere else every run is
  one card long and a heading on each would be noise. Bought cards keep their own tail.
- **The layout is remembered for the session** — person or combined, list or grid, the
  sort and the priority filter. Setting it up again after every reload defeats it, and a
  reload is how a bad connection in a shop is recovered from.

Worth recording as a process failure: an edit script asserted, threw halfway, and wrote
nothing — and the `npm run check` that followed was read through `tail -3`, which shows
the warnings and hints lines and cuts off the one that said "4 errors". The browser then
showed a feature that did nothing. **Read the Result line, not the tail.**

### 2026-09-20 — rev 42 (publishing was broken by a header I added this morning) 🔴→✅

"Failed to fetch" was not a network blip and the retry in rev 41 did not help, because
nothing was reaching GitHub at all. **Publishing from the browser had been broken since
rev 29 (`85eb14f`), by a header added there.**

That commit stopped a commit being built on a cached branch head, with two changes:
`cache: 'no-store'` on the fetch, and a `Cache-Control: no-cache` **request header**. The
option was the fix. The header is not CORS-safelisted, so it turns every call into a
preflight, and GitHub does not list it in `Access-Control-Allow-Headers` — so the browser
refused to send any request and reported it as `TypeError: Failed to fetch`, which reads
as a connection problem and is not one.

Bisected from the live origin, one header at a time:

| request | result |
|---|---|
| plain GET | 200 |
| `Accept` only | 200 |
| `X-GitHub-Api-Version` only | 200 |
| `Content-Type` only | 200 |
| `cache: 'no-store'` option | 200 |
| **`Cache-Control: no-cache` only** | **Failed to fetch** |

And the production shape, side by side with a deliberately invalid token: without the
header it reaches GitHub and is answered 401; with it, blocked. The header is gone, the
fetch option stays, and `tests/github-headers.test.ts` asserts it never comes back.

The lesson worth keeping: a browser reporting "Failed to fetch" is not evidence of a
network problem. It is what a blocked preflight looks like, and the two need telling apart
before anything is retried.

### 2026-09-20 — rev 41 (a dropped request no longer fails a publish) ✅

Reported from a real session: three changes queued, and publishing answered **"Failed to
fetch"** beside a Discard button. Nothing was lost — `publish` keeps the queue on purpose
— but the screen did not say so, and the fix for it was a manual retry.

- **The cause.** `commitFiles` retries, but only when the branch moved under it (422/409).
  A `fetch` that rejects — a phone losing signal mid-save — came straight back out, and a
  commit is six or more requests, so there are six chances to hit one. Requests to GitHub
  now retry once after 700ms on a rejected fetch, a 5xx or a 429, and never on a 4xx: a
  rejected token does not improve by being asked twice.
- **The wording.** A network failure now reads "Could not reach GitHub. Nothing was lost —
  the changes are still saved on this device. Try Publish again." A refusal from GitHub is
  passed through untouched, because it needs a different answer.

**And the last two dialogs are gone.** Removing a card from the collection and discarding
unpublished changes now ask the same way the wishlist does: one tap arms, the label says
so, the second tap acts, and it forgets after five seconds. `armedButton` is one file that
all three use; `confirm()` no longer appears anywhere in the personal area.

Checked in the browser: the collection Remove took two taps to delete a card and queued
three writes; Discard took two taps, cleared the queue and reloaded to 46 cards. At 386px
the armed Discard grows from 73 to 127 points without overflowing the bar.

### 2026-09-20 — rev 40 (Remove on the row, and no dialog behind it) ✅

Removing a wanted card meant opening Edit first and then answering a `confirm()`. It sits
beside Bought and Edit now, in red, on every row and every tile.

That puts the one action here that cannot be undone a single tap from a thumb, so it asks
first — **in two taps rather than behind a dialog**. The first arms the button and it says
"Remove?" in solid red; the second does it. A `confirm()` would block the tab and, on a
phone, is a grey box with two identical grey buttons: the least legible way to ask about
the only irreversible thing on the screen. An armed button disarms itself after five
seconds, so one left armed in a pocket is not still waiting later.

The edit form's Remove uses the same button, so the wishlist has no blocking dialog left
anywhere. `confirm()` still guards removing a card from the collection and discarding
unpublished changes — the same treatment would suit both.

### 2026-09-20 — rev 39 (what a card cost is asked for in the page) ✅

Marking a wanted card bought used `prompt()`. One line of code, and wrong in three ways:
it cannot be styled, it freezes the tab until it is answered, and on a phone it is a
cramped grey box with no currency control — so the currency was guessed by looking for
"eur" or "€" in whatever was typed, and everything else became yen.

It is now an inline form in the row, the same shape as the edit form beside it: the
amount, the currency as an actual choice, and a line saying what is about to be recorded.
Confirm stays disabled until the amount parses.

- **`parseAmount` reads a price the way it was written.** "1.200", "1,200" and "1 200" are
  all twelve hundred yen on a shop tag, while "12,50" is a decimal in Italian, so the last
  separator wins only when one or two digits follow it. A currency symbol pasted in with
  the number is ignored. Anything that does not come out positive is refused rather than
  guessed at — a mistyped price is what the gain column is built on. Eighteen cases.
- **The note and the button answer every keystroke without a repaint.** Fields here report
  their value silently, because rebuilding replaces the element the caret is in and turns
  1200 into 1002 — so the two things that must react are held and written to directly.
  Found by testing it: the first version left Confirm disabled no matter what was typed.

Checked end to end in the browser: 1200 JPY on Articuno moved it off the wishlist and into
the collection, 46 → 47 cards, paid €1,218.97 → €1,225.61 — €6.64, the correct conversion.
Cancel writes nothing. At 386px the two fields sit side by side and the buttons are 41px
tall.

### 2026-09-20 — rev 38 (the grid can act; a blank password cannot lock anyone out) ✅

- **Grid view was read-only.** It showed the picture, the target and the market price —
  everything needed to decide — and then offered no way to act on the decision, so buying
  a card or changing a target meant switching back to the list first. The tile now carries
  the same Bought and Edit buttons the rows do, and the edit form spans the full width of
  the grid rather than being squeezed into one 9rem column. Both come from one
  `wishActions`, so the two views cannot drift apart again.
- **`PERSONAL_PASSWORD_*` set to an empty string was treated as a password.** `??` only
  catches `undefined`, so `PERSONAL_PASSWORD_LOTAD="$UNSET"` re-wrapped two friends' files
  under the empty string, and since the old password no longer opened them the script did
  the reasonable thing and issued fresh keys — locking both of them out. Caught in the
  same session and reverted from git, with the plaintext never at risk; a blank variable
  now says so and asks instead.

Also **ten Pikachus were missing from Lotad's list**. Page 5 of the wishlist PDF pictures
ten of them at "tipo 2EURO tipo a testa"; Valerio already had all thirty of the set's
Pikachus, so the worklist recorded them as covered — and they were skipped for Lotad too,
who had none. The ten were identified twice over: the English numbers noted while reading
the PDF (026, 031, 035, 036, 040, 043, 045, 048, 050, 051) and, independently, by hashing
the ten page-5 images against all thirty English printings. Both agree, card for card.
Their Japanese numbers come from the verified pairs in `set-map-30th.json`.

### 2026-09-20 — rev 37 (the rollups keep every figure; the chart can use any of them) ✅

Your point about aggregation is right and the code did not reflect it. A thirty-day
average already contains the previous twenty-nine days, so rolling it up into weeks and
months smooths what is already smooth, and a month-over-month move is damped and arrives
about half a window late. For a series we aggregate ourselves the honest primitive is the
finest grain the source publishes — the one-day average — with the longer windows kept
beside it.

- **Rollups now keep every field.** `avg1`, `avg7`, `avg30`, `trend`, `low` and `avg`,
  each as its own running mean, counted over the days that actually carried a figure
  rather than treating a missing day as zero. Before, a closed period kept `avg30` and
  `trend` and dropped the rest. Daily files were already complete, and nothing prunes
  them, so nothing was lost — but a period is summarised once and the rest of the record
  should not depend on that being noticed.
- **Four bases, not two.** 1-day, 7-day, 30-day and price trend, each with a fallback to
  the nearest window when a quiet card had no sale that day. That fallback is also the
  behaviour you described for a card just added: with no one-day figure of its own it is
  seeded from the longer window and moves onto its own daily readings as they arrive.
- **Every figure on screen still names its measure**, now including which window.

**The default stays on the 30-day average, and here is why.** TCGdex's one-day average is
frozen in exactly the same way as its thirty-day one: across the 19→20 September refresh,
`avg1`, `avg7` and `avg30` moved on **0 of 43** catalogued cards while `trend` moved on 29
and `low` on 15. Charting on `avg1` today would draw a flat line for two thirds of the
collection. Read straight off Cardmarket by hand it is a real, distinct figure — 39 of
today's 43 hand readings carry one, and they differ from the weekly and monthly windows
(Moltres: 9.24 against 10.29) — so the measure is alive at the source, not in the feed.

The collection stands at €2,472.80 on the one-day average, €2,516.77 on the seven-day,
€2,657.71 on the thirty-day and €2,561.64 on the trend. Switching the default is one line
whenever you want it.

### 2026-09-20 — rev 36 (every card links to its own page on both markets) ✅

Each card's detail panel now carries two links: Cardmarket and PriceCharting. The one
thing that mattered was that they land on the **Japanese** card, because the English
printing of the same Pokémon has a different number and a different price — the trap
§8.3 is about. So nothing is derived from a name:

- **PriceCharting links are harvested.** Its product URLs end in the Japanese collector
  number, so `npm run links:resolve` reads each set's index once and matches on the
  number **and** the English name. All 116 cards resolved, and `npm run links:check`
  opened every one and read its title back: 116/116, no unexplained disagreement.
- **Requiring the name is not pedantry.** Matching on the number alone gave Charmander a
  link to Kakuna: PriceCharting numbers the 1996 Expansion Pack by the printed Pokédex
  number, so their fourteenth card is not ours. Three cards need a human note and have
  one — that one, Froslass (they spell it "Frosslass"), and M5 116, which is Gladion's
  Showdown rather than the "Gladion" the wishlist calls it.
- **Cardmarket cannot be crawled**, so its links come from the browser. Where a card has
  been read by hand the product page is now kept and the link is exact; everywhere else
  the link is a search of the right Japanese expansion for the card's own number. That
  shape is Cardmarket's own — `?searchString=201&searchMode=v2` returns exactly one
  product, `Charizard-ex-V3-sv2a201`, and **without `searchMode=v2` the same URL says "no
  matches"**, which took a while to find.
- **The expansion ids came from Cardmarket's own dropdown**, all 782 of them, rather than
  from guessing at names. Just as well: the Japanese Storm Emerald is listed as *Storm
  Emeralda*, and our two 1996 cards are in *Expansion Pack*, not the *Base Expansion
  Pack* of the same era. 15 of 24 expansion slugs have since been confirmed by loading
  the real page; the sweep stopped when Cloudflare challenged, as the runbook says.
- **Reading a price now leaves a link behind.** Both the bookmarklet paste and
  `price:record` keep the product page they read from, so the queue work already planned
  fills in the exact Cardmarket links as it goes.

On the phone the two links sit side by side, 154×61 points at 386px wide, with no
horizontal overflow; a link that is a search says so, because "exact" and "finds it" are
not the same promise.

### 2026-09-20 — rev 35 (adding a card survives a bad moment) ✅

Adding a card fetches the card from TCGdex at the instant the button is pressed, and that
was a single `fetch`. One dropped packet — the ordinary way a request fails on mobile data
in a shop — and the save failed with the browser's own words, `Failed to fetch`.

The form never lost anything; rev 34 said it did, which was wrong. The error is merged
into the add state, so the picked card, the price, the date, the photo and the notes all
stay and the button re-enables. The cost was a wasted tap and a message that reads like
the app is broken.

- **`cardDetail` retries once, after 800ms.** Only for the failures that are the
  connection rather than the answer: a rejected fetch, a 5xx, a 429. A 404 is an answer —
  the card is not in the catalog — and is not asked for twice. The searches are left
  alone; this is the call a person is waiting on.
- **A connection failure now says what to do about it:** *"Could not reach the catalog.
  Try again in a moment, or tick 'Not in the catalog yet' to record the card now — the
  daily job matches it up later."* That path already existed and already works offline,
  writing the card with a hint for the retry queue, but nothing on screen said so.
  Anything that is not a connection failure is passed through word for word.

Verified in the browser, not only in tests: with the first catalog call made to throw, the
card was still added (46 → 47) and no error appeared; with every call throwing, the
collection stayed at 47, the message appeared above the button, and the notes typed before
the failure were still in the field.

### 2026-09-20 — rev 34 (a QA pass over the whole thing, and four defects) ✅

Everything below was measured, not reasoned about. The vault and the data were copied to
`~/pokemon-backups/20260920T095314Z` first; every interaction test ran against a separate
build with a throwaway keyring and no publishing token, and the data on disk is
byte-identical to that copy afterwards.

**The imported collection is right.** All 46 rows of the Google sheet match the 46 stored
items; all 46 card ids were re-checked against TCGdex for set, number and translated name,
with no near-miss chosen; every purchase price matches and the two totals agree to the
cent (€1,218.97). No card is graded, all are NM, all quantity 1.

**Interactions behave.** Adding a card, moving a wanted card into the collection (its
price history follows it, because both are keyed the same way), buying a card for a friend
(it stays on their list and joins what they owe — it never becomes an asset), and signing
in as a friend (their list only, no edit controls, no other name anywhere). At 386px there
is no horizontal overflow, the detail panel is one column and the chart stays behind its
toggle.

Four defects, all fixed:

- **The detail panel's picture never loaded.** It was `loading="lazy"`, and Chrome made no
  request for it at all — inserted into an open panel, inside the viewport, the image sat
  at `complete: false` with nothing on the wire until the attribute was changed. This is
  most of "plenty of cards have no image". The picture is the reason the panel was opened,
  so it is eager now, and `views/artwork.ts` is the one place that builds it.
- **A flaky CDN blanked cards permanently.** `assets.tcgdex.net` answers 503 intermittently
  under repeated requests — the same URL gave 200, then 503, then 200 again a minute later.
  A failure was final, and the detail panel showed a broken-image icon inside a button that
  opened nothing. Now: one retry after 1.2s, then the same empty frame a card with no
  artwork gets. Verified in the browser — exactly two requests, then the frame.
- **Two thirds of the wishlist could not be opened.** 72 of 112 rows are 30th Anniversary
  cards waiting on TCGdex, which carry a set and a number but no catalog id; the open
  button was disabled on all of them. Their prices were on the row already, stored under
  the set-and-number key, so the panel now groups on `priceKey` like everything else. All
  112 rows open; 0 disabled.
- **The daily job's loss guard counted wrong.** It totalled every price it held and
  subtracted the hand-priced overrides, which only agrees when every override has a price;
  one without was subtracted having never been added, making a complete day look short.
  The guard decides whether a day is written at all. It now counts watched cards directly
  (`scripts/lib/coverage.mjs`, six tests) and names what is missing when it refuses.

Also: `basisLabel` would describe a card with no usable figure as a 30-day average — a
reading can exist with every field null. It says "no price" now, and the type no longer
permits the confusion.

Two things found and left alone, both deliberate:

- **There is no "sold".** Removing a card deletes it and the gain it made. Selling is a
  real event in a collection; recording it needs a decision about whether a sold card stays
  visible, which is yours to make.
- **A transient TCGdex failure loses an add.** `cardDetail()` threw "Failed to fetch"
  during a submit, with no retry, and the form's contents went with it. The same URL
  worked moments later.

Unchanged and verified: 61 of 62 watched cards priced today; every currency EUR with no
rounding drift above half a cent; 61 of 62 cards have exactly one priced variant, none
ambiguous; all 42 `artwork.json` entries and all 108 stored picture URLs resolve. The one
card with no price anywhere is `SV11W-171` (サザンドラ ex), whose only variant carries no
Cardmarket pricing at all — `price:todo` reports it correctly as "no price at all".

### 2026-09-20 — rev 33 (value on avg30 or trend, both always recorded) ✅
- **Every reading now keeps both figures, and the reader picks which one counts.** A
  control beside the range tabs switches the whole site — card values, collection total,
  gain, and both charts — between the 30-day average and Cardmarket's price trend. The
  choice is kept for the session like the open tab.
- **Asking for avg30 is a preference, not a promise.** A 30-day average read off
  Cardmarket by hand is used where one exists; everywhere else the catalog's frozen figure
  is passed over in favour of `trend`, which tracks Cardmarket to the cent one guide
  behind (§8.4). Every price on screen names the measure it used, so a borrowed trend is
  never mistaken for a 30-day average.
- **The rollups keep both means per period.** They are written once for a period that is
  over, so a field dropped now could never be recovered — switching the basis re-reads the
  history rather than restarting it.
- The immediate effect: Charizard ex shows 357.63, the figure verified against Cardmarket,
  where it had been showing a frozen 399.08. The collection total moved from 2,570.90 to
  2,561.64 between the two bases, the gap being the handful of cards with a hand-read
  average.

### 2026-09-20 — rev 32 (the wants list, and a verified 30th map) ✅
- **44 cards read out of `wishlist-cards.pdf`** and added to both lists: 36 to Valerio's
  (70 items), 38 to Lotad's (42). Skipped for Valerio what he already owns — Charizard
  VSTAR `S12a-212` and Mewtwo VSTAR `S12a-221` — and for both the Crobat ex `SV10-127`
  already on the list. Targets are the low end of every range the document gives.
- **Every card identified against a catalog, none guessed.** The collector number was
  cropped from each photograph at 5× and read, then checked against TCGdex: all twenty-one
  catalogued cards matched. The sets the document names by nickname are M6 (ストームエメラルダ)
  and M5 (アビスアイ).
- **`set-map-30th.json` now holds 46 verified pairs.** The document mixes English and
  Japanese photographs, so the English cards had to be mapped across. The offset is **not
  one number**: 6 across the Pikachu run, then 25 for English 129–138, 24 for 139–144 and
  23 for 145–158, because the Japanese set carries 176 products against 158. Each block was
  confirmed by species agreement along its whole length and anchored by a card read
  directly — Lycanroc 113/103 and Hisuian Zorua 122/103 off the photographs, Mewtwo EN 151
  and Alolan Meowth EN 139 by comparing artwork side by side.
- The eighteen new cards with real catalog ids all price from TCGdex, so the daily job's
  loss guard still passes at 64 of 62 watched.
- Still to do: the Cardmarket 30-day figure for every wishlist card, which is about
  seventy product pages and wants pacing — see PRICES-BY-HAND.md.

### 2026-09-20 — rev 31 (reading prices by hand, when TCGdex cannot) ✅
- **`PRICES-BY-HAND.md`**, a procedure for a local session with a browser: what the
  Cardmarket fields mean, how to be sure it is the right card before recording anything,
  and the lines not to cross — no `curl`, no headless browser, no working around a
  Cloudflare challenge, no guessing a Japanese number from its English twin.
- **`npm run price:todo`** lists cards whose price is missing, frozen for three readings,
  or a hand-checked figure gone stale, and separately the 36 cards that have no catalog
  entry at all and need identifying on Cardmarket first. A card already read today is
  never listed, which is the whole guard against doing it twice.
- **`npm run price:record`** files one reading into that day's snapshot and into
  `latest.json` as `cardmarket/manual`. Appending to a day already on file is allowed
  here and nowhere else: the daily job refuses to rewrite a reading it took, but adding a
  card it could not price destroys nothing.
- A project **`CLAUDE.md`**, so a session finds all of this without being told.

### 2026-09-20 — rev 30 (the averages are frozen, low and trend are not) ⚠️
- Ran the comparison properly and **the earlier "TCGdex is frozen" call was too broad**.
  `low` and `trend` match Cardmarket to the cent and move daily; only `avg30`, `avg7` and
  `avg1` are stuck — unchanged on 25 of 25 mature cards across a refresh cycle. That is
  the field the whole site prices on. §8.4 has the evidence and the three explanations
  that were tested and ruled out, including the multi-server caching a TCGdex maintainer
  describes in issue #2337, which turned out to explain the timestamp and not the values.
- The daily job now notices it: if the averages are unchanged on 95% of cards while
  `low`/`trend` are not, it writes a report and the workflow opens one issue. The reading
  is still recorded, because a missing day cannot be backfilled.

### 2026-09-20 — rev 29 (the numbering does not carry across) ⚠️
- **A bug I introduced, caught by checking against Cardmarket.** `MIRRORED_SETS` assumed
  the English twin numbers its cards the same way. It does not: Moltres is `m6a 105` and
  `m6a 006` against `011` and `130` in the English set. Every one of the 36 wanted M6a
  cards carried an English number labelled `M6a`, and the resolver matches on set code
  plus number — so the day M6a is published it would have attached the wrong card's price
  to all of them, silently. The fabricated numbers are removed, the stand-in no longer
  writes one, and an owned card added from a stand-in now asks for the number printed on
  it. The retry queue is empty again rather than wrong.
- Artwork borrowed from the English twin **by number** is removed for the same reason; it
  would have shown a different card's picture. Those cards get their artwork from
  `artwork.json` instead, which is keyed by the card's own id.
- **Cardmarket's averages refresh weekly, which read as a dead feed for three days**
  (§8.4). Settled 2026-09-23: not a fault, and the detectors that said otherwise were
  measuring against a daily cadence that does not exist. Originally recorded as:
- **TCGdex's price mirror appears to have stopped updating** (§8.4). Not yet fixed, and
  it affects every price on the site, so it is the next thing to decide.

### 2026-09-20 — rev 28 (sessions survive a reload, set-scoped search, artwork) ✅
- **Refreshing no longer asks for the password.** The unwrapped file keys are kept in
  `sessionStorage`, never the password, so closing the tab still locks the vault and
  reloading does not. Reopening skips PBKDF2 entirely. Lock clears the keys before it
  reloads, and that is now the deliberate way out. The widening is real and worth stating:
  an unlocked tab on an unattended phone survives a refresh.
- **`m6a moltres` returns two cards instead of the whole set.** A query that opens with a
  set code is answered from that one set — one request, filtered locally — rather than by
  a catalog-wide name search. It works for published sets too: `M6 rayquaza` gives five
  cards. Only a trailing number used to filter, so a name after the code matched
  everything.
- **Search results load as you scroll.** A scroll handler, not an IntersectionObserver:
  the observer only reports while the tab is being rendered, and it reports *changes* —
  once the end marker was inside the box it stayed there and said nothing more, so the
  third page never came. Scroll positions of boxes marked `data-keep-scroll` now survive a
  rebuild, without which appending to a list is impossible.
- **Artwork appears by itself.** `public/data/artwork.json`, written by the price job
  that already fetches every watched card, records where each picture is. §8.3 has the
  four cases and which of them polls prices.
- **A wanted card can await the catalog too.** Only owned cards could; a wished-for card
  from an unpublished set was never retried and would have sat showing English artwork
  and no price forever. It now carries the same hint, reaches `pending.json` under
  `<owner>/<wish id>`, and `applyResolutions` promotes it — dropping the English name and
  picture for the Japanese ones.
- Removed the two unused parameters the type checker had been flagging.

### 2026-09-20 — rev 27 (read-only account, scroll to what you opened, M6a) ✅
- **A read-only account.** `npm run data:viewer` wraps the existing keyring under a
  second password. It reads everything the admin reads and can change nothing — not
  because buttons are hidden, but because publishing needs a GitHub token it is never
  given (§7.5). Six new assertions in `scripts/test-crypto.mjs` hold the two keyrings in
  step. Password: `masuda-method-shiny-1996`.
- **Opening a card moves the page to it.** Wired to opening a collection card, opening a
  wishlist card, opening the add form, and switching tabs. Two things about it were
  settled by measurement and are both the opposite of the obvious choice: an
  `requestAnimationFrame` callback runs before the frame's layout and its scroll is
  discarded, so it is scheduled as a task; and a smooth scroll is an animation that the
  next rebuild cancels — the price history arriving a moment later was enough — so it is
  instant. One frame, two frames and smooth all left the page exactly where it started.
- **The detail panel's empty right column is gone.** The actions floated, which reserved
  a column the width of two small buttons and left the rest of it blank for the full
  height of the panel. They now sit in a full-width row of their own, and the three
  columns share the whole width. The duplicate `.detail` rule block that had grown 750
  lines away from the others was folded back in.
- **M6a cards can be found.** TCGdex still has no Japanese 30th Anniversary set four days
  after release; the English twin stands in until it does (§8.3).

### 2026-09-19 — rev 26 (detail layout, lightbox, the last three pictures) ✅
- **The chart is a column beside the card**, not a block under it, and the empty state
  holds that same space — so the chart appears where the message was instead of shifting
  the panel. On a phone it is behind a chart button; there is no room for three columns
  and the card is what the panel was opened for.
- The button is an **inline SVG, not an emoji**: emoji render differently on every
  platform, can arrive monochrome or missing, and would be the only pictographs on a site
  that is otherwise entirely typographic.
- **Every card now has a picture.** The three TCGdex has no artwork for were supplied and
  checked before publishing — the Charmander reads **No.004** on its face, the Pokédex
  number that made it the fourteenth card of the 1996 set, and the Squirtle carries the
  Classic set symbol. Attached with `npm run photo`, each under 200 KB.
- **Clicking a picture opens it full-screen.** The overlay lives on the body, not in the
  view, because the view is rebuilt on every state change and an overlay in that tree
  would be destroyed mid-look. Closes on Escape, backdrop and button; returns focus.
- **Worth remembering:** encrypting *after* building leaves the old ciphertext in `dist/`,
  so the served data is a version behind and changes look like they had no effect. Build
  after encrypting.
- Wishlists also got the list-or-grid choice, and cards whose catalog entry is a
  hand-written override now show their card id where the set would be.

### 2026-09-19 — rev 25 (charts, grid, wider dashboard) ✅
- **No free source of Cardmarket EUR history exists.** Checked directly:
  PokemonPriceTracker's free tier **excludes CardMarket** (paid, +1 credit/card) and caps
  history at **3 days**; TCG API and PokéWallet are TCGplayer/USD; Cardmarket's own API is
  pro-sellers-only. JustTCG's 365 days are TCGplayer/USD — a different market, which is
  why splicing it onto this series was rejected in rev 2 and still is. **The Cardmarket
  series starts the day tracking did and there is no way to buy that back.**
- **Charts, with the range choosing the resolution**: 1W daily, 1M weekly, 6M/1Y/5Y/All
  monthly, each coarser bucket the mean of the days inside it. Daily points come from the
  immutable per-day files, fetched only for the span asked for and once each; coarser
  ranges read one rollup file written by the daily job.
- **The rollups hold per-card prices only.** What a collection is worth is holdings ×
  prices, and holdings are private — so that sum happens in the browser and nothing
  published reveals a portfolio.
- **One decision worth recording.** Every imported card carries the bootstrap date, which
  means *unknown*, not *bought that morning*. Reading those as acquisitions made the line
  start the day the tracker did and flattened every earlier reading to zero — a chart of
  the tool's age, not the collection's value. Placeholder dates now count throughout, and
  the chart says so; real purchase dates still gate their card.
- **No chart for a single reading** — one point is a figure, not a trend, and a line
  through it implies a shape nobody measured.
- **Grid view** of card art, which on a wide screen is how a card is actually found. The
  figures stay on the tiles. The gated area gets its own width: it is a dashboard, not a
  reading column.
- Tested against **800 days of throwaway history**, deleted before committing: 1W → 7
  daily, 1M → 5 weekly, 6M → 6 monthly, 1Y → 12, All → 27. 47 tests.

### 2026-09-19 — rev 24 (editing, photos, price fallback) ✅
- **Two requests were already true** and were confirmed rather than rebuilt. A card on
  several lists is **queried once** — the watchlist is keyed by card id, so two cards on
  two lists give 45 entries with no duplicates; the page reads one prices file, and
  repeated art is one request because the browser caches by URL. And the **daily job
  already covered wishlists**: wanted cards joined the watchlist when that was fixed, and
  both are now priced. It costs nothing — Actions minutes are unlimited on public repos.
- **Owned cards are editable in place**: condition, copies, price, currency, date, notes.
  The rate is only re-fetched when the money changed — a card bought at a rate recorded
  at the time keeps it, because recomputing from today would restate what was paid.
- **Photographs for cards the catalog has not published.** Shrunk below 200 KB before
  being accepted and **refused if it will not shrink**: the repository keeps every
  version of everything, so an oversized image would be permanent. Needed the commit path
  to carry bytes rather than text.
- **Pending cards fill themselves in.** The daily job already found them and published
  the answers; nothing applied them. Applied on the next unlock, unprompted.
- **A wanted card opens** to show the market price and everyone who wants it with their
  own target — the picture the combined view cannot give, having one row per person.
- **`avg7` stands in when there is no `avg30`**, labelled wherever it appears. The two
  are not the same measurement, so the screen says which it used.
- **Wishlist schema**, including the two rules that matter: a bought card must say what
  it cost or a debt goes unrecorded, and a wanted card cannot carry a purchase that has
  not happened.
- **Two bugs found while testing.** Submitting the add form read a **stale snapshot of
  its own fields** — silent field edits meant the props the handler closed over went
  stale the moment anything was typed, so every add would have failed with "enter what
  the card cost" while the price sat visible on screen. That is the cost of the silent
  update path, and the two editors written later already avoid it by reading the store.
  Separately, a filtered view with nothing priced printed **€0,00**, saying those cards
  are worthless when it meant their price is unknown.
- 42 tests, 19 schema tests.

### 2026-09-19 — rev 23 (wishlist editing, decrypt script) ✅
- **Corrected the one piece of real damage the caret bug did**: a target price read €2
  where €20 was meant, on both lists.
- Doing it exposed a missing tool. `encrypt-personal.mjs` had **no counterpart**, so the
  laptop path could only overwrite whatever the phone had published — the working copies
  under `.local/` were still the empty lists from before anything was added from the
  browser. **`decrypt-personal.mjs`** brings the published files back down to plaintext
  so they can be edited without losing what was written elsewhere. The README had been
  describing this path since Phase 7; it did not exist.
- **A wishlist item can now be edited in place.** The typo could not be fixed from the
  site at all — a card could be added and marked bought, never changed — which is why a
  one-character mistake needed a script. Each wanted row has an Edit control opening it
  prefilled with target, priority, notes and Remove.
- Its fields use the silent update path, as the add form does. Rebuilding replaces the
  element the caret is in, and on a number input the caret cannot be restored, so digits
  arrive reversed — **the exact failure that produced the wrong target**, which this
  editor would have reintroduced by default.
- Editing one person's copy leaves the others alone: verified by setting Valerio's copy
  to 185 and watching Lotad's stay at 20. That is the point of each list owning its item.
- Fixed the owner badge in the combined view, which was handed the display name where
  the list key was needed.

### 2026-09-19 — rev 22 (artwork, caret; token confirmed in production) ✅
- **The token works.** Four cards published to two wishlists from the browser — the ref
  update was the last unexercised step in the system and it is now confirmed in
  production. §12.0 is closed.
- **Typing 30 into the target price produced 03.** Views rebuild on every state change,
  which replaces the element the caret is in, and **`selectionStart` is null on a number
  input**, so the caret could not be restored and every keystroke landed at the start.
  The rebuild was pointless there — the DOM already showed what was typed. Field edits
  now record their value *without* notifying subscribers; only changes that alter the
  view rebuild it. Four tests pin the distinction, because the symptom is invisible until
  someone types a second character.
- **TCGdex's `image` field is not reliable.** `SV10-127` has no image in the API while
  the file is served perfectly well, so every card in that set rendered as a blank frame
  — and the empty string was written into the saved items, so it would have stayed wrong.
  The path is predictable (series letters, set id, number) and is **derived** when the API
  offers nothing; the existing error handler covers files that really are absent. Items
  already saved heal themselves, because the path is worked out at render time rather
  than read from storage.
- **Wishlist thumbnails load eagerly.** Those rows appear on a tab switch and the lazy
  loader never fired for them — five seconds in, the requests had not started.
- Verified against the four published cards: `SV10-127` shows artwork, `M2a-245` falls
  back to an empty frame because TCGdex genuinely has none, target accepts 30 as 30.
- 40 tests.

### 2026-09-19 — rev 21 (wishlist add flow) ✅
- **Search results were ordered by card id**, which put the 1996 sets first — and TCGdex
  has no artwork for those, so the first screenful of any search was blank frames: the
  cards *least* likely to be the one in your hand. Cards with artwork sort first now.
  Result thumbnails also load eagerly; they appear because someone just asked for them,
  and deferring the one thing that distinguishes them defeats the search.
- **The add form asked what a card cost even on a wishlist** — asking about something
  that has not happened. The form takes its shape from the destination now: owned cards
  have a price, a currency and a date; wanted cards have a target in euro and a priority.
  **An empty target is allowed and means something** — wanting a card at any price is a
  real answer.
- **One card onto several lists in one action.** Whose-list is a set of toggles, not a
  single choice, because two people wanting the same card is ordinary. Each list gets its
  own item with its own id, target and outcome; nothing is shared. Verified: one card
  onto two lists queued four writes — both encrypted lists plus the regenerated public
  files — and the watchlist grew to include a card nobody owns yet, so the nightly job
  prices it.

### 2026-09-19 — rev 20 (search and publishing usability) ✅
- **The search box lost focus on every keystroke**, so only the first character landed —
  which is why the search looked broken rather than merely awkward. Cause was the
  wholesale rebuild introduced in rev 16: it replaces the element the caret sits in. The
  rev 16 note weighed that approach in render time and **missed that it discards focus
  and selection**. Rebuilds now restore both by element id.
- **The same rebuild was wiping the add-card form**, whose fields were uncontrolled and
  recreated empty. Typing a price and then letting results arrive cleared the price. The
  form is state-driven now, so a rebuild is lossless by construction.
- **One search box, Cardmarket-shaped**: matches card id, set, number, rarity and both
  names, and treats `S12a-261`, `S12a 261` and `s12a261` alike. Pasting an id into the
  catalog search returns that exact card instead of guessing at names — in a shop the
  code printed on the card is what is in front of you.
- Catalog search is **live and debounced** rather than behind a button, and a slow
  earlier reply can no longer overwrite a newer result.
- **Publishing happens by itself** a couple of seconds after a change. A burst of edits
  becomes one commit; a failure stays queued with the count on screen. The token is still
  asked for once per device.
- 35 tests. 360 px re-verified with the new form open.

### 2026-09-19 — rev 19 (calibration automated, price carry-forward) ✅
- **The calibration week is gone; it is a daily job now.** The question was why `avg30`
  agreed with Cardmarket within 2,3 % while `avg7`/`avg1` were out by up to 33 %. A
  one-day eyeball comparison could never answer that — it cannot separate a thinly traded
  card whose weekly average genuinely swings from a field that is mislabelled or stale.
  **The snapshots answer it without Cardmarket**: if the fields mean what they say, a
  reported `avg7` tracks the mean of the last seven reported `avg1` values. Thirty
  observations instead of one, no access needed to a site that refuses automated clients,
  and it runs on its own. Quiet until eight days of history exist.
  *(It proves internal consistency, not agreement with Cardmarket — that was already
  established by direct comparison and was never in doubt for `avg30`.)*
- It also catches the failure that matters more: **a frozen upstream mirror looks exactly
  like a calm market.** A week of identical `updated` timestamps across most cards fails
  the job.
- **Found a real bug while checking.** Two cards failed a lookup in an earlier run and
  were **dropped from `latest.json` entirely**, so the collection screen reported
  Charizard V and Latios as having no price while Cardmarket listed both. The two files
  now answer different questions: `daily/<date>.json` holds only what was observed,
  because a gap in the record is a real gap; `latest.json` holds the best price currently
  known and carries a reading forward, visible as old rather than missing. Tested.
- **Hand-checked prices**: cannot be refreshed automatically, but going stale unnoticed
  can be prevented — anything not re-read in 90 days opens an issue with the links.
- Master's final grade set to **110/110 cum laude**. The weighted average is no longer
  shown for a degree whose record is incomplete: six of thirteen exams is not that
  degree's average, and the final grade stands on its own.
- 33 tests.

### 2026-09-19 — rev 18 (hardening) ✅
- **30 unit tests** on Node's built-in runner, which strips types itself — no dependency,
  no configuration. CI runs them with the schema and encryption tests.
- **Two real defects found by writing them.**
  1. The money layer returned unrounded floats: `252.58 − 140` came back as
     `112.58000000000001`. The display formatter hid it; sorts and comparisons do not go
     through a formatter. Money is now exact to the cent where it is *produced*.
  2. **`encrypt-personal.mjs` issued a fresh file key on every run.** Git keeps every
     revision forever, so each was left readable only by the keyring that existed when it
     was written — and `audit.mjs` could not walk the history at all, silently reporting
     each unreadable revision as an empty first one. Keys are now kept across rewrites,
     the audit reports unreadable revisions honestly, and two tests pin it from both
     sides. **One revision written before the fix stays unreadable**, which the tool now
     says out loud.
- **The mutation layer no longer reaches into storage.** Mutations return the files that
  would be written and the caller persists them — the right dependency direction, and
  what makes the ownership rules testable without a browser.
- Those rules are asserted from both sides: a friend's card never reaches the collection,
  my own card moves and keeps `acquiredFrom`, and a friend's spending stays out of my
  totals with both lists full.
- The watchlist tests assert what the published files must **not** contain — no owner, no
  price paid, no target, no notes.
- One test fixture bug of my own: `value: over.value ?? 20` turned an explicitly unpriced
  row back into a priced one, so the sort test failed against correct code. Worth
  recording because the same `??`-on-null mistake would be easy to repeat in the app.

### 2026-09-19 — rev 17 (the write path) ✅
- **Saving never needs the password.** `resealPayload` replaces an envelope's contents
  while keeping its wrapping untouched, so a write uses the file key held since the
  unlock. Nothing keeps a password in memory to write, and the keyring still opens the
  file because its key did not change.
- **The queue survives a reload without storing a secret.** Changes are kept on the
  device as ciphertext for the personal files and already-public JSON for the derived
  ones. Verified: add a card, reload, unlock — the card and the queue are both still
  there. That is what a shop basement with no signal needs.
- The queued copy wins over what GitHub serves, because it has not been published yet.
  Publishing from a second device while changes are queued here is a real conflict, and
  the count and banner put it in front of a person rather than resolving it quietly.
  **Discard** exists for a queue that should not be published.
- **Search translates before it queries.** TCGdex holds Japanese cards under Japanese
  names; "Mega Rayquaza" is mapped through the species table and searched as レックウザ.
  Each word is tried, which is what makes a query that is not itself a species work.
- **Verified the commit flow against the real repository without moving the branch**:
  created blobs, tree and commit objects, then checked the resulting tree — **98 files
  including the nightly price snapshots survive a browser save through `base_tree`**.
  Unreferenced objects are collected, so nothing landed. The one step not exercised is
  the final ref update, which needs a token this machine should not put in a browser.
- End-to-end in the browser: added a card (46 → 47, €1218,97 → €1506,53 paid, FX fetched
  for the purchase date), reloaded, unlocked, found it still queued, deleted it, and the
  figures returned exactly to €1218,97 / €2657,71 / +118 %.
- `watchlist.json` and `pending.json` are now derived by **one shared module** used by
  both the script and the browser — publishing from a laptop and from a phone must not
  produce different files.

  **Left for later:** editing a card in place (delete-and-re-add works today), photo
  upload for pending cards, and value-over-time charts, which need more than one day of
  history.

### 2026-09-19 — rev 16 (collection and wishlist screens) ◐
- **No framework.** Preact was installed and removed within the hour: it broke the build
  on Astro 5.18 with an unresolved `astro:preact:opts`. Written instead in plain
  TypeScript with a ~50-line DOM helper and a store that rebuilds the view on change. At
  a few hundred rows a full rebuild is imperceptible, and it removes every bug that comes
  from patching the DOM by hand. **Deviation from nothing in the plan** — the plan never
  named a framework — but worth recording as a decision rather than an accident.
- **Collection**: search across English *and* Japanese names, filters for set, date
  range, gainers, losers and cards awaiting the catalog, seven sort keys, detail panel.
- **Unpriced cards are never counted as zero.** They are excluded from the value total
  and reported separately — absent and worthless are different things, and averaging them
  together would quietly understate the collection.
- Every price shown carries its source and the timestamp it was read. Two of the sources
  are different markets and a third was checked by hand, so a bare number is not enough.
- **Wishlists**: combined shopping page or per-person blocks, target beside live `avg30`
  with an under/over marker. Balances are computed from the purchases behind them, never
  stored. Friends' cards never enter the collection totals.
- **Found and fixed while building:** the watchlist covered only owned cards, so a wanted
  card had no market price and the target comparison had nothing to compare against;
  the footer printed `GitHub , LinkedIn ,` because JSX newlines became text nodes; the
  heading read "Collection" while the Wishlists tab was open; the combine toggle showed
  for friends, who have one list.
- **The earlier mobile test method was wrong.** Constraining `documentElement` to 360 px
  leaves `vw` units and media queries resolving against the real viewport, so it reported
  overflow that did not exist and would have hidden overflow that did. Re-tested in a
  360 px **iframe**, which has its own viewport: all four pages clean, zero overflow.
  The Phase 2 result was re-verified the same way.
- Thumbnails degrade quietly — TCGdex lists `M6-113` with no artwork today, so a missing
  image and a failed one both end as the same empty frame.

  **What is left of Phase 6**, and it is the part that matters before Japan: add, delete
  and edit cards, the TCGdex picker, the pending path, photo upload, and the write path
  itself — PAT unlock, offline queue, batched commits, *N unsynced* badge. Charts wait
  on more than one day of history.

### 2026-09-19 — rev 15 (vault encrypted and published) ✅
- **The collection is now ciphertext in a public repository**, and opening it needs a
  password. Verified before publishing: no field name, card name, amount, exchange rate
  or password appears anywhere in the five `.enc` files.
- **Envelope format**: `password --PBKDF2(600k)--> wrapping key --unwraps--> AES-256-GCM
  file key --decrypts--> payload`. The indirection is what lets one file be opened by two
  passwords — its owner's and the admin keyring's — and makes a password change a
  re-wrap rather than a re-encryption.
- A wrong password fails on the GCM authentication tag, so there is no separate check to
  get wrong, and callers get `null` rather than an error that would reveal how close a
  guess was.
- **24 encryption tests**, run two ways: against the real vault locally, and in `--self`
  mode against a vault the test builds itself, so **CI proves the isolation property
  without ever holding a secret**. They assert that Tommy's password opens `tommy.enc`
  and none of the other four, that a flipped byte or replaced salt is detected, that the
  same payload never encrypts identically twice, and that the round trip is lossless.
- **Measured before choosing the unlock order.** One PBKDF2 derivation 194 ms, four in
  sequence 642 ms, **four concurrently 804 ms** — parallelising is *slower*, because
  WebCrypto serialises PBKDF2 and only adds overhead. So attempts run in order with the
  keyring first: admin costs one derivation, a friend up to three. Expect roughly four
  times those figures on the S10.
- Verified in a real browser: admin unlocks in **675 ms** and reads 46 cards; `tommy`
  opens only Tommy's list; a wrong password opens nothing and says nothing useful.
- **Batched commit client** built on the Git Data API rather than Contents, because
  Contents writes one commit per file and a shopping session would leave forty behind. It
  never forces a ref — a rejected update means the nightly price job moved the branch, so
  it rebuilds on top of it.
- `admin-commit.mjs` refuses to run if anything under `.local/` has been staged. Git
  history cannot be un-published.
- Public pages still ship **zero JavaScript**; only `/personal` loads any.

  **Reminder, unchanged from §7.3:** `cvalgian` is eight lowercase letters derived from
  your handle. Strong against a generic attacker at 600k iterations, weak against a
  wordlist built from your name. The exposure is read-only and offline — a guess can read
  the vault, never write to it. Changing it is one command: `npm run data:encrypt` with a
  new password, then `npm run admin:commit`.

### 2026-09-19 — rev 14 (price pipeline live) ✅
- **First reading taken.** 46 cards priced — 43 from TCGdex, 3 from the manual overrides.
  Sum of `avg30` **€2657,71** against **€1218,97** paid, **+118 %**. The series starts
  here and grows one reading a day.
- **History is stored only in immutable files.** `prices/daily/<date>.json` is written
  once and never touched; `latest.json` is a small rewritten pointer. Measured the
  alternative before choosing: one rolling history file costs roughly a hundred times
  more, because git keeps a version per commit — **~1,2 GB a year at 500 cards against
  20 MB** for daily files. Longer ranges will be served by monthly rollups.
- **A partial day is refused, not written.** If more than a fifth of watched cards lose
  their price the job exits non-zero. A partial day looks exactly like a market crash in
  a chart and cannot be told apart from one afterwards.
- **`resolve-pending.mjs` verified against both sides of the Japan case**: `M6-113`
  resolves, `M6a-045` (30th Celebration JP) does not, because TCGdex still has not
  published that set. The job cannot promote a card itself — it holds no key — so it
  publishes the answer and opens an issue.
- **Chained the deploy.** A push made with `GITHUB_TOKEN` does not trigger other
  workflows, so the nightly commit would never have reached the site. `deploy.yml` now
  also runs on `workflow_run` after Prices. Verified: dispatch → snapshot → commit as
  `github-actions[bot]` → deploy → `/data/prices/latest.json` served live.
- Every daily file is validated, not just the newest — a bad snapshot is permanent.
- Fixed on the first real run: `resolutions.json` was being rewritten with only a fresh
  timestamp on quiet days, producing a daily commit line that said nothing.
- **Dropped the FX rates cache.** The rate is looked up once at purchase and frozen into
  the record, so there was nothing for a cached file to do.
- **Open: the calibration week (2026-09-20 → 26).** `npm run data:spot-check` prints
  every field next to a Cardmarket link. `avg30` agreed within 2,3 % and `low` to the
  cent, but `avg7` and `avg1` were out by up to 33 %. Neither appears anywhere in the
  site until seven readings explain why.

### 2026-09-19 — rev 13 (Phase 3 complete) ✅
- **Nothing personal is committed, and `.local/` is gitignored.** The repository is
  public and git history is append-only, so a plaintext commit of purchase prices would
  stay readable forever — including after Phase 5 encrypts the served copies. Migration
  input and output both live under `.local/`.
- **Schemas** (JSON Schema 2020-12) for collection, overrides and watchlist, with
  `additionalProperties: false` throughout. Requirements depend on state: a TCGdex card
  carries its cached display fields, an override-sourced card carries none, a pending
  card must carry its hint. `scripts/test-schemas.mjs` checks 12 rules from both sides.
- **Import reconciles to €1218,97.** Every row verified to equal `amount × rate` to the
  cent. The sheet's own total reads €1218,94 because it sums before rounding; the import
  sums per-row cent values, which is what a ledger should hold. Both are correct, they
  answer different questions — recorded here so the 3-cent gap is never re-investigated.
- Three rows resolved via a fixup table that keeps the reasoning beside the mapping.
- **Variant-aware**: a `variantId` is stored only when that variant is the one Cardmarket
  prices. The two 1996 cards have two unpriced variants each, so storing either id would
  have been meaningless — they fall through to manual overrides instead.
- **Manual prices captured** from Cardmarket for the three unpriced cards. Worth noting
  what they showed: the 1996 Charmander is **from €0,45 but avg30 €12,32**, and Bulbasaur
  **from €0,34 but avg30 €5,30**. That spread is the §4.3 NM caveat made concrete — on
  vintage, "From" is a damaged copy and nowhere near what an NM card is worth.
- **Name table** from PokéAPI in one GraphQL query (1025 species, 35 KB), plus form
  prefixes, owner prefixes and suffixes in `src/lib/card-name.mjs`. Translates 45/45 of
  the collection, including メガレックウザex → Mega Rayquaza ex and Nのレシラム → N's
  Reshiram.
- Added retry with exponential backoff to the TCGdex client after a 503 during the first
  import run. The daily job must not lose a day of history to one blip.
- `data.yml` runs the schema tests and validation on every push and pull request.

  **One decision to re-confirm (§12.4):** `watchlist.json` is public and lists the 43 card
  ids. It carries no owner, no price paid and no target — but since the collection is
  mine, the card list is effectively mine too. That was accepted in rev 7 in exchange for
  the daily job never needing a key. If you would rather close it, the job can read an
  encrypted watchlist with the key in GitHub Actions secrets, which are private and
  server-side. Say so and it changes in Phase 4.

### 2026-09-19 — rev 12 (Phase 2 deployed) ✅
- **Design direction.** The subject is inference work, so the site is built like an
  instrument rather than a brochure: precise, tabular where numbers matter, quiet
  everywhere else. **Spectral** carries prose and display; **IBM Plex Sans** carries the
  interface and every figure, with tabular lining numerals so marks, credits and years
  line up. Both self-hosted via `@fontsource`, so the site makes **no third-party
  requests**.
- **One repeating structure: the ruled row.** Rules delimit rows of an index or a record
  and are drawn nowhere else, so they encode structure instead of decorating. No cards,
  no shadows, no gradients, no pills.
- **One accent, ultramarine** (`#2d3a8c` / `#8b97e8` dark), used for links, the current
  nav item and *cum laude* marks. **Deviation from rev 3's per-section accent plan:**
  sections are told apart by density and structure instead, which is more disciplined and
  leaves the second accent free for the gated Personal area.
- Built `tokens.css`, `base.css`, `BaseLayout`, `SiteHeader`, `SiteFooter`, `RuledIndex`,
  `IndexRow`, `Particulars`, `ExamRecord`, and the three pages.
- **University page**: each degree prints its summary figures and every exam on record.
  **Averages are computed from the exam rows at render time, never stored**, so a figure
  cannot disagree with the table beneath it. The master's record displays its own
  incompleteness rather than hiding it.
- Fixed while reviewing: projects sorted on creation date while displaying last-activity
  year, so the year column read 2026 / 2025 / 2026 — now sorted on the value shown; stray
  spaces before the commas in the footer link list; the display heading was held on one
  line by a non-breaking space and overflowed 360 px.
- **Removed one thing on purpose**: the closing paragraph on the home page repeated what
  the navigation and the new particulars sidebar already said.
- Verified: 360 px with zero horizontal overflow on all three pages; AA contrast both
  themes (muted 5,8:1 light / 6,8:1 dark, accent 9,1:1 / 6,8:1); skip link; visible focus
  rings; reduced motion respected; no client JavaScript.
- Deploy run 35460968445 succeeded. `/`, `/projects`, `/university` all HTTP 200.
- **Still placeholder**: `identity.bio` is my draft (§12.1), and the seven master's marks
  plus the graduation grade are still missing (§13 rev 11).

### 2026-09-19 — rev 11 (transcripts extracted, profile filled)
- **Extracted both transcripts into `src/data/transcripts.json`.** No PDF library was
  available and none was installed; wrote a ~60-line extractor that inflates the content
  streams and reads the text operators directly.
- **Bachelor — complete.** 22 rows, 177 ECTS, weighted average **28,07/30** (≈ 102,9/110)
  excluding the final exam. Two *30 cum laude*: Programming Laboratory and Cloud & Green
  Computing. The transcript totals 177 rather than the expected 180 ECTS; the likeliest
  explanation is an unmarked English-proficiency credit that these exports omit, recorded
  as unconfirmed rather than invented.
- **Master — incomplete, and this matters.** The PDF is a study-plan snapshot dated
  **2021-11-17**, not a final transcript. It records **6 passed exams (51 ECTS, weighted
  average 28,94/30)** and lists the other 7 as *"Currently Attending"* or *"Will attend"*.
  The degree finished in 2023, so **marks for Internet of Things, Computational
  Intelligence and Deep Learning, Multimedia Information Retrieval and Computer Vision,
  Process Mining and Intelligence, Symbolic and Evolutionary AI, Human Language
  Technologies and the Final Examination are not in the repository.** Stored under
  `unrecorded` with credits but no marks. Needed from you, along with the graduation mark.
  *(The 13 rows sum to exactly 120 ECTS, which confirms nothing was lost in extraction.)*
- **Student ID omitted** from the extracted data. Flagged that the PDFs themselves are
  served publicly and still contain it.
- Master's `endYear` set to **2023**.
- **LinkedIn has no About section** — the profile is a top card only, so there was no bio
  to copy. Took what is there: headline *"AI Tech Lead @ Translated | Ex SDE Intern @
  Amazon Luxembourg"*, location Livorno, pronouns he/him. Added an `experience` array with
  Translated and Amazon Luxembourg, **dates left null** rather than guessed. Drafted a
  three-sentence bio from those facts plus this repository, flagged
  `bioStatus: "draft"` with its source recorded — to be replaced with your own words.
- Build and `astro check` still clean.

### 2026-09-19 — rev 10 (Phase 1 deployed) ✅
- Switched Pages `build_type` from `legacy` to `workflow`, then pushed both branches.
  Order mattered: the commit deletes `docs/`, which the legacy config was serving.
- `legacy-angular` pushed as a new remote branch; `master` fast-forwarded
  `cdc4519..1368826`.
- Deploy run **35459651204 succeeded**. https://valegian.github.io/ returns HTTP 200 with
  the new page, and `/resources/bachelor-transcript.pdf` still resolves — the transcript
  URLs survived the move into `public/`.
- Incidental fix: the clone was on an HTTPS remote with no credential helper, so pushes
  failed with *"could not read Username"*. Switched `origin` to SSH, which matches the
  `gh` config already on this machine.
- **Phase 1 closed. Next: Phase 2** — design system and the real public sections. Needs
  the bio copy (§12.1).

### 2026-09-19 — rev 9 (Phase 1 built locally)
- Angular app archived on branch `legacy-angular` at `cdc4519`, the last 2022 commit.
- Stripped Angular: `src/app`, `angular.json`, `karma.conf.js`, the old lockfile,
  `.browserslistrc`, the split tsconfigs, and the committed `docs/` build output.
- Scaffolded **Astro 5.18.2** on Node 22: `package.json`, `astro.config.mjs` (site set,
  no `base` since this is a user-level Pages site), strict tsconfig with `@layouts`,
  `@components` and `@data` aliases, a minimal `BaseLayout.astro` and a placeholder
  `index.astro`. `npm run build` and `npx astro check` both clean, 0 errors.
- Ported `resources/me.json` → `src/data/profile.json`, restructured into
  identity / links / education / experience / skills / projects. 13 projects, the three
  current ones flagged `featured`. Transcripts moved to `public/resources/`, served at
  the paths `profile.json` references. The old favicon was recovered from git into
  `public/`.
- **Left blank rather than invented:** `identity.bio` (flagged
  `bioStatus: "placeholder"`), `education[0].endYear` for the master's, and `experience`
  entirely. Also noted: `me.json` held **no exam or transcript data** — the university
  material in the repo is only the two PDFs plus the university-tagged projects, so
  "keep all university material" currently means exactly that. If you want a real exam
  table in the CV section, that data has to come from you.
- Adjusted the data layout (§6): runtime-fetched files go in `public/data/`, build-time
  content in `src/data/`. Astro serves `public/` verbatim, so the price job writes
  straight to the served path with no copy step.
- Committed locally as `bd375c5`. **Not pushed.**

  **Two approvals needed, and they must happen together.** Pages is currently
  `build_type: legacy`, serving `master` `/docs` — the directory this commit deletes.
  Pushing without switching Pages to `workflow` would take valegian.github.io down until
  the setting changes. The switch is
  `gh api -X PUT repos/ValeGian/ValeGian.github.io/pages -f build_type=workflow`, or the
  Pages settings page.

### 2026-09-19 — rev 8 (bulk importer dropped)
- **Removed the bulk-paste importer, its paste format, and the public card search page**
  added in rev 7. Friends message me a card, I add it with the picker I already use for
  my own. Rev 7 invented tooling for a friction the owner is happy to absorb manually;
  removing it cuts two Phase deliverables and a whole public page. Noted in §8.3 that a
  bulk importer is ~50 lines if it ever becomes tedious.

### 2026-09-19 — rev 7 (read-only friends; server dropped)
- **Friends become read-only, and the Cloudflare Worker is deleted.** The Worker existed
  only because GitHub tokens have no per-path scope, which made autonomous friend edits
  impossible to authorise on a static site. Removing the edit requirement removes the
  requirement itself rather than working around it.
- Deleted permanently: Cloudflare account, Worker source, `wrangler`, Worker secret and
  its yearly rotation, path allowlist, server-side rate limiting, `authProof`/HKDF split,
  409 retry handling, CORS config, and the break-glass script that existed to cover the
  Worker failing. **The whole of rev 6's Phase 5 is gone.**
- **Friend files merged from two into one.** The wishlist/ledger split existed so a
  server could enforce "friends can't touch bought cards" at the path level; with no
  writes to enforce, it has no job. One file per person now holds wanted cards,
  purchases and settlements.
- **Crypto simplified**: the password is now purely a decryption key, since there is
  nowhere to send a proof. A guessed password can read, never write.
- Back to a **browser-held fine-grained PAT** for my own writes (rev 3's design), now the
  only credential in the system. Noted that `contents: write` cannot reach
  `.github/workflows/`, which bounds the worst case further.
- **Added the bulk-paste importer** (§8.3) plus a *Copy request line* button on a public
  card search — the one real cost of read-only friends is that wishlist changes come
  through me, and this turns forty messages into one paste.
- Audit log kept, with its purpose restated: with one writer it exists to catch my own
  mistakes, not other people's.

### 2026-09-19 — rev 6 (audit log analysed)
- Audit log adopted: git stores every revision, but `.enc` diffs are opaque, so
  `scripts/audit.mjs` decrypts each revision and prints a semantic diff.
- Established that it could **not** substitute for the Worker: a log records changes, it
  does not create the ability to make them, and the shared-PAT alternative destroys
  attribution because the Contents API lets the caller set the commit author and defaults
  it to the token owner. *(Superseded by rev 7, which removes the question.)*

### 2026-09-19 — rev 5 (clarifications)
- Corrected an overstatement in rev 4: *writing* never needed a server — I own the repo.
  What friends needed was **per-path authorisation**, which GitHub cannot express.
- Adopted UI-level locking as the presentation: one list, bought cards greyed and locked
  inline, no visible split.

### 2026-09-19 — rev 4 (friend write access, Worker API, encryption)
- Set both GitHub repo descriptions, which were empty:
  - `liteinfer` → *"A lightweight, hackable LLM inference engine built from scratch —
    paged KV cache, prefix caching, tensor parallelism, torch.compile and CUDA graphs,
    each isolated and benchmarkable."*
  - `variantGPT` → *"Research framework for training GPT-2 with interchangeable attention
    mechanisms — MHA, MQA, GQA, sliding-window, linear, sparse (BigBird) and MLA
    (DeepSeek-V2) — compared under identical conditions."*
- Designed client-side encryption: per-file AES-256-GCM key, PBKDF2 600 k, admin keyring.
- Settled: staying on `valegian.github.io`; SpecForge shown on the front page.

### 2026-09-19 — rev 3 (Personal section, wishlists, ledgers)
- **Resolved the last two orphan cards without a photo.** 1996 Japanese cards print the
  National Pokédex number: "Charmander #4" is `PMCG1-014` (dexId 4), "Bulbasaur #1" is
  `PMCG1-001`. `PMCG1-004` is Weedle, dexId 13.
- **Near Mint**: no query change possible; `avg30` is condition-blended, close to NM on
  modern cards, looser on the 1996 ones.
- **Repo growth**: not infinite — 1 GB recommended / 5 GB warning / **1 GB hard cap on
  the published Pages site**. At 500 cards the warning is ~660 years out. Card images are
  never committed.
- **Domain**: free on Pages, registration is not (~€10–15/yr). RDAP-checked;
  `valeriogiannini.com`, `valeriogiannini.dev`, `valegian.dev`, `valegian.com`,
  `vgiannini.dev`, `giannini.dev` all available. Decision: stay put, buy later.
- Designed the Personal area, trip-spend summary, and the 360 × 760 mobile approach.

### 2026-09-19 — rev 2 (price verification, zero-key architecture)
- Verified TCGdex against Cardmarket's own website in a real browser. `low` matched
  exactly once, `avg30` within 0,5–2,3 % twice, `avg1`/`avg7` diverged up to 33 %
  → **headline changed from `trend` to `avg30`**, volatile fields gated.
- Cross-checked tcggo on shared product IDs: identical on €0,02 commons, higher above €3,
  because it reports `lowest_near_mint` while `low` includes damaged copies.
- **Dropped JustTCG from v1** — TCGplayer/USD history spliced onto a Cardmarket/EUR series
  would fabricate a step change.
- Identified the CLK Squirtle on Cardmarket (avg30 €19,53 vs €4,01 paid).
- Measured Japan-trip lag: JP `M6a` absent, EN `30th` catalogued but unpriced, `M6`
  complete and priced. Designed the `pending` state around it.

### 2026-09-19 — rev 1 (initial research)
- Read the spreadsheet via public CSV export — **no auth required, anyone with the link
  can read it**; restrict sharing if unintended.
- Cloned the repo. Angular 12, last commit 2022-10-08, content in `resources/me.json`.
- Evaluated 9 candidate data sources with live calls. Confirmed the RapidAPI BASIC plan is
  blocked from the Japanese catalog (`required_plan: ULTRA`).
- Matched 43/46 rows to TCGdex with EUR prices.
- Baseline: paid **€1218,97**, current value **€2620,56** on `avg30`, **+115 %**.
- Compared GitHub Pages / Cloudflare / Netlify / Vercel → staying on Pages.
