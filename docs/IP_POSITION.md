# IP Position & Open-Source Inventory

Recorded for the championship eligibility checklist ("IP position recorded").
This is an engineering inventory, not legal advice; a lawyer should confirm the
final position before the entity is formed in Dubai.

## Ownership (to be completed by the founder)

| Item | Position |
|---|---|
| Code, design system, brand assets | Created in-house for TAVYRA by the team. No third-party code was copied into the agent, design system or proof engine. |
| Copyright holder | **Recorded default:** TAVYRA (AI Azimara), as written in `LICENSE`. Replace with the Dubai legal entity once formed. |
| Repository licence | **Source-available commercial licence** (`LICENSE`): public for transparency/evaluation/competition review; copyright holder retains exclusive commercial rights including sale, distribution, sublicensing and hosted-service use. Commercial use requires a written licence; `package.json` remains `private: true` and declares `SEE LICENSE IN LICENSE`. |
| Trademark | **OPEN** — TAVYRA wordmark/emblem search and filing not done. |
| Team assignments | **OPEN** — contributor IP assignment (each team member → lead entity) should be signed before finals. |

## Bundled open-source components (direct dependencies, verified from installed packages)

All direct runtime dependencies are permissive. Grouped by licence:

- **MIT** (majority): Next.js, React, React DOM, Radix UI primitives,
  framer-motion, three.js, @react-three/fiber, @react-three/drei, viem,
  @solana/web3.js, recharts, zod, zustand, date-fns, sonner, vaul, cmdk,
  react-day-picker, react-hook-form, @tanstack/react-query,
  @tanstack/react-table, @dnd-kit/*, tailwind-merge, uuid, embla-carousel-react,
  input-otp, react-markdown, react-resizable-panels, react-syntax-highlighter,
  opentype.js, clsx, next-themes, next-intl, @hookform/resolvers, @types/three.
- **Apache-2.0**: Prisma / @prisma/client, sharp, class-variance-authority.
- **ISC**: lucide-react.
- **Unlicense**: @reactuses/core, tweetnacl.

Fonts: **Sora**, **Inter** and **IBM Plex Mono** are delivered through
`next/font` under the **SIL Open Font License 1.1** (self-hosted at build time,
no runtime CDN).

Blockchain tooling: **OpenZeppelin Contracts** (MIT) and **forge-std** (MIT/
Apache-2.0) are vendored as git submodules under `blockchain/ethereum/lib/`;
**Foundry** and **Solana** toolchains are development-only.

Full transitive licence texts are in each package under `node_modules/`; the
`bun.lock` file pins the exact versions.

## Before submission

- [x] Repository licence recorded: source-available commercial licence (`LICENSE`,
      copyright TAVYRA (AI Azimara)) with all commercial rights retained;
      confirm the holder once the entity exists.
- [ ] Run a trademark search for "TAVYRA" (UAE + international classes of interest).
- [ ] Sign contributor IP assignments with every team member.
- [ ] Keep the OSS notices above in the pitch/summary report (already in §9).
