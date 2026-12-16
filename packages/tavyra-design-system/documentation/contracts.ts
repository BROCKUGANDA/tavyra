/**
 * TAVYRA component contracts — the documented props, variants, states,
 * responsive behaviour and accessibility contract for every production
 * component. Rendered in the design-system portal (`/design-system/components`)
 * and asserted by `packages/tavyra-design-system/tests/documentation.test.ts`.
 */

export type ContractCategory =
  | "navigation"
  | "data"
  | "operations"
  | "agent"
  | "evidence"
  | "integration"
  | "blockchain"
  | "feedback"
  | "primitives";

export interface ComponentContract {
  name: string;
  category: ContractCategory;
  props: string;
  variants: readonly string[];
  states: readonly string[];
  responsive: string;
  accessibility: string;
}

export const COMPONENT_CONTRACTS: readonly ComponentContract[] = [
  // ------------------------------- Navigation -------------------------------
  { name: "CommandNavigation", category: "navigation", props: "sections, active, onNavigate, glyphNav?, onGlyphNav?, collapsed, onToggle, footer?", variants: ["expanded", "collapsed", "glyph-mode"], states: ["active", "hover", "focus", "collapsed"], responsive: "Desktop rail 264px / 64px; mobile uses MobileNavigation drawer", accessibility: "nav landmark labelled 'Primary', aria-current='page', 40px rows, focus-visible ring" },
  { name: "Sidebar", category: "navigation", props: "label?, className?, children", variants: ["default"], states: ["visible ≥768px", "hidden <768px"], responsive: "Hidden on mobile; shown from md breakpoint", accessibility: "aside landmark with accessible label" },
  { name: "Topbar", category: "navigation", props: "breadcrumbs, actions?, workspace, workspaces, onWorkspace, onOpenPalette", variants: ["default"], states: ["default", "with actions"], responsive: "Breadcrumbs hide below sm; palette shortcut shrinks to icon", accessibility: "header landmark, breadcrumb nav, labelled command-palette button" },
  { name: "WorkspaceSwitcher", category: "navigation", props: "current, workspaces, open, setOpen, onSelect", variants: ["closed", "open listbox"], states: ["open", "closed", "selected option"], responsive: "Label hidden on small screens; menu 240px wide", accessibility: "aria-haspopup='listbox', aria-expanded, role='option', aria-selected, arrow/Home/End/Escape keys" },
  { name: "Breadcrumbs", category: "navigation", props: "crumbs, label?, className?", variants: ["default"], states: ["current page", "ancestor"], responsive: "Truncates on narrow containers", accessibility: "nav aria-label='Breadcrumb', ordered list, aria-current='page' on last item" },
  { name: "ContextualNavigation", category: "navigation", props: "title, items, activeId, onSelect", variants: ["default"], states: ["active", "hover", "focus"], responsive: "Full-width rows in any panel or sheet", accessibility: "nav landmark labelled by title, aria-current='page', 40px rows, focus-visible ring" },

  // ---------------------------------- Data ----------------------------------
  { name: "DataGrid", category: "data", props: "columns, rows, density?, loading?, empty?, onRowClick?, selectedId?, caption?, ariaLabel, renderMobileRow?", variants: ["comfortable", "compact", "dense", "responsive cards"], states: ["loading", "empty", "sorted asc/desc", "selected", "hover", "focus"], responsive: "Horizontal scroll on narrow screens; with renderMobileRow the table hides below md and card list renders", accessibility: "table aria-label, caption, scope='col', aria-sort, keyboard row activation Enter/Space, aria-selected, mobile list aria-label" },
  { name: "EvidenceTable", category: "data", props: "rows, selectedId?, onSelect?, caption?", variants: ["compact table", "mobile cards"], states: ["loading", "empty", "sorted", "selected"], responsive: "Table ≥768px; stacked evidence cards <768px", accessibility: "aria-label 'Evidence register', captioned table, status text + colour, keyboard-selectable mobile cards" },
  { name: "Timeline", category: "data", props: "events, glyphMode?", variants: ["default", "glyph"], states: ["tone: neutral/info/success/warning/danger/pending", "with/without body"], responsive: "Vertical rail at all widths", accessibility: "Ordered list, status conveyed by icon+text+colour, timestamps in mono" },
  { name: "MetricCard", category: "data", props: "metric, loading?", variants: ["default", "loading"], states: ["positive/negative delta", "loading skeleton"], responsive: "Fluid card in 1–4 column grids", accessibility: "Value and delta exposed as text; loading uses TvSkeleton" },
  { name: "ChartPanel", category: "data", props: "title, description?, series, xKey, yKeys, kind?, loading?, error?, empty?, height?, footnote?", variants: ["area", "bar"], states: ["loading", "error", "empty", "ready"], responsive: "ResponsiveContainer fills card; height fixed per prop", accessibility: "Chart container role='img' with described-by; includes sr-only data table with caption" },
  { name: "FilterBuilder", category: "data", props: "fields, rules, onChange, onApply?, onClear?, label?", variants: ["empty", "rules"], states: ["add/remove/update", "apply disabled without handler"], responsive: "Rules wrap onto multiple lines on mobile", accessibility: "section aria-label, each select/input has aria-label including rule index, keyboard-native controls" },
  { name: "SearchPanel", category: "data", props: "value, onChange, placeholder?", variants: ["default"], states: ["empty", "typing"], responsive: "Full-width input within container", accessibility: "Labelled search input with icon aria-hidden" },

  // ------------------------------- Operations --------------------------------
  { name: "CaseCard", category: "operations", props: "c, onOpen?, selected?", variants: ["default", "selected"], states: ["hover", "selected"], responsive: "Fluid card in list", accessibility: "Button semantics when onOpen provided; aria-pressed/selected state; priority text + colour" },
  { name: "CaseWorkspace", category: "operations", props: "caseRef, title, category, location, priority, status, privacyProtected?, children?", variants: ["default"], states: ["resolved/approval/info status tones", "privacy protected"], responsive: "Full-width panel or inside MobileCaseWorkspace full drawer", accessibility: "section landmark, heading hierarchy, status badges carry text" },
  { name: "AssignmentPanel", category: "operations", props: "org, operator, deadline, onReassign?", variants: ["default"], states: ["with/without reassign action"], responsive: "Stacked content in narrow panels", accessibility: "Labelled action button, text metadata" },
  { name: "ActionApprovalPanel", category: "operations", props: "request, onApprove?, onReject?, onModify?, busy?", variants: ["default reversible", "irreversible confirmation"], states: ["idle", "confirming", "busy"], responsive: "Footer actions wrap; mobile uses MobileApprovalExperience sheet", accessibility: "section aria-label, risk badge text, explicit irreversible confirmation, focusable native buttons" },
  { name: "ResolutionCard", category: "operations", props: "caseRef, verifiedBy, outcome, verifiedAt, notes", variants: ["verified", "pending"], states: ["verified", "pending"], responsive: "Fluid card", accessibility: "Text status (never colour only), definition-like metadata" },
  { name: "WorkOrderCard", category: "operations", props: "ref_, system, status, syncedAt, detail", variants: ["default"], states: ["synced", "pending", "detail"], responsive: "Fluid card", accessibility: "Mono reference, explicit status text" },

  // ---------------------------------- Agent ----------------------------------
  { name: "AgentIdentityCard", category: "agent", props: "glyph, name, role, status, activeRuns, queue, avgDuration, successRate, onOpen?", variants: ["active", "idle", "degraded", "offline"], states: ["active", "idle", "degraded", "offline", "hover"], responsive: "Fluid card in grid/list", accessibility: "Glyph aria-hidden, name/role/status text, numeric stats in mono, button semantics when interactive" },
  { name: "AgentStatus", category: "agent", props: "glyph, name, stage, detail?, live?", variants: ["live", "static"], states: ["live", "idle"], responsive: "Inline row", accessibility: "Status text + glyph, live state does not rely on animation" },
  { name: "AgentExecutionTrace", category: "agent", props: "steps", variants: ["default"], states: ["done", "active", "pending", "failed", "skipped"], responsive: "Vertical list", accessibility: "Ordered list, status icons paired with text" },
  { name: "AgentTaskPanel", category: "agent", props: "glyph, agent, task, stages, currentStage, approvalNeeded?", variants: ["default", "approval needed"], states: ["progress", "approval waiting"], responsive: "Fluid panel", accessibility: "Stage list text + colour, approval badge text" },
  { name: "AgentPermissionPanel", category: "agent", props: "permissions", variants: ["default"], states: ["read", "draft", "write", "consequential"], responsive: "Fluid list", accessibility: "Permission level exposed as text badge, not colour alone" },

  // --------------------------------- Evidence --------------------------------
  { name: "EvidenceViewer", category: "evidence", props: "evidence, children?", variants: ["default"], states: ["verified", "pending", "failed", "corroborated"], responsive: "Fluid card; full drawer on mobile", accessibility: "article aria-label, status text + colour, checksum mono, metadata list" },
  { name: "ProvenanceTimeline", category: "evidence", props: "events", variants: ["default"], states: ["event tones"], responsive: "Vertical rail", accessibility: "Ordered list with status text" },
  { name: "VerificationReceipt", category: "evidence", props: "id, verifiedAt, verifier, method, result", variants: ["passed", "pending"], states: ["passed", "pending"], responsive: "Fluid card", accessibility: "Result text + badge, mono identifiers" },
  { name: "EvidenceComparison", category: "evidence", props: "a, b", variants: ["default"], states: ["match", "mismatch"], responsive: "Two-column grid stacks on mobile", accessibility: "Both sides labelled with text values" },
  { name: "ChainOfCustodyPanel", category: "evidence", props: "steps", variants: ["default"], states: ["recorded steps"], responsive: "Vertical list", accessibility: "Ordered list, actor/action/time as text, hashes mono" },

  // -------------------------------- Integration ------------------------------
  { name: "ConnectorCard", category: "integration", props: "name, category, state, glyphIcon, latency?, syncLag?, lastError?, onConfigure?", variants: ["connected", "degraded", "auth_expired", "suspended", "testing", "draft", "disconnected"], states: ["default", "with error", "configure action"], responsive: "Fluid card", accessibility: "Status badge text, icon aria-hidden, labelled configure button" },
  { name: "IntegrationStatus", category: "integration", props: "state", variants: ["connected", "degraded", "auth_expired", "suspended", "testing", "draft", "disconnected"], states: ["all seven states"], responsive: "Inline badge", accessibility: "Text label + dot + colour (never colour alone)" },
  { name: "ConnectionWizard", category: "integration", props: "connectors, open, onOpenChange, onComplete?", variants: ["choose", "credentials", "review"], states: ["step 1/2/3", "no connectors", "disabled next"], responsive: "Dialog max-width 560px; full-width on small screens via viewport width calc", accessibility: "Dialog title/description, radiogroup for connectors, labelled form fields, password input autocomplete off" },
  { name: "WebhookInspector", category: "integration", props: "event, signatureValid, receivedAt, payloadPreview, tenantMatch", variants: ["valid", "invalid"], states: ["signature valid/invalid", "tenant match/mismatch"], responsive: "Fluid card with scrollable payload", accessibility: "Status badges carry text, pre block readable and scrollable" },
  { name: "MappingStudio", category: "integration", props: "connectorName, canonicalFields, initialRules?, sampleRecord?, onSave?, onTest?", variants: ["empty rules", "rules editor"], states: ["add/remove rule", "test disabled without handler", "save disabled without handler"], responsive: "Rule rows wrap on mobile", accessibility: "section aria-label, every input/select aria-labelled with rule index" },
  { name: "APIExecutionTrace", category: "integration", props: "traceId, steps", variants: ["default"], states: ["succeeded", "failed", "pending", "skipped"], responsive: "Vertical list", accessibility: "section aria-label, ordered list, status icon + text + badge, mono traceId/timestamps" },

  // -------------------------------- Blockchain -------------------------------
  { name: "ChainIdentity", category: "blockchain", props: "chain, address, protocol", variants: ["ethereum", "solana"], states: ["configured"], responsive: "Inline row", accessibility: "Address/protocol as text, glyph decorative" },
  { name: "ProofAnchorCard", category: "blockchain", props: "batch, chain, txHash, state, confirmations, finality?", variants: ["pending", "submitted", "confirmed", "finalized"], states: ["all anchoring states"], responsive: "Fluid card", accessibility: "State text + badge, mono hashes" },
  { name: "MerkleProofViewer", category: "blockchain", props: "root, leaves, path", variants: ["default"], states: ["expanded proof path"], responsive: "Scrollable hash rows", accessibility: "Hashes in mono, side labels L/R as text" },
  { name: "TransactionTimeline", category: "blockchain", props: "txs", variants: ["default"], states: ["pending/succeeded/failed"], responsive: "Vertical list", accessibility: "Ordered list, state text" },
  { name: "FinalityIndicator", category: "blockchain", props: "state, confirmations, required", variants: ["pending", "submitted", "confirmed", "finalized"], states: ["all finality states"], responsive: "Inline meter", accessibility: "Progress conveyed by text counts plus bar, not colour alone" },

  // --------------------------------- Feedback --------------------------------
  { name: "Toast", category: "feedback", props: "ToastProvider children; useToast().push({title, body?, tone})", variants: ["info", "success", "warning", "danger"], states: ["enter", "visible", "dismissed"], responsive: "Bottom-right stack, max width min(420px, 100vw−24px), safe-area aware", accessibility: "role='status' region, text tone labels, dismiss button labelled" },
  { name: "Alert", category: "feedback", props: "TvAlert tone?, title, body?, action?", variants: ["info", "success", "warning", "danger"], states: ["default", "with action"], responsive: "Fluid block", accessibility: "Tone icon + text, no colour-only meaning" },
  { name: "Dialog", category: "feedback", props: "TvDialog open, onOpenChange, title, description?, children?, footer?, size?", variants: ["md", "lg"], states: ["open", "closed"], responsive: "Width calc(100vw−32px) capped at 560/760px, max-height 86vh scroll", accessibility: "Radix dialog role, focus trap, ESC close, title/description wired, labelled close button" },
  { name: "Drawer", category: "feedback", props: "TvDrawer open, onOpenChange, title, children, side?, size?", variants: ["left", "right", "default width", "full width"], states: ["open", "closed"], responsive: "Default min(360px, 88vw); full uses w-screen for mobile surfaces", accessibility: "Radix dialog role, focus trap, ESC close, labelled close button" },
  { name: "CommandPalette", category: "feedback", props: "open, onOpenChange, commands; useCommandPalette(open,setOpen)", variants: ["default"], states: ["open", "filtered", "empty"], responsive: "Width min(640px, 100vw−32px) at 16vh top", accessibility: "Combobox/listbox keyboard navigation, ESC close, focus restored" },
  { name: "Skeleton", category: "feedback", props: "TvSkeleton className?, rounded?, style?", variants: ["default"], states: ["shimmer", "reduced motion static"], responsive: "Fluid block", accessibility: "aria-busy on containing loading regions; skeleton itself decorative" },
  { name: "EmptyState", category: "feedback", props: "icon?, title, body?, action?", variants: ["default"], states: ["with/without action"], responsive: "Centred stack", accessibility: "Heading + body text, action is a native button/link" },
  { name: "ErrorBoundary", category: "feedback", props: "TvErrorBoundary children, code?, label?, fallback?, onError?; SceneErrorBoundary; ConnectorBoundary", variants: ["component", "3D scene", "connector"], states: ["normal", "error fallback", "retry"], responsive: "Compact fallback for widgets; scene keeps static projection", accessibility: "ErrorState role='alert', aria-live assertive, retry button" },
  { name: "LoadingBoundary", category: "feedback", props: "children, fallback?, errorCode?", variants: ["dashboard skeleton fallback"], states: ["loading", "ready", "error"], responsive: "Skeleton preserves layout blocks", accessibility: "Suspense fallback is RouteSkeleton (aria-busy), error boundary renders ErrorState" },

  // -------------------------------- Primitives -------------------------------
  { name: "Button (TvButton)", category: "primitives", props: "variant?, size?, icon?, iconEnd?, loading?, haptic?, full?, onClick, disabled, ...button", variants: ["primary", "secondary", "ghost", "danger", "accentOutline", "sm/md/lg"], states: ["default", "hover", "active", "focus", "disabled", "loading"], responsive: "Auto width or full prop; coarse-pointer 44px target", accessibility: "Native button, focus-visible ring, disabled semantics" },
  { name: "TvIconButton", category: "primitives", props: "icon, label, variant?, size?, onClick, ...button", variants: ["ghost", "secondary"], states: ["hover", "focus", "disabled"], responsive: "Fixed square target; 48px used for mobile FAB", accessibility: "Required aria-label + title, decorative icon aria-hidden" },
  { name: "TvInput", category: "primitives", props: "className?, invalid?, ...input", variants: ["text/number/etc."], states: ["default", "focus", "invalid", "disabled"], responsive: "Fluid width", accessibility: "Native input, aria-invalid on invalid, paired with TvLabel/TvField" },
  { name: "TvTextarea", category: "primitives", props: "className?, invalid?, ...textarea", variants: ["multi-line"], states: ["default", "focus", "invalid", "disabled"], responsive: "Fluid width", accessibility: "Native textarea, aria-invalid" },
  { name: "TvSelect", category: "primitives", props: "className?, children, ...select", variants: ["native select"], states: ["default", "focus", "disabled"], responsive: "Fluid width", accessibility: "Native select with label/aria-label" },
  { name: "TvSwitch", category: "primitives", props: "checked, onCheckedChange, label, disabled?", variants: ["on", "off"], states: ["checked", "unchecked", "focus", "disabled"], responsive: "Inline control", accessibility: "role='switch', aria-checked, accessible label" },
  { name: "TvCheckbox", category: "primitives", props: "checked, onCheckedChange, label, disabled?", variants: ["checked", "unchecked"], states: ["checked", "unchecked", "focus", "disabled"], responsive: "Inline control", accessibility: "Checkbox semantics with accessible label" },
  { name: "TvBadge", category: "primitives", props: "tone?, dot?, mono?, icon?, children", variants: ["neutral", "accent", "success", "warning", "danger", "info", "pending"], states: ["static"], responsive: "Inline; truncates with container", accessibility: "Text label always present alongside colour" },
  { name: "TvCard", category: "primitives", props: "as?, elevation?, padding?, className?, children", variants: ["flat", "low", "medium", "high", "floating", "modal", "inset"], states: ["static", "interactive when used as button/link container"], responsive: "Fluid block", accessibility: "Polymorphic element via as prop; heading structure preserved by caller" },
  { name: "TvProgress", category: "primitives", props: "value?, label?, indeterminate?", variants: ["determinate", "indeterminate"], states: ["progress", "indeterminate"], responsive: "Fluid bar", accessibility: "progressbar semantics with label and value; indeterminate never fakes percentage" },
  { name: "TvSegmented", category: "primitives", props: "label, options, value, onChange", variants: ["radio group"], states: ["selected", "focus", "disabled option"], responsive: "Wraps on narrow widths", accessibility: "radiogroup with labelled radios, keyboard arrow navigation" },
  { name: "ConfidenceMeter", category: "primitives", props: "value, label?, size?", variants: ["sm", "md"], states: ["value 0..1"], responsive: "Fluid bar + text", accessibility: "Numeric percentage text exposed alongside bar" },
  { name: "RelayLoader", category: "primitives", props: "size?, label?, hint?", variants: ["sm/md/lg"], states: ["motion on", "reduced motion static"], responsive: "Centred stack", accessibility: "role='status', polite live region, never fake percentages" },
];
