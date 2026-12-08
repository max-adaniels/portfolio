interface ImportMetaEnv {
  /** True unless building for launch (`npm run build:launch` or LAUNCH=1). */
  readonly PUBLIC_DRAFT: boolean;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
