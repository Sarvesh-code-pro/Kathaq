// ============================================================================
// Kathaq — Modular AI Assistant (Zero Paid API Required by Default)
// Supports:
//   - 'local': Intelligent deterministic editorial studio analyzer
//   - 'openai': Optional live OpenAI Chat Completions if OPENAI_API_KEY is set
//   - 'gemini': Optional live Gemini API if GEMINI_API_KEY is set
// ============================================================================

export type AiProviderMode = 'local' | 'openai' | 'gemini';

export function getActiveAiProvider(): AiProviderMode {
  const configured = (process.env.AI_PROVIDER || 'local').toLowerCase();
  if (configured === 'openai' && process.env.OPENAI_API_KEY) return 'openai';
  if (configured === 'gemini' && process.env.GEMINI_API_KEY) return 'gemini';
  return 'local';
}

export interface ProjectAiSuggestion {
  provider: AiProviderMode;
  story_intro: string;
  seo_title: string;
  seo_description: string;
  social_caption: string;
  tags: string[];
  photo_caption: string;
  suggested_category: string;
}

const KEYWORD_CATEGORIES: Record<string, string[]> = {
  Weddings: ['wedding', 'bride', 'groom', 'vow', 'ceremony', 'arch', 'dinner', 'aisle', 'veil', 'reception', 'tuscany', 'villa'],
  'Pre-wedding': ['pre-wedding', 'prewedding', 'coast', 'cliff', 'sunset', 'dusk', 'travel', 'walk', 'ravello'],
  Couples: ['couple', 'engagement', 'laugh', 'embrace', 'garden', 'hand', 'love', 'romantic'],
  Portraits: ['portrait', 'studio', 'headshot', 'monochrome', 'window', 'founder', 'artist'],
  Events: ['event', 'gala', 'cocktail', 'champagne', 'orangery', 'evening', 'party', 'opening', 'guest'],
  Editorial: ['editorial', 'silk', 'fashion', 'lookbook', 'vogue', 'plaster', 'paris', 'magazine'],
  Commercial: ['commercial', 'ceramic', 'fragrance', 'bottle', 'linen', 'travertine', 'product', 'brand', 'still-life', 'atelier'],
};

const EDITORIAL_TAGS: Record<string, string[]> = {
  light: ['natural light', 'golden hour', 'soft shadows'],
  night: ['candlelight', 'twilight', 'evening atmosphere'],
  dusk: ['blue hour', 'dusk', 'soft horizon'],
  olive: ['olive grove', 'mediterranean', 'botanical'],
  stone: ['limestone', 'architectural', 'warm stone'],
  arch: ['archway', 'framing', 'heritage architecture'],
  linen: ['raw linen', 'tactile texture', 'ivory palette'],
  dinner: ['candlelit dinner', 'table styling', 'intimate reception'],
  coast: ['coastal landscape', 'sea breeze', 'cliffside'],
  studio: ['north window light', 'minimalist studio', 'editorial portrait'],
  dance: ['first dance', 'candid movement', 'cinema still'],
  garden: ['walled garden', 'wildflowers', 'morning light'],
};

export function inferCategoryFromText(text: string): string {
  const lower = text.toLowerCase();
  let best = 'Editorial';
  let bestScore = 0;
  for (const [category, words] of Object.entries(KEYWORD_CATEGORIES)) {
    let score = 0;
    for (const w of words) {
      if (lower.includes(w)) score += 1;
    }
    if (score > bestScore) {
      bestScore = score;
      best = category;
    }
  }
  return best;
}

export function suggestTagsFromText(text: string, maxTags = 8): string[] {
  const lower = text.toLowerCase();
  const tags = new Set<string>(['editorial photography', 'film aesthetic']);
  for (const [key, list] of Object.entries(EDITORIAL_TAGS)) {
    if (lower.includes(key)) {
      for (const t of list) tags.add(t);
    }
  }
  const category = inferCategoryFromText(text);
  tags.add(category.toLowerCase());
  return Array.from(tags).slice(0, maxTags);
}

export function suggestPhotoCaption(filename: string, context = ''): string {
  const cleanName = filename
    .replace(/\.[a-zA-Z0-9]+$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\d+/g, '')
    .trim();
  const source = `${cleanName} ${context}`.toLowerCase();
  if (source.includes('dinner') || source.includes('table') || source.includes('candle')) {
    return 'Warm beeswax candlelight across linen tables as evening settles over the garden.';
  }
  if (source.includes('arch') || source.includes('courtyard')) {
    return 'Framed beneath weathered limestone arches in soft, unhurried morning daylight.';
  }
  if (source.includes('coast') || source.includes('cliff') || source.includes('sea')) {
    return 'Quiet coastal stillness where pale limestone meets the evening horizon.';
  }
  if (source.includes('dance') || source.includes('twilight')) {
    return 'Unhurried movement beneath soft twilight glow—captured with quiet documentary warmth.';
  }
  if (source.includes('garden') || source.includes('couple')) {
    return 'An effortless, unposed moment surrounded by muted olive foliage and morning light.';
  }
  if (source.includes('ceramic') || source.includes('bottle') || source.includes('commercial')) {
    return 'Tactile natural surfaces shaped by crisp directional afternoon light.';
  }
  if (source.includes('studio') || source.includes('portrait')) {
    return 'Calm natural-light portraiture emphasizing honest expression and understated texture.';
  }
  const pretty = cleanName ? cleanName.charAt(0).toUpperCase() + cleanName.slice(1) : 'Editorial study';
  return `${pretty} — composed with natural daylight and timeless archival colour grading.`;
}

function buildLocalSuggestion(input: {
  title: string;
  category?: string;
  location?: string;
  eventDate?: string;
  notes?: string;
  filename?: string;
}): ProjectAiSuggestion {
  const combined = `${input.title} ${input.category ?? ''} ${input.location ?? ''} ${input.notes ?? ''} ${input.filename ?? ''}`;
  const category = input.category || inferCategoryFromText(combined);
  const place = input.location || 'a sunlit heritage estate';
  const datePhrase = input.eventDate ? ` in ${input.eventDate}` : '';
  const tags = suggestTagsFromText(combined, 8);
  const photoCaption = suggestPhotoCaption(input.filename || input.title, combined);

  const storyIntro = `${input.title} unfolded at ${place}${datePhrase} with an emphasis on quiet presence, natural light, and understated architecture. Rather than chasing staged perfection, we followed the rhythm of the day—honouring tactile details, warm limestone textures, and unguarded moments shared between the people who mattered most.`;

  const seoTitle = `${input.title} — ${category} at ${place} | Kathaq`;
  const seoDescription = `Discover ${input.title}, an editorial ${category.toLowerCase()} story photographed at ${place}${datePhrase} with natural filmic grading by Kathaq.`.slice(0, 158);
  const socialCaption = `${input.title}${input.location ? ` · ${input.location}` : ''}. Quiet light, honest emotion, and frames composed to outlive the season.\n\nExplore the full story via the journal link.`;

  return {
    provider: 'local',
    story_intro: storyIntro,
    seo_title: seoTitle.slice(0, 68),
    seo_description: seoDescription,
    social_caption: socialCaption,
    tags,
    photo_caption: photoCaption,
    suggested_category: category,
  };
}

export async function generateEditorialSuggestions(input: {
  title: string;
  category?: string;
  location?: string;
  eventDate?: string;
  notes?: string;
  filename?: string;
}): Promise<ProjectAiSuggestion> {
  const provider = getActiveAiProvider();

  if (provider === 'openai' && process.env.OPENAI_API_KEY) {
    try {
      const res = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model: 'gpt-4o-mini',
          temperature: 0.6,
          response_format: { type: 'json_object' },
          messages: [
            {
              role: 'system',
              content:
                'You are an editorial creative director for a quiet-luxury photography studio (Kathaq). Return JSON with keys: story_intro, seo_title, seo_description, social_caption, tags (array of 6 strings), photo_caption, suggested_category.',
            },
            {
              role: 'user',
              content: JSON.stringify(input),
            },
          ],
        }),
      });
      if (res.ok) {
        const data = await res.json();
        const parsed = JSON.parse(data.choices?.[0]?.message?.content || '{}');
        return { ...buildLocalSuggestion(input), ...parsed, provider: 'openai' };
      }
    } catch {
      // Fallback cleanly to local analyzer
    }
  }

  if (provider === 'gemini' && process.env.GEMINI_API_KEY) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${process.env.GEMINI_API_KEY}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                parts: [
                  {
                    text: `Return strictly valid JSON (no markdown) with keys: story_intro, seo_title, seo_description, social_caption, tags (string[]), photo_caption, suggested_category. Write in refined quiet-luxury editorial tone for Kathaq. Input: ${JSON.stringify(input)}`,
                  },
                ],
              },
            ],
          }),
        }
      );
      if (res.ok) {
        const data = await res.json();
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text || '{}';
        const cleaned = raw.replace(/^```json\s*|\s*```$/g, '').trim();
        const parsed = JSON.parse(cleaned);
        return { ...buildLocalSuggestion(input), ...parsed, provider: 'gemini' };
      }
    } catch {
      // Fallback cleanly to local analyzer
    }
  }

  return buildLocalSuggestion(input);
}

// Natural-language relevance scorer for media search
export function scorePhotoMatch(
  photo: { filename: string; caption: string; ai_tags: string[]; ai_category: string | null },
  query: string
): number {
  const terms = query
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => t.length > 2 && !['the', 'and', 'with', 'for', 'from', 'that', 'this'].includes(t));
  if (terms.length === 0) return 1;
  const haystack = `${photo.filename} ${photo.caption} ${photo.ai_tags.join(' ')} ${photo.ai_category ?? ''}`.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (haystack.includes(term)) score += 3;
    else {
      // Soft synonym expansion
      if (term === 'outdoor' && /garden|courtyard|olive|coast|villa/.test(haystack)) score += 2;
      if (term === 'night' && /dusk|twilight|evening|candle|dinner/.test(haystack)) score += 2;
      if (term === 'couple' && /bride|groom|walk|dance|arch|laugh/.test(haystack)) score += 2;
      if (term === 'romantic' && /embrace|candle|dance|golden|dusk/.test(haystack)) score += 2;
      if (term === 'warm' && /golden|candle|sunset|linen|limestone/.test(haystack)) score += 1;
    }
  }
  return score;
}
