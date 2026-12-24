// Where corrections are sent. Optional: without it, the site asks visitors to tell their local jamaat instead.
const email = import.meta.env.VITE_CONTACT_EMAIL?.trim();
export const CONTACT_EMAIL = email && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? email : null;

// The site's public address, used in links that name a page. Falls back to the address the visitor is on.
const configured = import.meta.env.VITE_SITE_URL?.trim();
export const SITE_URL = (configured || (typeof window !== "undefined" ? window.location.origin : "")).replace(/\/$/, "");

// A link that opens the visitor's email app with the subject and details filled in, or null when no address is set.
export function correctionLink(subject: string, details: string[] = []): string | null {
  if (!CONTACT_EMAIL) return null;
  const body = [...details, "", "What is wrong or missing:", ""].join("\n");
  return `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
