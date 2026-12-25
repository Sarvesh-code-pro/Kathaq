export function getSafeVideoEmbedUrl(url: string, provider?: 'youtube' | 'vimeo'): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;
  if (provider === 'vimeo' || trimmed.includes('vimeo.com')) {
    const match = trimmed.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (match?.[1]) return `https://player.vimeo.com/video/${match[1]}?autoplay=1&title=0&byline=0&portrait=0`;
  }
  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/
  );
  if (ytMatch?.[1]) {
    return `https://www.youtube-nocookie.com/embed/${ytMatch[1]}?autoplay=1&rel=0&modestbranding=1`;
  }
  return null;
}
