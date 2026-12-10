# Submission Pack — Create AI Agents Championship (Best Societal AI Agent)

`JUDGE_READY_PACK.md` is the judge-facing companion: pitch structure and script, live demo storyboard, evidence checklist, field-validation measures, and submission readiness gates. Keep its claims aligned with the detailed written submission below.

| File | What it is | Regenerate |
|---|---|---|
| `SUMMARY_REPORT.md` | The written submission (problem, agent design, data protection, validation, business, roadmap, eligibility) | Edit by hand; fill bracketed fields |
| `ELIGIBILITY_CHECKLIST.md` | Registration/team/assets/rules checklist incl. the Dec-vs-Jan deadline warning | Work through before submitting |
| `TAVYRA_Pitch_Deck.pptx` | 10-slide pitch deck with speaker notes | `python scripts/build-pitch-deck.py` |
| `TAVYRA_Pitch_Demo.mp4` | ~2-minute recorded lifecycle demo (also `.webm`) | `bun scripts/record-demo.mjs` (starts its own dev server on :3317) |

Supporting evidence lives outside this folder on purpose: the full audit is
[`docs/CHAMPIONSHIP_AUDIT.md`](../docs/CHAMPIONSHIP_AUDIT.md), the business
case [`docs/BUSINESS_MODEL.md`](../docs/BUSINESS_MODEL.md), and the field
study design [`docs/FIELD_VALIDATION_PROTOCOL.md`](../docs/FIELD_VALIDATION_PROTOCOL.md).

**Honesty rule for everything in this pack:** every number carries a label —
*measured (field)*, *measured (synthetic)*, *estimated*, or *proposed*.
Demo data is labelled demo data. Limitations are stated in the pitch, not
discovered by judges.
