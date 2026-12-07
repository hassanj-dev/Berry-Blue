// The admin edits the FAQ as plain text:
//   Q: Is it free?
//   A: Yes, ...
// (a blank line between questions). This file converts that text to the list stored in the database and back.

export type FaqItem = { q: string; a: string };

const MAX_ITEMS = 8;

export function faqToText(items: FaqItem[]): string {
  return items.map((item) => `Q: ${item.q}\nA: ${item.a}`).join("\n\n");
}

export function textToFaq(text: string): { items: FaqItem[] } | { error: string } {
  const items: FaqItem[] = [];

  for (const block of text.split(/\n\s*\n/)) {
    const trimmed = block.trim();
    if (!trimmed) continue;

    const match = /^Q:\s*([\s\S]+?)\s*\n\s*A:\s*([\s\S]+)$/i.exec(trimmed);
    if (!match) {
      return {
        error:
          "FAQ format: each question needs a line starting with Q: and a line starting with A:.",
      };
    }
    const q = match[1].replace(/\s+/g, " ").trim();
    const a = match[2].replace(/\s+/g, " ").trim();
    if (q.length > 200) return { error: "A FAQ question is too long (200 characters max)." };
    if (a.length > 600) return { error: "A FAQ answer is too long (600 characters max)." };
    items.push({ q, a });
  }

  if (items.length > MAX_ITEMS) return { error: `Use at most ${MAX_ITEMS} FAQ questions.` };
  return { items };
}
