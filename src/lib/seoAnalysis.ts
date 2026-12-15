export interface SeoCheckItem {
  id: string;
  label: string;
  passed: boolean;
}

export interface SeoAnalysisResult {
  score: number;
  rating: 'Needs Improvement' | 'Good' | 'Excellent';
  titleLength: number;
  metaLength: number;
  slug: string;
  checks: SeoCheckItem[];
}

export interface SeoAnalysisInput {
  title: string;
  subtitle?: string;
  metaDescription: string;
  focusKeyword: string;
  bodyHtml: string;
  coverAltOrCaption?: string;
  slugOverride?: string;
}

const FOCUS_STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'also', 'am', 'an', 'and',
  'any', 'are', 'as', 'at', 'be', 'because', 'been', 'before', 'being', 'between', 'both',
  'but', 'by', 'can', 'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each',
  'for', 'from', 'further', 'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers',
  'him', 'his', 'how', 'if', 'in', 'into', 'is', 'it', 'its', 'just', 'like', 'made',
  'make', 'may', 'me', 'might', 'more', 'most', 'must', 'my', 'new', 'no', 'nor', 'not',
  'now', 'of', 'off', 'on', 'once', 'one', 'only', 'or', 'other', 'our', 'out', 'over',
  'own', 're', 'said', 'say', 'says', 'she', 'should', 'since', 'so', 'some', 'such',
  'than', 'that', 'the', 'their', 'them', 'then', 'there', 'these', 'they', 'this',
  'those', 'through', 'to', 'too', 'under', 'until', 'up', 'upon', 'us', 'very', 'via',
  'was', 'way', 'we', 'were', 'what', 'when', 'where', 'which', 'while', 'who', 'why',
  'will', 'with', 'would', 'you', 'your', 'gains', 'status', 'faces', 'facing', 'amid'
]);

export function slugifyText(value: string): string {
  return String(value || '')
    .toLowerCase()
    .replace(/['’]s\b/g, '-s')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)+/g, '');
}

function stripTags(html: string): string {
  return html
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&rsquo;|&lsquo;/gi, "'")
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractSignals(bodyHtml: string, subtitle = '', coverAltOrCaption = '') {
  const html = bodyHtml || '';

  // Remove figure/figcaption blocks when inspecting body & opening paragraph
  const withoutFigures = html
    .replace(/<figure\b[^>]*>[\s\S]*?<\/figure>/gi, '\n')
    .replace(/<figcaption\b[^>]*>[\s\S]*?<\/figcaption>/gi, '\n');

  const blocks: string[] = [];
  const blockMatches = withoutFigures.match(/<(?:p|div|li|blockquote|h[1-6])\b[^>]*>[\s\S]*?<\/(?:p|div|li|blockquote|h[1-6])>/gi);
  if (blockMatches && blockMatches.length > 0) {
    for (const block of blockMatches) {
      const text = stripTags(block);
      if (text) blocks.push(text);
    }
  } else {
    const plain = stripTags(withoutFigures);
    if (plain) blocks.push(plain);
  }

  const openingParagraph = blocks[0] || '';
  const fullBodyText = blocks.join(' ');

  // Collect H2/H3 subheadings plus article Subheading field
  const headingParts: string[] = [];
  if (subtitle.trim()) headingParts.push(subtitle.trim());
  const hMatches = html.match(/<h[23]\b[^>]*>[\s\S]*?<\/h[23]>/gi);
  if (hMatches) {
    for (const h of hMatches) {
      const text = stripTags(h);
      if (text) headingParts.push(text);
    }
  }
  const subheadingText = headingParts.join(' ');

  // Collect image alt attributes, captions, and cover caption/alt
  const altParts: string[] = [];
  if (coverAltOrCaption.trim()) altParts.push(coverAltOrCaption.trim());
  const altRegex = /<img\b[^>]*\balt=(["'])(.*?)\1/gi;
  let match: RegExpExecArray | null;
  while ((match = altRegex.exec(html)) !== null) {
    if (match[2]?.trim()) altParts.push(match[2].trim());
  }
  const capMatches = html.match(/<figcaption\b[^>]*>[\s\S]*?<\/figcaption>/gi);
  if (capMatches) {
    for (const cap of capMatches) {
      const text = stripTags(cap);
      if (text) altParts.push(text);
    }
  }
  const imageAltText = altParts.join(' ');

  return { openingParagraph, fullBodyText, subheadingText, imageAltText };
}

/**
 * Selects the strongest 1-2 word Focus Keyword from headline + article SEO signals.
 */
export function pickBestFocusKeyword({
  title = '',
  subtitle = '',
  bodyHtml = '',
  metaDescription = '',
  coverAltOrCaption = '',
}: {
  title?: string;
  subtitle?: string;
  bodyHtml?: string;
  metaDescription?: string;
  coverAltOrCaption?: string;
}): string {
  const { openingParagraph, fullBodyText, subheadingText, imageAltText } = extractSignals(
    bodyHtml,
    subtitle,
    coverAltOrCaption
  );

  const tokenize = (raw: string) =>
    String(raw || '')
      .replace(/['’]s\b/gi, '')
      .replace(/[^a-zA-Z0-9\s-]/g, ' ')
      .split(/\s+/)
      .map(w => w.replace(/^-+|-+$/g, '').trim())
      .filter(w => w.length >= 2);

  const candidates = new Map<string, string>(); // lower -> display form
  const registerFromText = (raw: string, allowSingleStopFilter: boolean) => {
    const tokens = tokenize(raw);
    for (let i = 0; i < tokens.length; i++) {
      const w1 = tokens[i];
      const l1 = w1.toLowerCase();
      if (!allowSingleStopFilter || (!FOCUS_STOP_WORDS.has(l1) && !/^\d+$/.test(l1) && l1.length >= 3)) {
        if (!candidates.has(l1)) candidates.set(l1, w1);
      }
      if (i < tokens.length - 1) {
        const w2 = tokens[i + 1];
        const l2 = w2.toLowerCase();
        if (!FOCUS_STOP_WORDS.has(l1) && !FOCUS_STOP_WORDS.has(l2)) {
          const phrase = `${w1} ${w2}`;
          const lowerPhrase = phrase.toLowerCase();
          if (!candidates.has(lowerPhrase)) candidates.set(lowerPhrase, phrase);
        }
      }
    }
  };

  registerFromText(title, true);
  if (candidates.size === 0) {
    registerFromText(subtitle || openingParagraph || fullBodyText, true);
  }
  if (candidates.size === 0) {
    return '';
  }

  const titleLower = title.toLowerCase();
  const slugLower = slugifyText(title);
  const metaLower = metaDescription.toLowerCase();
  const openLower = openingParagraph.toLowerCase();
  const bodyLower = fullBodyText.toLowerCase();
  const subLower = subheadingText.toLowerCase();
  const altLower = imageAltText.toLowerCase();

  let bestDisplay = '';
  let bestScore = -1;

  for (const [lower, display] of candidates.entries()) {
    const kwSlug = slugifyText(lower);
    let score = 0;
    if (titleLower.includes(lower)) score += 15;
    if (kwSlug && slugLower.includes(kwSlug)) score += 10;
    if (metaLower.includes(lower)) score += 10;
    if (openLower.includes(lower)) score += 15;
    if (bodyLower.includes(lower)) score += 10;
    if (subLower.includes(lower)) score += 10;
    if (altLower.includes(lower)) score += 10;

    // Bonus for frequency in body & 2-word specificity
    if (bodyLower && lower.length >= 3) {
      const escaped = lower.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const count = (bodyLower.match(new RegExp(escaped, 'g')) || []).length;
      score += Math.min(8, count * 2);
    }
    if (lower.includes(' ')) score += 3;
    if (/^[A-Z]/.test(display)) score += 2;

    if (score > bestScore) {
      bestScore = score;
      bestDisplay = display;
    }
  }

  return bestDisplay;
}

/**
 * Evaluates all 9 SEO checks and computes a 0-100 score + rating label.
 */
export function analyzeArticleSeo({
  title,
  subtitle = '',
  metaDescription,
  focusKeyword,
  bodyHtml,
  coverAltOrCaption = '',
  slugOverride,
}: SeoAnalysisInput): SeoAnalysisResult {
  const cleanTitle = (title || '').trim();
  const cleanMeta = (metaDescription || '').trim();
  const cleanKw = (focusKeyword || '').trim().toLowerCase();
  const slug = slugOverride ? slugifyText(slugOverride) : slugifyText(cleanTitle);
  const kwSlug = slugifyText(cleanKw);

  const { openingParagraph, fullBodyText, subheadingText, imageAltText } = extractSignals(
    bodyHtml,
    subtitle,
    coverAltOrCaption
  );

  const hasKw = cleanKw.length > 0;
  const inTitle = hasKw && cleanTitle.toLowerCase().includes(cleanKw);
  const inMeta = hasKw && cleanMeta.toLowerCase().includes(cleanKw);
  const inSlug = hasKw && Boolean(kwSlug) && slug.includes(kwSlug);
  const inOpening = hasKw && openingParagraph.toLowerCase().includes(cleanKw);
  const inBody = hasKw && fullBodyText.toLowerCase().includes(cleanKw);
  const inSubheading = hasKw && subheadingText.toLowerCase().includes(cleanKw);
  const inImageAlt = hasKw && imageAltText.toLowerCase().includes(cleanKw);

  const titleLength = cleanTitle.length;
  const metaLength = cleanMeta.length;
  const titleLengthOk = titleLength >= 10 && titleLength <= 60;
  const metaLengthOk = metaLength >= 120 && metaLength <= 160;

  const weightedChecks: Array<{ item: SeoCheckItem; weight: number }> = [
    {
      weight: 15,
      item: {
        id: 'title_kw',
        label: 'Add the focus keyword to the SEO Title or Headline.',
        passed: inTitle,
      },
    },
    {
      weight: 10,
      item: {
        id: 'meta_kw',
        label: 'Include the focus keyword in the Meta Description.',
        passed: inMeta,
      },
    },
    {
      weight: 10,
      item: {
        id: 'slug_kw',
        label: 'Article URL slug contains the focus keyword.',
        passed: inSlug,
      },
    },
    {
      weight: 10,
      item: {
        id: 'opening_kw',
        label: 'Mention the focus keyword in the opening paragraph.',
        passed: inOpening,
      },
    },
    {
      weight: 10,
      item: {
        id: 'body_kw',
        label: 'Include the focus keyword within the main article body.',
        passed: inBody,
      },
    },
    {
      weight: 10,
      item: {
        id: 'heading_kw',
        label: 'Use the focus keyword in at least one H2 or H3 subheading.',
        passed: inSubheading,
      },
    },
    {
      weight: 10,
      item: {
        id: 'image_kw',
        label: 'Add the focus keyword to your Cover Image ALT / Caption or inline image ALT.',
        passed: inImageAlt,
      },
    },
    {
      weight: 15,
      item: {
        id: 'title_len',
        label: titleLengthOk
          ? `Optimal SEO Title length (${titleLength}/60 chars).`
          : `Keep SEO Title between 10 and 60 characters (currently ${titleLength}).`,
        passed: titleLengthOk,
      },
    },
    {
      weight: 10,
      item: {
        id: 'meta_len',
        label: metaLengthOk
          ? `Optimal meta description length (${metaLength}/160 chars).`
          : `Keep meta description between 120 and 160 characters (currently ${metaLength}/160).`,
        passed: metaLengthOk,
      },
    },
  ];

  const score = weightedChecks.reduce((acc, entry) => acc + (entry.item.passed ? entry.weight : 0), 0);
  const rating: SeoAnalysisResult['rating'] =
    score >= 80 ? 'Excellent' : score >= 50 ? 'Good' : 'Needs Improvement';

  return {
    score,
    rating,
    titleLength,
    metaLength,
    slug,
    checks: weightedChecks.map(entry => entry.item),
  };
}
