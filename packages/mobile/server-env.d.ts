// Type-only declarations for the web router traversed by Expo's API client types.
// These variables are read exclusively by the server, never by the mobile runtime.
declare namespace NodeJS {
  interface ProcessEnv {
    DATABASE_URL?: string;
    DATABASE_AUTH_TOKEN?: string;
  }
}
