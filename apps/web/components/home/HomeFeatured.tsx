import { Star } from "lucide-react";
import { FeaturedBlock } from "@/components/home/FeaturedBlock";
import { HomeSectionSkeleton, SectionFrame } from "@/components/home/HomeSection";
import { getFeaturedFallback, getHomeTrending } from "@/lib/home-trending";

// The games come from the trending list after the slider and "Trending now" (no game is shown twice).
// With a small catalogue that list is empty, so the most played games are used instead (the section never disappears).
export async function HomeFeatured() {
  const { trending, featured } = await getHomeTrending();
  const pool = featured.length > 0 ? featured : await getFeaturedFallback(trending);
  if (pool.length === 0) return null;

  return (
    <SectionFrame
      id="featured"
      title="Featured games"
      icon={Star}
      iconClass="text-muted"
      href="/collections/featured"
    >
      <FeaturedBlock games={pool} />
    </SectionFrame>
  );
}

export { HomeSectionSkeleton as HomeFeaturedSkeleton };
