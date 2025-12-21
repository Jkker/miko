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

## Development Standards

### References

- Always lookup docs with context7 when in doubt.

### TypeScript & Code Quality

- Adopt DRY principles; avoid code duplication. Use type inference where possible.
- Enforce strict type safety; usage of `any`, `as unknown`, or `@ts-ignore` prohibited.
- Utilize **Arktype** for runtime schemas, specifically for search params and API responses.
- Apply modern immutable array methods: `.toSorted()`, `.toSpliced()`, `.with()`.
- Use `as const` for literal arrays and objects to narrow types.
- Use standard named imports for hooks.

### React

- Rely on the React Compiler; manual memoization via `useMemo`, `useCallback`, or `React.memo` prohibited unless necessary.
- Define components as functions only; do not use `React.FC`.

### Routing (TanStack Router)

- Define routes using `createFileRoute` within `src/routes/`.
- Implement data preloading via the `loader` property in route definitions.
- Perform navigation using the `<Link>` component and type-safe `useParams`.

### Data Management

- Manage server state via **TanStack Query** (`useQuery`, `useMutation`).
- Construct query keys as structured arrays: `['entity', id, { ...params }]`.
- Abstract RxDB interactions through `src/lib/db.ts` (queries and commands).
- Data fetching within `useEffect` is prohibited.

### State Management

- Use **Zustand** for global state.
- Define stores with strict interfaces.
- Declare store mutations outside of the store. Call store.setState() if only used sparingly.

### Styling

- Use **Tailwind CSS 4** utility classes directly in JSX.
- Manage conditional class merging with the `cn()` utility.
- Define component variants using `cva` (Class Variance Authority).
- Import tree-shakable components from `@talech/ui`.
- Use **Lucide** for iconography.

### Testing

- Vitest runs in browser mode (Playwright).
- Use `@testing-library/react` for UI testing.
- Use `toMatchInlineSnapshot()` for snapshot testing.

### Documentation (TSDoc)

- Focus documentation on the implementation reasoning (why) and usage (how).
- Use tags: `@remarks`, `@example`, `@see`.
- Avoid redundant type restatements in comments.

### Feature Implementation Flow

1. **Analyze**: Review `src/routes` and `src/lib/db.ts` types.
2. **Plan**: Define required Arktype validators or RxDB schema changes.
3. **Implement**: Update Shadcn patterns, add routes/loaders, and integrate `useQuery`/mutations.
4. **Verify**: Confirm strict type checks pass.
