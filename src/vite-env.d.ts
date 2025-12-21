/// <reference types="vite/client" />
/// <reference types="vitest/importMeta" />

interface ViteTypeOptions {
  // By adding this line, you can make the type of ImportMetaEnv strict
  // to disallow unknown keys.
  // See https://vite.dev/guide/env-and-mode#intellisense-for-typescript for more details.
  strictImportMetaEnv: unknown
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
