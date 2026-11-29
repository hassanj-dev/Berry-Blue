import { Star } from "lucide-react";
import { FeaturedBlock } from "@/components/home/FeaturedBlock";
import { HomeSectionSkeleton, SectionFrame } from "@/components/home/HomeSection";
import { getShelf } from "@/lib/games";
import { HOME_FEATURED, HOME_TRENDING_LIMIT, HOME_TRENDING_SHOWN } from "@/lib/home";

// The games come from the trending list after the ones "Trending now" shows. With a small catalogue that
// list is empty, so the most played games are used instead (the section never disappears).
export async function HomeFeatured() {
  const trending = await getShelf("trending", HOME_TRENDING_LIMIT);
  let pool = trending.slice(HOME_TRENDING_SHOWN);
  if (pool.length === 0) pool = await getShelf("popular", HOME_FEATURED);
  if (pool.length === 0) return null;

  return (
    <SectionFrame
      id="featured"
      title="Featured games"
      icon={Star}
      iconClass="fill-amber-400/20 text-amber-400"
      href="/games?sort=trending"
    >
      <FeaturedBlock games={pool} />
    </SectionFrame>
  );
}

export { HomeSectionSkeleton as HomeFeaturedSkeleton };
