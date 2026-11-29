// The slider (when there are no admin banners) uses the first HOME_SLIDES trending games.
// "Trending now" shows the first HOME_TRENDING_SHOWN of the trending list, and the featured block
// (video banner + 4 cards) shows the next ones, up to HOME_TRENDING_LIMIT.
// Every part reads the same list (the same arguments), so they share one cache entry.
export const HOME_SLIDES = 5;
export const HOME_TRENDING_SHOWN = 8;
export const HOME_FEATURED = 5;
export const HOME_TRENDING_LIMIT = HOME_TRENDING_SHOWN + HOME_FEATURED;
