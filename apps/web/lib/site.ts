export const siteConfig = {
  name: "BerryBlue",
  url: "https://www.berryblue.online",
  // Only true in production. Staging and preview stay false so Google does not index them.
  indexable: process.env.ALLOW_INDEXING === "true",
  description: "Free online games you can play instantly on any device.",
  contactEmail: "support@berryblue.online",
  privacyEmail: "privacy@berryblue.online",
  legalEmail: "legal@berryblue.online",
  // Browser bar and installed-app colours (PWA). Dark is the default theme.
  themeColor: "#0b0c10",
  backgroundColor: "#0b0c10",
  accentColor: "#0000ff",
};
