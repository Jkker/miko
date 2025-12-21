# Project Instructions

## Core Technology Stack

| Category        | Technology             |
| --------------- | ---------------------- |
| Framework       | React 19 + Vite 8 Beta |
| Routing         | TanStack Router        |
| Data Fetching   | TanStack Query v5      |
| Database        | RxDB                   |
| Client State    | Zustand                |
| Styling         | Tailwind CSS 4         |
| UI Library      | Shadcn UI              |
| Validation      | Arktype                |
| Testing         | Vitest + Playwright    |
| Package Manager | pnpm                   |

## MCP Tools

- **Context7**: Use for up-to-date documentation lookups. Query before implementing unfamiliar APIs.
- **Playwright**: Use for browser automation, E2E testing, and visual testing.

## Development Standards

### Documentation Lookups

- Use Context7 MCP to fetch current documentation when uncertain about API usage.
- Never assume API signatures; verify with documentation first.

### TypeScript & Code Quality

- **DRY**: No code duplication. Extract shared logic.
- **Type inference**: Let TypeScript infer types where possible.
- **PROHIBITED**: `any`, `as unknown`, `@ts-ignore`, `@ts-expect-error`.
- **Arktype**: Use for all runtime validation (search params, API responses, form data).
- **Immutable arrays**: Use `.toSorted()`, `.toSpliced()`, `.with()` exclusively.
- **Literal types**: Use `as const` for literal arrays and objects.
- **Imports**: Use named imports for hooks, never default imports.

### React (STRICT RULES)

These rules are non-negotiable. Violations must be corrected immediately.

1. **NO MANUAL MEMOIZATION**
   - `useMemo` - PROHIBITED
   - `useCallback` - PROHIBITED
   - `React.memo` - PROHIBITED
   - The React Compiler handles optimization. Trust it completely.

2. **COMPONENT SYNTAX**
   - Define components as plain functions only
   - `React.FC` - PROHIBITED
   - `React.FunctionComponent` - PROHIBITED

   ```tsx
   // CORRECT
   function MyComponent({ prop }: Props) {
     return <div>{prop}</div>
   }

   // WRONG - DO NOT USE
   const MyComponent: React.FC<Props> = ({ prop }) => { ... }
   ```

3. **NO DATA FETCHING IN useEffect**
   - Data fetching inside `useEffect` - PROHIBITED
   - Use TanStack Query's `useQuery` or route `loader` functions

4. **HOOKS RULES**
   - Never call hooks conditionally
   - Never call hooks inside loops
   - Always call hooks at the top level of components

### Routing (TanStack Router)

- All routes defined in `src/routes/` using `createFileRoute`.
- Preload data via route `loader` property.
- Navigation: Use `<Link>` component with type-safe params.
- Use `useParams`, `useSearch` for accessing route data.

### Data Management

- **Server state**: TanStack Query exclusively (`useQuery`, `useMutation`, `useSuspenseQuery`).
- **Query keys**: Structured arrays: `['entity', id, { ...params }]`.
- **RxDB**: All interactions through `src/lib/db.ts`.
- **PROHIBITED**: `fetch()` or `axios` calls inside components or `useEffect`.

### State Management (Zustand)

- Global state via Zustand stores only.
- Stores must have strict TypeScript interfaces.
- Mutations: Define outside store, use `store.setState()` for simple updates.
- Prefer selectors: `useStore(state => state.value)`.

### Styling

- **Tailwind CSS 4**: Utility classes in JSX only.
- **Conditional classes**: Use `cn()` utility function.
- **Variants**: Use `cva` (Class Variance Authority) for component variants.
- **UI components**: Import from `@talech/ui` (tree-shakable).
- **Icons**: Lucide React exclusively.

### Testing

- Vitest in browser mode with Playwright.
- Use `@testing-library/react` for component tests.
- Prefer `toMatchInlineSnapshot()` for snapshot assertions.
- Run tests with Playwright MCP for E2E scenarios.

### Documentation (TSDoc)

- Document the **why** and **how**, not the **what**.
- Tags: `@remarks`, `@example`, `@see`.
- Never restate type information in comments.

## Implementation Checklist

Before submitting any code:

1. [ ] No `useMemo`, `useCallback`, or `React.memo` usage
2. [ ] No `React.FC` or `React.FunctionComponent`
3. [ ] No `any`, `as unknown`, or type assertions to bypass checking
4. [ ] No data fetching in `useEffect`
5. [ ] All routes use `createFileRoute`
6. [ ] All server state uses TanStack Query
7. [ ] All runtime validation uses Arktype
8. [ ] Styling uses Tailwind utilities only

## Feature Implementation Flow

1. **Analyze**: Review `src/routes/` and `src/lib/db.ts` types.
2. **Lookup**: Query Context7 for unfamiliar APIs.
3. **Plan**: Define Arktype validators and RxDB schema changes.
4. **Implement**: Follow Shadcn patterns, add routes/loaders, integrate queries.
5. **Verify**: All type checks must pass. No TypeScript errors.
6. **Test**: Use Playwright MCP for E2E testing when applicable.

## Development Workflow

### Running Dev Server

Use Vite's dev server for development with Hot Module Replacement (HMR):

```bash
pnpm dev
```

This starts Vite on port 3000 with instant updates - no manual rebuilds needed.

### Build & Deploy

| Command             | Description                                      |
| ------------------- | ------------------------------------------------ |
| `pnpm dev`          | Start Vite dev server with HMR (port 3000)       |
| `pnpm build`        | Build client and server bundles                  |
| `pnpm preview`      | Build + preview production build locally         |
| `pnpm wrangler:dev` | Build + run Wrangler dev (tests Worker bindings) |
| `pnpm deploy`       | Build + deploy to Cloudflare Workers             |
| `pnpm typecheck`    | Run TypeScript type checking                     |
| `pnpm lint`         | Run oxlint with type-aware rules                 |

**When to use each:**

- `pnpm dev` - **Default for development**. HMR, fast refresh, no build step
- `pnpm wrangler:dev` - Test Cloudflare Worker bindings locally (e.g., Playwright)
- `pnpm preview` - Test production build before deploying
- `pnpm deploy` - Deploy to Cloudflare Workers (faster than GitHub CI/CD)

**Deployment notes:**

- **Local deploy is faster** than GitHub-triggered deployments
- **Do NOT push to GitHub** unless explicitly requested (triggers CI/CD build)
- Wrangler config: `wrangler.jsonc`

### Background Tasks

When running dev servers in Claude Code:

1. **Use `!` prefix** for Bash mode: `! pnpm dev`
2. **Press `Ctrl+B`** to background (tmux: press twice)
3. **Check port usage:** `lsof -ti:3000`
4. **Kill existing server:** `lsof -ti:3000 | xargs -r kill -9`

### Committing Changes

When done with a feature or fix:

1. Run `pnpm typecheck` to verify no type errors
2. Run `pnpm lint` to check for issues
3. Commit with descriptive message
4. Deploy locally with `pnpm deploy` if ready for production
5. Only push to GitHub when explicitly requested
