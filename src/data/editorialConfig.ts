import { mainCategories, findCategoryBySlug } from './categoriesData';

export interface PlacementOption {
  key: string;
  label: string;
  shortLabel: string;
}

export const BBC_MAIN_CATEGORIES: string[] = mainCategories.map((c) => c.name);

export const BBC_SUBCATEGORIES_BY_MAIN: Array<{
  mainName: string;
  mainSlug: string;
  subcategories: string[];
}> = mainCategories.map((c) => ({
  mainName: c.name,
  mainSlug: c.slug,
  subcategories: c.subcategories.map((s) => s.name),
}));

export const ALL_BBC_SUBCATEGORIES: string[] = mainCategories.flatMap((c) =>
  c.subcategories.map((s) => s.name)
);

export const BBC_ALL_CATEGORY_OPTIONS: string[] = Array.from(
  new Set(
    mainCategories.flatMap((c) => [
      c.name,
      ...c.subcategories.map((s) => s.name),
    ])
  )
);

export function getSubcategoriesForMain(mainName: string): string[] {
  const matched = mainCategories.find(
    (c) => c.name.toLowerCase() === (mainName || '').trim().toLowerCase()
  );
  return matched ? matched.subcategories.map((s) => s.name) : [];
}

export function getCategorySlugByName(name: string): string {
  const found = findCategoryBySlug(name);
  if (found) {
    return found.isMain ? found.main.slug : found.sub?.slug || found.main.slug;
  }
  return encodeURIComponent(name.trim().replace(/\s+/g, '-'));
}

export const BBC_PLACEMENTS: PlacementOption[] = [
  { key: 'archive', label: 'None (category & search only)', shortLabel: 'Category & Search' },
  { key: 'left_panel', label: 'Left Panel', shortLabel: 'Left Panel' },
  { key: 'a_plus', label: 'A +', shortLabel: 'A +' },
  { key: 'latest', label: 'Latest Updates', shortLabel: 'Latest Updates' },
  { key: 'trending', label: 'Trending', shortLabel: 'Trending' },
  { key: 'editors_pick', label: 'Editors pick', shortLabel: 'Editors pick' },
  { key: 'indepth', label: 'Indepth', shortLabel: 'Indepth' },
  { key: 'infocus', label: 'Infocus', shortLabel: 'Infocus' },
];

export function normalizePlacementKey(key?: string | null): string {
  if (!key || key === 'archive' || key === 'none') return 'archive';
  const clean = key.toLowerCase().trim();
  if (clean === 'left_panel' || clean === 'hero_secondary' || clean === 'left panel') return 'left_panel';
  if (clean === 'a_plus' || clean === 'hero_lead' || clean === 'a +' || clean === 'a+' || clean === 'a+l') return 'a_plus';
  if (clean === 'latest' || clean === 'hero_side' || clean === 'latest updates' || clean === 'latest news') return 'latest';
  if (clean === 'trending' || clean === 'trending now' || clean === 'trending_lead') return 'trending';
  if (clean === 'editors_pick' || clean === 'editor_lead' || clean === 'editor_side' || clean === 'editors pick' || clean === "editor's pick") return 'editors_pick';
  if (clean === 'indepth' || clean === 'indepth_lead' || clean === 'indepth_cards' || clean === 'in-depth') return 'indepth';
  if (clean === 'infocus' || clean === 'infocus_lead' || clean === 'infocus_side' || clean === 'in focus') return 'infocus';
  if (clean === 'politics_grid' || clean === 'politics' || clean === 'eu_leaders') return 'archive';
  if (clean === 'human_rights' || clean === 'human rights') return 'archive';
  if (clean === 'sports_cards' || clean === 'sports' || clean === 'sport') return 'archive';
  if (clean === 'digest_lead' || clean === 'digest_item' || clean.startsWith('digest_')) return 'archive';
  if (clean === 'more_news' || clean === 'more_news_vanessa' || clean === 'more_news_burnham' || clean === 'more_news_side') return 'archive';
  return clean;
}

export function getPlacementLabel(key?: string | null): string {
  const normalized = normalizePlacementKey(key);
  const found = BBC_PLACEMENTS.find((p) => p.key === normalized);
  return found ? found.label : (key || 'None (category & search only)');
}

export function getPlacementShortLabel(key?: string | null): string {
  const normalized = normalizePlacementKey(key);
  const found = BBC_PLACEMENTS.find((p) => p.key === normalized);
  return found ? found.shortLabel : (key || 'Category & Search');
}
