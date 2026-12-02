/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "false" hides the demo panel. */
  readonly VITE_SIMULATOR?: string;
  /** "true" replaces the face engine with a simulated face (tests without a person). */
  readonly VITE_DEMO_FACE?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
