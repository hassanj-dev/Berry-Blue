// "How to play" and FAQ of a game page. Both come from the admin (written by hand or by the AI helper).

export type FaqItem = { q: string; a: string };

const MAX_FAQ = 8;

// The database column is jsonb, so anything can be in it. Only well-formed items get through.
export function parseFaq(raw: unknown): FaqItem[] {
  if (!Array.isArray(raw)) return [];

  const items: FaqItem[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") continue;
    const { q, a } = entry as Record<string, unknown>;
    if (typeof q !== "string" || typeof a !== "string") continue;
    const question = q.trim().slice(0, 200);
    const answer = a.trim().slice(0, 600);
    if (question && answer) items.push({ q: question, a: answer });
    if (items.length >= MAX_FAQ) break;
  }
  return items;
}

// Google shows FAQ rich results only for a few kinds of sites now, so this will not make a snippet for a games site.
// It still tells search engines what the questions on the page are, and it costs nothing.
export function faqJsonLd(faq: FaqItem[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faq.map((item) => ({
      "@type": "Question",
      name: item.q,
      acceptedAnswer: { "@type": "Answer", text: item.a },
    })),
  };
}
