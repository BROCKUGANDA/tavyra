"""Build the TAVYRA championship pitch deck (submission/TAVYRA_Pitch_Deck.pptx).

Regenerate:  python scripts/build-pitch-deck.py
Requires:    python-pptx  (python -m pip install --user python-pptx)

Content rules baked in: every number is labelled measured (synthetic) /
measured (field) / estimated / proposed, demo data is called demo data, and
limitations are stated on-slide rather than discovered by judges.
"""

from pathlib import Path

from pptx import Presentation
from pptx.dml.color import RGBColor
from pptx.enum.text import PP_ALIGN, MSO_ANCHOR
from pptx.util import Inches, Pt

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "submission" / "TAVYRA_Pitch_Deck.pptx"

BG = RGBColor(0x07, 0x15, 0x1C)
ACCENT = RGBColor(0x2E, 0xC4, 0x9E)
MUTED = RGBColor(0x9F, 0xB3, 0xC8)
WHITE = RGBColor(0xF2, 0xF7, 0xF5)
CARD = RGBColor(0x0D, 0x24, 0x30)

prs = Presentation()
prs.slide_width = Inches(13.333)
prs.slide_height = Inches(7.5)
BLANK = prs.slide_layouts[6]


def slide(title, kicker=None):
    s = prs.slides.add_slide(BLANK)
    rect = s.shapes.add_shape(1, 0, 0, prs.slide_width, prs.slide_height)
    rect.fill.solid()
    rect.fill.fore_color.rgb = BG
    rect.line.fill.background()
    y = Inches(0.55)
    if kicker:
        tb = s.shapes.add_textbox(Inches(0.7), y, Inches(11.9), Inches(0.4))
        p = tb.text_frame.paragraphs[0]
        p.text = kicker.upper()
        p.font.size = Pt(13)
        p.font.bold = True
        p.font.color.rgb = ACCENT
        y += Inches(0.45)
    tb = s.shapes.add_textbox(Inches(0.7), y, Inches(11.9), Inches(1.1))
    p = tb.text_frame.paragraphs[0]
    p.text = title
    p.font.size = Pt(40)
    p.font.bold = True
    p.font.color.rgb = WHITE
    return s


def bullets(s, items, top=2.0, size=21, width=11.9):
    tb = s.shapes.add_textbox(Inches(0.7), Inches(top), Inches(width), Inches(5.2))
    tf = tb.text_frame
    tf.word_wrap = True
    for i, item in enumerate(items):
        p = tf.paragraphs[0] if i == 0 else tf.add_paragraph()
        if isinstance(item, tuple):
            lead, rest = item
            run = p.add_run()
            run.text = "▸ " + lead + " "
            run.font.size = Pt(size)
            run.font.bold = True
            run.font.color.rgb = ACCENT
            run2 = p.add_run()
            run2.text = rest
            run2.font.size = Pt(size)
            run2.font.color.rgb = WHITE
        else:
            p.text = "▸ " + item
            p.font.size = Pt(size)
            p.font.color.rgb = WHITE
        p.space_after = Pt(14)
    return tb


def foot(s, n, note):
    tb = s.shapes.add_textbox(Inches(0.7), Inches(7.0), Inches(11.9), Inches(0.35))
    p = tb.text_frame.paragraphs[0]
    p.text = f"TAVYRA · Create AI Agents Championship — Best Societal AI Agent   |   {n}/10"
    p.font.size = Pt(11)
    p.font.color.rgb = MUTED
    s.notes_slide.placeholders[1].text = note


def card_row(s, cards, top=2.1):
    x = Inches(0.7)
    w = Inches(3.85)
    gap = Inches(0.2)
    for head, body in cards:
        box = s.shapes.add_shape(1, x, Inches(top), w, Inches(3.6))
        box.fill.solid()
        box.fill.fore_color.rgb = CARD
        box.line.color.rgb = ACCENT
        box.line.width = Pt(1.25)
        tf = box.text_frame
        tf.word_wrap = True
        p = tf.paragraphs[0]
        p.text = head
        p.font.size = Pt(21)
        p.font.bold = True
        p.font.color.rgb = ACCENT
        p2 = tf.add_paragraph()
        p2.text = body
        p2.font.size = Pt(16)
        p2.font.color.rgb = WHITE
        p2.space_before = Pt(10)
        x += w + gap


# 1 — Title
s = slide("TAVYRA", kicker="Create AI Agents Championship · Best Societal AI Agent")
bullets(s, [
    ("Tagline:", "Where civic signals become verified action."),
    ("What:", "An accountable AI agent that turns community reports into persistent, private, verifiable cases — proposed by machine, approved by humans, proven by hash chain."),
    ("Team:", "[TEAM NAME — fill before submitting]"),
], top=2.6)
foot(s, 1, "Open with the tagline and the one-sentence definition. State the category and team. Do not claim traction — there is none yet; credibility comes from the live system and honest validation plan.")

# 2 — Problem
s = slide("Reports vanish. Trust goes with them.", kicker="The problem")
bullets(s, [
    ("A resident reports a burst pipe by phone or WhatsApp.", "It is written down somewhere — by someone — and then lives in chat threads and notebooks."),
    ("Nobody can answer:", "\"What happened to my report?\" with a durable, shared record."),
    ("Duplicates dispatch crews twice;", "memory lives in individuals' heads across shifts."),
    ("Personal data sits exposed", "in with the report text, unprotected."),
    ("Status: proposed problem framing", "— December interviews (residents + operators) will evidence or revise this slide. No figures on it yet, deliberately."),
])
foot(s, 2, "This slide is deliberately figure-free. The December field study (protocol in docs/FIELD_VALIDATION_PROTOCOL.md) replaces the qualitative claims with interview evidence and counts. If judges ask 'how big', answer with the study plan and dates, not invented market numbers.")

# 3 — Users
s = slide("Built for the people in the loop", kicker="Users")
card_row(s, [
    ("Residents — free, always", "File a report in under a minute (Arabic/French/Swahili/English intake), get a permanent reference, follow the case to a verified resolution. Personal details can be redacted before storage."),
    ("Operators — the desk", "Triage queue with risk scores and reasons, duplicate flags, templated proposals, one-click approval. The agent drafts; the operator decides."),
    ("Institutions — accountable", "Municipalities, utilities, housing operators: connectors to the systems they already run, and an audit trail that survives staff changes."),
])
foot(s, 3, "Emphasise: residents free by design — no paywall on the societal mission; institutions pay for the operational layer. The workflow was built desk-first: every agent step ends at a human decision point.")

# 4 — Agent design
s = slide("An agent with six tools — and a human on the trigger", kicker="Agent design")
bullets(s, [
    ("SERA receives & normalizes:", "checksum at intake, Unicode cleanup, email/phone redaction before anything is stored."),
    ("ORIN classifies:", "transparent risk score 0–100 with printed reasons (multilingual urgency lexicons: EN/FR/SW/AR)."),
    ("Tools, not chat:", "GIS geocode (Nominatim) when enabled, duplicate search over the reporter's records, proposal drafting, governed work-order dispatch."),
    ("JURIS approves, STEWARD executes, VERA verifies:", "no action executes without a named human approval; every step lands on an append-only hash chain."),
    ("Why deterministic (no LLM at intake)?", "Resident PII + safety content: reproducible, explainable, leaks nothing to a model provider. LLM-assist is roadmap — behind the same approval gate."),
])
foot(s, 4, "Anticipate 'isn't this just workflow software?': the agent plans a multi-step, branching tool sequence per case, halts for approval, executes through governed connectors with receipts, and closes the loop with verified resolutions feeding duplicate evidence. Determinism is the safety story for civic data.")

# 5 — Live proof
s = slide("Not a mockup — watch it run", kicker="Live system")
bullets(s, [
    ("End-to-end today:", "signup → email verification → private intake → persisted case → operator propose/approve/execute → verified resolution → hash-chain check."),
    ("Automated proof:", "that exact lifecycle is an automated browser test (2/2 passing) plus 178 unit/integration/benchmark tests on the production build."),
    ("One-click tour:", "read-only guided demo needs no account, email, or RPC — the resilient fallback that always works on stage."),
    ("Honest bound:", "work-order delivery is real when the operator configures the signed dispatch webhook; otherwise an explicitly-labelled simulation adapter. Blockchain anchoring is built and locally tested, not yet deployed."),
])
foot(s, 5, "Run the live lifecycle if the room allows; the recorded demo (TAVYRA_Pitch_Demo.mp4) is the fallback. State the simulation/or blockchain bounds yourself, in these words, before judges find them — the repo's MAINNET_RELEASE_REPORT says the same.")

# 6 — Validation
s = slide("Measured where we claim it, labelled where we plan it", kicker="Validation")
bullets(s, [
    ("Synthetic corpus [measured, synthetic]:", "14 labelled cases — priority classification 14/14, zero planted email/phone values leaked into stored records, 2,400 runs < 2s."),
    ("NOT field impact.", "The corpus validates internal correctness only. Demo datasets in the product are labelled 'demo' on screen."),
    ("Field study [proposed, pre-registered]:", "December interviews + timed manual-vs-TAVYRA baseline (synthetic cases, counterbalanced). Success thresholds fixed in advance: ≥40% median triage-time cut, 0 PII leaks, ≥80% duplicate precision."),
    ("Every number in this deck carries its label:", "measured (field) / measured (synthetic) / estimated / proposed."),
])
foot(s, 6, "If challenged: the benchmark is tests/agent-benchmark.test.ts; thresholds and templates are in docs/FIELD_VALIDATION_PROTOCOL.md and docs/validation-templates/. Invite the jury to hold us to the pre-registered thresholds at finals.")

# 7 — Business
s = slide("Residents free. Institutions pay for accountability.", kicker="Business potential")
bullets(s, [
    ("Buyer:", "municipal desks, utilities, housing/community operators — organisations with a duty to respond and a need to prove they did."),
    ("Model [proposed]:", "90-day free pilot → Professional per-operator licence (hypothesis: AED 350/seat/month, annual) → Enterprise/government custom terms. To be validated in the field study — no price here is market-tested yet."),
    ("Expansion:", "more desks → more connectors (Integration Fabric, MCP/A2A registries) → more cities on the same registry core."),
    ("Dubai plan:", "entity + trade licence in place to receive the grant; pilot motion in the UAE starts in parallel with the championship, not after it."),
])
foot(s, 7, "Full model, assumptions and kill-risks: docs/BUSINESS_MODEL.md. Stress that pricing is a hypothesis with a validation plan attached. Do not claim customers or LOIs that don't exist; a signed pilot letter, if obtained by January, upgrades this slide with a measured label.")

# 8 — Data protection
s = slide("Privacy is the architecture, not a policy page", kicker="Data protection")
bullets(s, [
    ("Redaction before persistence:", "contact details stripped by default; minimal work-order payloads (no report text ever leaves TAVYRA)."),
    ("Access control:", "server-side RBAC on every route, signed HttpOnly sessions, validated bounded inputs, encrypted connector credentials."),
    ("Tamper-evident record:", "append-only hash-chained events; any edit breaks verification — checkable per case, live."),
    ("Stated limits:", "names/exact addresses are product-guidance-minimised, not auto-redacted; UAE PDPL review is a funded roadmap item."),
])
foot(s, 8, "Walk one case through the chain view if asked. The privacy story is the moat for public-sector buyers and the reason intake is deterministic rather than LLM-based.")

# 9 — Roadmap
s = slide("From functional prototype to city-grade platform", kicker="Roadmap")
bullets(s, [
    ("Months 1–3 (grant):", "complete the field study; first paid pilot desk; Postgres-backed scale-out; independent security review of intake/redaction."),
    ("Months 4–6:", "opt-in LLM-assist summarization behind the approval gate (no PII to provider by default); Proof Relay on testnet with third-party verification."),
    ("Months 7–12:", "second segment (utilities/housing), PDPL programme, mainnet anchoring only after independent review."),
    ("Scale honesty:", "single-node SQLite + in-memory rate limits today; migration paths are configuration-level (Prisma provider, shared stores), named not hidden."),
])
foot(s, 9, "Each roadmap item maps to a funding-use line on the next slide. The blockchain item is deliberately last and gated: anchoring follows audit, never precedes it.")

# 10 — Ask
s = slide("Build it in Dubai, for the world", kicker="The ask")
bullets(s, [
    ("Funding use [proposed]:", "35% engineering & scale-out · 25% pilot deployments & onboarding · 15% security/privacy review · 15% Dubai entity & compliance · 10% contingency."),
    ("What the grant buys:", "a measured pilot, an audited intake core, and a second city — not more demo polish."),
    ("Team:", "[names, roles, lead applicant — fill before submitting]"),
    ("TAVYRA — where civic signals become verified action.", "Live demo: one click from the landing page."),
])
foot(s, 10, "Close by inviting the jury to run the tour or the lifecycle live. Percentages are proposed allocation, to be finalised against pilot costs; say so.")

OUT.parent.mkdir(parents=True, exist_ok=True)
prs.save(OUT)
print(f"wrote {OUT} ({sum(1 for _ in prs.slides)} slides)")
