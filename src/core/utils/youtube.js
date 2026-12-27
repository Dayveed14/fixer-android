/** YouTube video id from a stored video_url, or null (uploads, other sites). */
export function youtubeId(url) {
  const m = String(url || "").match(
    /^https:\/\/(?:www\.|m\.)?(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})(?:[?&#].*)?$/,
  );
  return m ? m[1] : null;
}

/**
 * Privacy-enhanced embed URL. `origin` tells YouTube which app is
 * embedding it; with the iframe's referrerpolicy="strict-origin" this
 * avoids YouTube's "Error 153" inside Android WebViews.
 */
export const youtubeEmbedUrl = (id, origin = typeof window !== "undefined" ? window.location.origin : "") =>
  `https://www.youtube-nocookie.com/embed/${id}?rel=0&modestbranding=1&playsinline=1${origin ? `&origin=${encodeURIComponent(origin)}` : ""}`;

export const youtubeWatchUrl = (id) => `https://www.youtube.com/watch?v=${id}`;
