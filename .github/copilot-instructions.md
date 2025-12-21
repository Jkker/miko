# Copilot Instructions

This is a modern, high-performance monorepo using React 19, TypeScript 5, Vite 8, and Nx.

## General Principles

- Conciseness: Be extremely concise. Sacrifice grammar for brevity if needed.
- Modernity: Use the latest features of React 19, TypeScript 5, and JavaScript.
- Monorepo: Respect package boundaries. Use workspace protocol (`workspace:^`) and catalog protocol (`catalog:`).
- Performance: Prioritize performance. Rely on the React Compiler for optimization; avoid manual memoization.

## Monorepo Structure

Apps:

- `@talech/web`: Main React 19 web app (TanStack Router, Query, Zustand).
- `@talech/capacitor-app`: Capacitor 8 native mobile wrapper (Android/iOS).
- `@talech/dataviz`: Next.js 16 + Apache ECharts 6 PoC.
- `@talech/os`: Experimental kernel/event-bus prototype.
- `@talech/storybook`: UI component documentation.
- `@talech/presentation`: Slidev decks.

Packages:

- `@talech/ui`: Shared Design System (Radix UI + Tailwind 4).
- `@talech/config`: Shared TSConfig, Vite config, and Nx generators.
- `@talech/fonts`: U.S. Bank Circular font package.

## Tech Stack & Patterns

React 19 & React Compiler

- No Memoization: Do NOT use `useMemo`, `useCallback`, or `React.memo`. Trust the React Compiler.
- Components: Functional components only. No `React.FC`.
- Hooks: Use named imports (`import { useState } from 'react'`).

Routing (TanStack Router)

- File-Based: Routes live in `src/routes/`.
- Definition: Use `createFileRoute`.
- Navigation: Use `<Link>` component and type-safe `useParams`.
- Loaders: Use route loaders for data preloading.

Data Fetching (TanStack Query)

- Server State: Use `useQuery` / `useMutation`.
- Keys: Use structured array keys (e.g., `['users', id]`).
- No useEffect: Do NOT fetch data in `useEffect`.

State Management (Zustand)

- Client State: Use Zustand for global client-only state (e.g., cart, theme).
- Local State: `useState` for component-local state.

Styling (Tailwind CSS 4)

- Engine: Tailwind CSS 4 (CSS-first configuration).
- Usage: Utility classes in JSX.
- Conditional: Use `cn()` utility (clsx + tailwind-merge).
- Variants: Use `cva` (Class Variance Authority) for component variants.

UI Components (@talech/ui)

- Import: `import { Button } from '@talech/ui/components/button'` (Tree-shakable).
- Composition: Built on Radix UI primitives.
- Icons: Lucide

Forms

- Library: React Hook Form.
- Validation: Arktype

Testing (Vitest)

- Framework: Vitest (never Jest).
- Assertions: `expect`.
- Browser: Playwright for browser mode tests.
- Snapshots: `toMatchInlineSnapshot()`.

Native (Capacitor)

- Plugins: Import from `@capacitor/*`.
- Platform Checks: Use `Capacitor.isNativePlatform()`.

TypeScript Guidelines

- Strictness: Strict mode is enabled. No `any`.
- Types: Prefer `interface` for objects, `type` for unions/primitives.
- Immutability: Use `.toSorted()`, `.toSpliced()`, `.with()`.
- Nullish: Use `??`, `?.`.
- Async: Always `async`/`await`. Handle errors with `try/catch`.
- Generics: Use rigorous generics for reusable functions.
- Const Assertions: Use `as const` for literal arrays/objects.

Workflow Commands

- Add Dep: `pnpm add <pkg> -F <app>`
- Run: `pnpm nx run <project>:<target>`
- Lint: `pnpm lint` (Oxlint/ESLint)
- Test: `pnpm test`
- Build: `pnpm -F <app> build`

Documentation (TSDoc)

- Focus: Explain _why_ and _how_, not _what_.
- Tags: `@remarks`, `@example`, `@see`.
- No Redundancy: Don't restate types in comments.

## Additional Notes

Lookup docs when unsure with context7.
