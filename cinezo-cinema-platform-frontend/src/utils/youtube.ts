const YOUTUBE_ID_PATTERNS = [
  /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/embed\/|youtube\.com\/shorts\/)([A-Za-z0-9_-]{11})/,
  /youtube\.com\/watch\?.*v=([A-Za-z0-9_-]{11})/,
];

/**
 * Normalizes a YouTube watch/share/shorts/embed URL into an embeddable iframe URL.
 * Returns null if the input is empty or not a valid URL.
 */
export function getYouTubeEmbedUrl(
  url?: string | null,
  options: { autoplay?: boolean; strictYouTubeOnly?: boolean } = {},
): string | null {
  const trimmed = url?.trim();
  if (!trimmed) return null;

  for (const pattern of YOUTUBE_ID_PATTERNS) {
    const match = trimmed.match(pattern);
    if (match?.[1]) {
      const suffix = options.autoplay ? "?autoplay=1" : "";
      return `https://www.youtube.com/embed/${match[1]}${suffix}`;
    }
  }

  if (trimmed.includes("youtube.com/embed/")) {
    return trimmed;
  }

  if (options.strictYouTubeOnly) {
    return null;
  }

  return trimmed;
}
