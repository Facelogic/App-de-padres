/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Address of the API ("/api" behind the proxy, or a full URL). Empty: the demo backend. */
  readonly VITE_API_URL?: string;
  /** "false" hides the demo panel. */
  readonly VITE_SIMULATOR?: string;
  /** "true" replaces the face engine with a simulated face (tests without a person). */
  readonly VITE_DEMO_FACE?: string;
  /** package.json's version, set by vite.config.ts. */
  readonly VITE_APP_VERSION?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
