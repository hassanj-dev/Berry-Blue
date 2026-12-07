import type { FaqItem } from "@/lib/game-guide";

// How to play text format (the admin writes it, the AI helper follows it):
//   "Controls: ..." and "Goal: ..." lines, then tips as lines starting with "- ".
// Blank lines separate the blocks. Nothing here is HTML, so nothing can inject markup.

type Block =
  { kind: "paragraph"; label: string | null; text: string } | { kind: "tips"; items: string[] };

function parseBlocks(raw: string): Block[] {
  const blocks: Block[] = [];

  for (const chunk of raw.split(/\n\s*\n/)) {
    const lines = chunk
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    if (lines.length === 0) continue;

    const tips: string[] = [];
    for (const line of lines) {
      if (/^[-*\u2022]\s+/.test(line)) {
        tips.push(line.replace(/^[-*\u2022]\s+/, ""));
      } else {
        if (tips.length > 0) {
          blocks.push({ kind: "tips", items: [...tips] });
          tips.length = 0;
        }
        const labelled = /^([A-Z][A-Za-z ]{1,24}):\s+(.+)$/.exec(line);
        blocks.push(
          labelled
            ? { kind: "paragraph", label: labelled[1], text: labelled[2] }
            : { kind: "paragraph", label: null, text: line },
        );
      }
    }
    if (tips.length > 0) blocks.push({ kind: "tips", items: tips });
  }

  return blocks;
}

export function GameGuide({ howToPlay, faq }: { howToPlay: string; faq: FaqItem[] }) {
  const blocks = parseBlocks(howToPlay);
  if (blocks.length === 0 && faq.length === 0) return null;

  return (
    <>
      {blocks.length > 0 && (
        <section aria-labelledby="how-to-play-heading" className="max-w-3xl">
          <h2 id="how-to-play-heading" className="text-base font-semibold">
            How to play
          </h2>
          <div className="mt-2 flex flex-col gap-3 text-[15px] leading-relaxed text-muted">
            {blocks.map((block, index) =>
              block.kind === "tips" ? (
                <ul key={index} className="list-disc space-y-1 pl-5">
                  {block.items.map((tip) => (
                    <li key={tip}>{tip}</li>
                  ))}
                </ul>
              ) : (
                <p key={index}>
                  {block.label ? (
                    <strong className="font-semibold text-foreground">{block.label}: </strong>
                  ) : null}
                  {block.text}
                </p>
              ),
            )}
          </div>
        </section>
      )}

      {faq.length > 0 && (
        <section aria-labelledby="game-faq-heading" className="max-w-3xl">
          <h2 id="game-faq-heading" className="text-base font-semibold">
            Frequently asked questions
          </h2>
          {/* <details> works without JavaScript. The answers stay in the page text for search engines. */}
          <div className="mt-3 divide-y divide-border rounded-2xl border border-border">
            {faq.map((item) => (
              <details key={item.q} className="group px-4 py-3">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-sm font-medium [&::-webkit-details-marker]:hidden">
                  {item.q}
                  <span
                    aria-hidden="true"
                    className="text-muted transition-transform group-open:rotate-45"
                  >
                    +
                  </span>
                </summary>
                <p className="mt-2 text-[15px] leading-relaxed text-muted">{item.a}</p>
              </details>
            ))}
          </div>
        </section>
      )}
    </>
  );
}
