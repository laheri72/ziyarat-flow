/// <reference types="vite/client" />

interface ImportMetaEnv {
  // Where "report a correction" links are sent (optional) and the site's public address (optional).
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_SITE_URL?: string;
}
