# Shopwright motion explainer — text alternative

**File:** `shopwright-motion.mp4` / `.webm` / `.gif`
**Length:** 36 seconds
**Frame size:** 1920x1080, 30 fps
**Audio:** none. The video is silent; on-screen captions carry the meaning.

---

## Summary

A silent, 36-second motion explainer for the open-source agent skill **Shopwright**,
built entirely from original code-drawn shapes on a dark, warm premium palette. It
opens on a single shopper's sentence — "Build a premium store for hand-made leather
bags" — typing itself into a terminal-style prompt field, then shows the skill
inferring industry, price tier and primary action from that one line. The workflow
then appears as a connected graph of twenty labelled modules that light up and link
in sequence, four design tokens bloom outward and resolve into an abstract storefront
wireframe, a security shield draws itself while a checklist ticks row by row and
honestly ends on two rows marked *not verified*, and a schema of five tables connects
to five roles through read and write permissions. The film closes on the Shopwright
wordmark and the line "One sentence. A complete store. An honest report."

---

## Full description, scene by scene

### 0:00 – 0:01 — Fade in

The screen is near-black and warms into a dark brown-to-amber gradient overlaid with a
faint 48-pixel grid. Two large, soft amber glows sit in the upper right and lower left
and drift almost imperceptibly across the 36 seconds.

### 0:01 – 0:06 — Scene 1: The brief

Top left, a small monospaced label reads **"01 — THE BRIEF"**. Centre screen, the words
**"STORE REQUEST"** appear in small tracked capitals. Beneath them a wide, rounded
terminal-style prompt field slides up and settles, marked on its left edge by a
vertical amber bar and led by an amber chevron. Inside the field a monospaced
sentence types itself character by character, with a soft amber caret breathing at the
end of the line:

> Build a premium store for hand-made leather bags

When the sentence is complete, three small cards rise in sequence beneath the field.
Each carries a tiny tracked label and a value, showing what the skill inferred from
that single line: **INDUSTRY — leather goods**, **PRICE TIER — premium**, and
**PRIMARY ACTION — add to cart**.

Caption along the bottom: *"One sentence in. Everything else inferred."*

### 0:06 – 0:13 — Scene 2: The pipeline

Top left, the label changes to **"02 — THE PIPELINE"**; top right, a summary reads
**"13 STEPS · 20 MODULES"**. Twenty labelled cards appear one after another across
five rows, arranged as a serpentine: left to right, then right to left, and so on.
An amber connector draws itself from each card to the next, so the workflow reads as
one continuous chain. The cards light up as they land, their borders and index numbers
turning amber while their labels brighten from grey to white.

The twenty stage names, in order, are: **discovery, brand, IA, catalogue, cart,
checkout, payments, inventory, accounts, admin, content, SEO, performance,
accessibility, i18n, analytics, email, legal, deploy, QA**.

Caption: *"Twenty modules, in order, from discovery to QA."*

### 0:13 – 0:20 — Scene 3: The design system

The label changes to **"03 — THE DESIGN SYSTEM"**. On the left, four small cards arrive
in a column, each with an original drawn swatch: a filled amber square for **COLOUR
— amber 600**, the letters "Aa" in serif for **TYPE — display serif**, a row of thin
bars for **SPACING — 4px base**, and a rounded square outline for **RADIUS —
8 · 16 · 24**. On the right, a large abstract storefront wireframe appears as a browser
frame containing a chrome bar, a headline, body lines, a media block, a call-to-action
button and a row of four product blocks. Every element is a plain rectangle, bar or
outline — no photographs, no logos, no real site.

Then each token card flies out of the column and into the wireframe, and the thing it
names changes: the amber call-to-action and the accent rule appear (**colour**), the
headline bars fill in (**type**), the four product blocks spread apart (**spacing**),
and every block's corners soften from square to rounded (**radius**).

Caption: *"A handful of tokens bloom into a whole storefront."*

### 0:20 – 0:27 — Scene 4: The security gate

The label changes to **"04 — THE SECURITY GATE"**. On the left, a large amber shield
outline draws itself around a white padlock. On the right, under the heading
**"SECURITY CHECKLIST"**, six rows tick one at a time, each tick drawing itself as a
check mark, and each row then resolving to a status chip on the right:

1. Row-level security on every table — **verified**
2. Server-side permission checks — **verified**
3. Input validated at the boundary — **verified**
4. Payment webhooks signed and idempotent — **verified**
5. Live payment provider keys — **not verified**
6. Production deployment — **not verified**

Verified rows carry a solid amber chip. The two unverified rows carry a dashed,
outlined chip with a hollow ring marker instead of a tick. In the final beat the other
five rows dim back and the last row — *Production deployment — not verified* — holds
the focus, with a note beneath it reading:

> No deployment credentials here. Reported, not hidden.

This is deliberate. The film does not present every check as passing.

Caption: *"Every line is verified — or reported as unverified."*

### 0:27 – 0:32 — Scene 5: Data and roles

The label changes to **"05 — DATA & ROLES"**. On the left, under **"TABLES"**, five
table cards stack: **products** (`id · title · price`), **orders** (`id · total · status`),
**customers** (`id · email`), **staff** (`id · role`) and **audit_log** (`id · actor · at`).
On the right, under **"ROLES"**, five role chips stack: **customer**, **support**,
**product manager**, **order manager** and **owner**. Thirteen curved links then draw
themselves between the two columns, each leaving its table at its own point so the
lines never stack. Thin grey lines mean **read**; thicker amber lines with an
arrowhead mean **read + write**. A small legend below states the two.

Caption: *"Row-level rules decide who reads and who writes."*

### 0:32 – 0:36 — Scene 6: Title card

The label changes to **"06 — SHOPWRIGHT"**. A small original mark scales in above
centre: a rounded white frame with a solid header bar, three blocks in amber and two
greys, and a baseline rule ending in an amber dot. Below it the wordmark **Shopwright**
arrives letter by letter in a large serif — "Shop" in warm white, "wright" in amber.
A thin amber rule draws out beneath it, and the closing line fades in:

> One sentence. A complete store. An honest report.

with the final three words in amber. The whole card then fades smoothly to dark ink.

Caption: *"Built from code. Verified before it is claimed."*

---

## Notes for anyone reproducing or reviewing this

- The video contains **no audio track at all** — the MP4 and WebM each carry a single
  video stream and no audio stream.
- Nothing in the film flashes, strobes or pulses at a rate that could trigger a
  photosensitivity response. The only continuous motion is a very slow glow drift and
  a soft caret breathing.
- All text sits inside a 96-pixel safe margin on every edge.
- Every mark, shape, gradient and caption is original and generated in code. There are
  no screenshots of any site, no third-party logos, no stock footage and no music.
