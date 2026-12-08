// The slider (when there are no admin banners) uses the first HOME_SLIDES trending games.
// "Trending now" shows the next HOME_TRENDING_SHOWN games, and the featured block
// (video banner + 4 cards) shows the ones after that, up to HOME_TRENDING_LIMIT.
// No game appears twice (see lib/home-trending.ts). Every part reads the same list (the same
// arguments), so they share one cache entry.
export const HOME_SLIDES = 5;
export const HOME_TRENDING_SHOWN = 8;
export const HOME_FEATURED = 5;
export const HOME_TRENDING_LIMIT = HOME_SLIDES + HOME_TRENDING_SHOWN + HOME_FEATURED;
