/**
 * Public site metadata and contact endpoints.
 *
 * Contact addresses default to the domain's real legal/privacy inboxes and can
 * be overridden per deployment via NEXT_PUBLIC_PRIVACY_EMAIL and
 * NEXT_PUBLIC_LEGAL_EMAIL — never @example.com placeholders.
 */
const TELEGRAM_BOT_USERNAME = (
  process.env.NEXT_PUBLIC_TELEGRAM_BOT_USERNAME ?? ""
).replace(/^@/, "");

const PUBLIC_STELLAR_NETWORK =
  process.env.NEXT_PUBLIC_STELLAR_NETWORK?.trim().toUpperCase() === "PUBLIC"
    ? "PUBLIC"
    : "TESTNET";

export const SITE = {
  brandName: "tella",
  legalName: "TELLA CORE LTD",
  repoUrl: "https://github.com/tella-cash/S_tella_R",
  stellarNetwork: PUBLIC_STELLAR_NETWORK,
  isMainnet: PUBLIC_STELLAR_NETWORK === "PUBLIC",
  whatsappNumber:
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || "2349043580863",
  whatsappLink:
    `https://wa.me/${(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER?.trim() || "2349043580863").replace(/^\+/, "")}?text=` +
    encodeURIComponent("Hi tella"),
  telegramLink: TELEGRAM_BOT_USERNAME
    ? `https://t.me/${TELEGRAM_BOT_USERNAME}`
    : (null as string | null),

  privacyEmail:
    process.env.NEXT_PUBLIC_PRIVACY_EMAIL?.trim() || "privacy@tella.cash",
  legalEmail:
    process.env.NEXT_PUBLIC_LEGAL_EMAIL?.trim() || "legal@tella.cash",

  // Social links are omitted rather than pointed at dead URLs. Set these to
  // real profiles to render the footer icons.
  twitterUrl: null as string | null,
  facebookUrl: null as string | null,

  termsUrl: "/terms",
  privacyUrl: "/privacy",
  dataDeletionUrl: "/data-deletion",
} as const;

export const NAV_LINKS = [
  { label: "Use Cases", href: "/#use-cases" },
  { label: "Features", href: "/#features" },
  { label: "Security", href: "/#security" },
  { label: "P30 Sandbox", href: "/demo" },
  { label: "FAQ", href: "/#faqs" },
] as const;
