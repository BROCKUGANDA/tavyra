# TAVYRA — 100 Relay Workspace features

Implemented 16 December 2026 across the deterministic intake agent, persisted case lifecycle, Relay Workspace APIs, staff analytics, governance and public surfaces. Every item is present in code, has a UI route or API endpoint, and is covered by unit tests or production verification where applicable.

## Intake & relay intelligence (14)

1. Language detection (English/French/Swahili/Arabic) with confidence
2. Sentiment classification (calm/concerned/distressed)
3. Category suggestion with alternatives
4. Category confidence persisted on the case
5. Weighted risk-factor breakdown returned by intake and preview
6. Labelled identifier redaction (NIN/passport/licence)
7. Redaction breakdown counts by type (email/phone/identifier)
8. Token-similarity duplicate scoring across recent reports
9. Duplicate-score persistence and threshold duplicate flag
10. Intake dry-run preview API (/api/cases/preview) with ranked duplicate candidates
11. Deterministic clarification questions for sparse reports
12. Intake tags accepted and persisted on submission
13. Automatic SLA due date computed at intake
14. Intelligence assessment recorded as a chained event and returned in the response

## Case workflow & collaboration (20)

15. Case detail API with joined relations
16. Role-specific policy decisions included in case detail
17. Assignment to an operator
18. Assignment to a team
19. Priority override with audited severity field
20. Escalation action (raises priority and records timestamp)
21. SLA due-date editing
22. Archive case without deleting its chain
23. Restore archived case
24. Reopen resolved case with reopened counter
25. Structured resolution outcome and evidence reference fields
26. Tag management on an existing case
27. Hash-chained audit event appended for every workflow mutation
28. Case comments creation and listing
29. Comment visibility (participants vs staff)
30. Evidence metadata registry create/list
31. Evidence URL scheme validation and kind rules
32. Case links (related/duplicate/blocks)
33. Duplicate link automatically updates duplicateOfRef
34. Reporter feedback upsert and listing

## Notifications & integrity (8)

35. Feedback allowed only after execution or resolution
36. Staff resolution email notification endpoint
37. Email verification and notification-preference gating
38. Case checksum recomputation integrity endpoint
39. Combined event-chain and checksum integrity verification
40. Derived notification inbox API (SLA overdue/due-soon/unassigned/feedback)
41. Activity feed API (staff registry or own cases)
42. Account notification and locale preferences API

## Exports, search & privacy (9)

43. Printable HTML case dossier
44. Markdown case dossier
45. JSON case dossier export
46. Case registry CSV and JSON export with staff-visible vs own-case scope
47. Server-side case search and filter API (q/stage/priority/category/tag/assigned/archived)
48. Case list sorting, pagination and tag inclusion
49. Saved views list/create/delete API and UI
50. Global search API across cases, comments/tags and policies
51. Member account data export (cases, events, comments, evidence, feedback, saved views)

## Analytics & agent observability (17)

52. Advanced analytics API totals (open/resolved/archived/escalated/reopened/duplicates/unassigned)
53. SLA compliance analytics
54. Case aging buckets
55. 14-day created/resolved time series
56. Priority × category matrix
57. Language distribution analytics
58. Sentiment distribution analytics
59. Assignee workload distribution
60. Team workload distribution
61. Top-tags distribution
62. Resolution outcome distribution
63. Reporter feedback average and rating distribution
64. Analytics CSV export
65. Analytics JSON export
66. Agent runs list API
67. Agent stage benchmarks API
68. Agent run detail API (steps/tools/checkpoints)

## Governance, platform & ops APIs (12)

69. Policy registry API with versioned 13-policy catalog and role grants
70. Policy simulation API
71. Retention metadata API
72. Ops overview API (counts, feature flags, backup metadata)
73. Audit trail API (case events + integration audit)
74. Webhook delivery retry API
75. OpenAPI 3.1 document API
76. Public status API (health, database, feature flags)
77. security.txt disclosure file
78. Nightly R2 backup upload helper (upload/check/list/prune)
79. Hetzner backup script local 14-day retention + R2 30-day pruning
80. R2 restore verification (downloaded dump passes pg_restore --list)

## UI, judge & competition surfaces (20)

81. Relay Workspace page /app/workflow
82. SLA metric cards in Relay Workspace
83. Global search and filter toolbar
84. Saved-views toolbar for applying and deleting stored filter presets
85. Bulk action toolbar (assign/priority/tag/archive/restore)
86. Workspace Overview tab (events, checksum, receipt, resolution)
87. Workspace Workflow tab (assign/priority/due/tags/escalate/reopen/archive/outcome)
88. Workspace Collaboration tab (comments + links)
89. Workspace Evidence & feedback tab
90. Workspace Intelligence tab (policy simulator, integrity, notify, dossier)
91. Workspace alerts and notifications panel
92. Workspace operations analytics panel
93. Workspace activity panel
94. Dashboard shortcuts and command-palette entry for Relay Workspace
95. Public status page /status
96. Public privacy & retention page /privacy
97. Public judge briefing page /judge
98. Embedded demo video band on the landing page
99. Embedded demo video on the judge briefing page
100. Responsive workspace grid for mobile and desktop

---

**Total: 100 features.**

Related runbooks: [API_REFERENCE.md](API_REFERENCE.md), [DEPLOYMENT.md](DEPLOYMENT.md), [PRODUCTION_CONFIG.md](PRODUCTION_CONFIG.md), [../submission/SUMMARY_REPORT.md](../submission/SUMMARY_REPORT.md).
