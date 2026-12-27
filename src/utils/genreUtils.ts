import { GENRE_TRANSLATIONS } from '@/config/mediaConfig';
import type { Language } from '@/types/media';

export const TAG_TRANSLATIONS: Record<string, string> = {
  Cozy: 'Уютно',
  Rewatch: 'Пересмотреть',
  Replay: 'Перепройти',
  Reread: 'Перечитать',
  Masterpiece: 'Шедевр',
  Favorite: 'Любимое',
  'Co-op': 'Кооп',
  Multiplayer: 'Мультиплеер',
  Solo: 'Соло',
  'Couch Co-op': 'Диванный кооп',
  Short: 'Короткое',
  Long: 'Длинное',
  Chill: 'Расслабляющее',
  Atmospheric: 'Атмосферное',
  Emotional: 'Эмоциональное',
  'Mind-Bending': 'Ломает мозг',
  Nostalgia: 'Ностальгия',
  'Hidden Gem': 'Скрытая жемчужина',
  'Cult Classic': 'Культовая классика',
  'Must Watch': 'К просмотру',
  'Must Play': 'Обязательно сыграть',
  'Must Read': 'К прочтению',
  Series: 'Серия',
  Trilogy: 'Трилогия',
  DLC: 'DLC',
  Remake: 'Ремейк',
  Indie: 'Инди',
  Retro: 'Ретро',
  VR: 'VR',
  Modded: 'С модами',
  'Story-Rich': 'Сильный сюжет',
  Hardcore: 'Хардкор',
  Casual: 'Казуальная',
  Relaxing: 'Релакс',
  Dark: 'Мрачное',
  Epic: 'Эпичное',
  Funny: 'Смешное',
  Binge: 'Залпом',
  'With Friends': 'С друзьями',
  'Weekend Watch': 'На выходные',
};

export function normalizeTaxonomyKey(raw: string): string {
  return (raw || '')
    .trim()
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/&/g, ' and ')
    .replace(/[\s,_/\\–—-]+/g, ' ')
    .replace(/^[.,;:!?"'()[\]]+|[.,;:!?"'()[\]]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

const JUNK_PHRASE_PATTERNS: RegExp[] = [
  /\bopen\s+library\b/i,
  /\bstaff\s+picks?\b/i,
  /\breading\s+lists?\b/i,
  /\bbest\s*sellers?\b/i,
  /\bprotected\s+daisy\b/i,
  /\baccessible\s+books?\b/i,
  /\bin\s+library\b/i,
  /\blending\s+library\b/i,
  /\boverdrive\b/i,
  /\blarge\s+(print|type)\b/i,
  /\baudiobooks?\b/i,
  /\be[\s-]?books?\b/i,
  /\binternet\s+archive\b/i,
  /\bbook\s+clubs?\b/i,
  /\btranslations?\s+into\b/i,
  /\btranslated\s+from\b/i,
  /\baward\b/i,
  /\bprize\b/i,
  /\bwinner\b/i,
  /\bnominee\b/i,
  /\bfinalist\b/i,
  /\bmedal\b/i,
  /\bignotus\b/i,
  /\bhugo\b/i,
  /\bnebula\b/i,
  /\blocus\b/i,
  /\bpulitzer\b/i,
  /\bbooker\b/i,
  /\bnewbery\b/i,
  /\bcaldecott\b/i,
  /\bпремия\b/i,
  /\bлауреат\b/i,
  /\bнаграда\b/i,
  /\bподборка\b/i,
  /\bсписок\b/i,
  /\bбестселлер/i,
  /\bjuvenile\b/i,
  /\bmiscellaneous\b/i,
  /^general$/i,
  /^other$/i,
  /^unknown$/i,
  /^fiction,\s*/i,
  /\bnew\s+york\s+times\b/i,
  /\bnyt\s+bestseller/i,
  /\bcommon\s+core\b/i,
  /\breading\s+level\b/i,
  /\bseries\b$/i,
  /\bcollection\b$/i,
  /\bselections?\b/i,
  /\bstudy\s+and\s+teaching\b/i,
  /\bcriticism\s+and\s+interpretation\b/i,
  /\bbibliography\b/i,
  /\bcatalogs?\b/i,
  /\bdictionaries?\b/i,
  /\bencyclopedias?\b/i,
];

const CHRONO_CENTURY_PATTERNS: RegExp[] = [
  /^\d{3,4}\s*[-–—]/,
  /[-–—]\s*\d{3,4}$/,
  /^\d{4}s?$/,
  /\b\d{4}\s*[-–—]\s*\d{4}\b/,
  /\b\d{1,2}(st|nd|rd|th)\s+century\b/i,
  /\b(first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth|thirteenth|fourteenth|fifteenth|sixteenth|seventeenth|eighteenth|nineteenth|twentieth|twenty[\s-]?first)\s+century\b/i,
  /\b\d{1,2}\s*век(а|е|ов)?\b/i,
  /\bвек(а|е|ов)?\b/i,
  /^\d+\s*-\s*е$/i,
];

export function isJunkGenre(raw: string): boolean {
  const trimmed = (raw || '').trim();
  if (!trimmed) return true;
  if (trimmed.length < 2 || trimmed.length > 32) return true;
  if (trimmed.includes('--') || trimmed.includes(':')) return true;

  const words = trimmed.split(/\s+/).filter(Boolean);
  if (words.length > 4) return true;

  if (CHRONO_CENTURY_PATTERNS.some((re) => re.test(trimmed))) return true;
  if (JUNK_PHRASE_PATTERNS.some((re) => re.test(trimmed))) return true;

  return false;
}

const GENRE_EN_TO_RU_BY_KEY = new Map<string, string>();
const GENRE_RU_TO_EN_BY_KEY = new Map<string, string>();
const GENRE_CANONICAL_BY_KEY = new Map<string, string>();

for (const [en, ru] of Object.entries(GENRE_TRANSLATIONS)) {
  const enKey = normalizeTaxonomyKey(en);
  const ruKey = normalizeTaxonomyKey(ru);
  if (enKey) {
    GENRE_EN_TO_RU_BY_KEY.set(enKey, ru);
    if (!GENRE_CANONICAL_BY_KEY.has(enKey)) {
      GENRE_CANONICAL_BY_KEY.set(enKey, en);
    }
  }
  if (ruKey) {
    if (!GENRE_RU_TO_EN_BY_KEY.has(ruKey)) {
      GENRE_RU_TO_EN_BY_KEY.set(ruKey, en);
    }
    if (!GENRE_CANONICAL_BY_KEY.has(ruKey)) {
      GENRE_CANONICAL_BY_KEY.set(ruKey, en);
    }
  }
}

const MANUAL_ALIASES: Record<string, string> = {
  'science fiction': 'Sci-Fi',
  'sci fi': 'Sci-Fi',
  'scifi': 'Sci-Fi',
  'sci fi and fantasy': 'Sci-Fi',
  'science fiction and fantasy': 'Sci-Fi',
  'sf': 'Sci-Fi',
  'научная фантастика': 'Sci-Fi',
  'фантастика': 'Sci-Fi',
  'fantasy fiction': 'Fantasy',
  'epic fantasy': 'Epic Fantasy',
  'high fantasy': 'High Fantasy',
  'urban fantasy': 'Urban Fantasy',
  'historical fiction': 'Historical',
  'history': 'Historical',
  'historical drama': 'Historical',
  'simulator': 'Simulation',
  'simulation game': 'Simulation',
  'role playing': 'RPG',
  'role playing game': 'RPG',
  'role playing games': 'RPG',
  'roleplaying': 'RPG',
  'action rpg': 'Action-RPG',
  'first person shooter': 'Shooter',
  'third person shooter': 'Shooter',
  'fps': 'Shooter',
  'real time strategy': 'Strategy',
  'rts': 'Strategy',
  'detective and mystery stories': 'Detective',
  'mystery and detective stories': 'Mystery',
  'mystery fiction': 'Mystery',
  'horror fiction': 'Horror',
  'horror stories': 'Horror',
  'thriller fiction': 'Thriller',
  'suspense fiction': 'Suspense',
  'crime fiction': 'Crime',
  'adventure stories': 'Adventure',
  'action and adventure': 'Action-Adventure',
  'comic books': 'Comics',
  'graphic novels': 'Graphic Novel',
  'dystopia': 'Dystopian',
  'dystopian fiction': 'Dystopian',
  'post apocalyptic': 'Post-Apocalyptic',
  'post apocalyptic fiction': 'Post-Apocalyptic',
  'space opera': 'Space Opera',
  'young adult fiction': 'Young Adult',
  'ya': 'Young Adult',
  'nonfiction': 'Non-Fiction',
  'non fiction': 'Non-Fiction',
  'auto biography': 'Biography',
  'autobiography': 'Biography',
  'biographies': 'Biography',
  'memoirs': 'Memoir',
  'souls like': 'Souls-like',
  'soulslike': 'Souls-like',
  'slice of life': 'Slice of Life',
  'hack and slash': 'Hack and Slash',
  'humorous stories': 'Comedy',
  'humor': 'Comedy',
  'humour': 'Comedy',
  'love stories': 'Romance',
  'romantic': 'Romance',
  'children s': 'Kids',
  'children': 'Kids',
  'classics': 'Classic',
  'classic literature': 'Classic',
  'dramas': 'Drama',
  'dramatic': 'Drama',
  'story rich': 'Story',
  'co op': 'Co-op',
  'coop': 'Co-op',
  'war stories': 'War',
  'spy': 'Espionage',
  'spy fiction': 'Espionage',
  'superhero': 'Superheroes',
  'political fiction': 'Political',
  'gothic fiction': 'Gothic',
  'short stories': 'Short Stories',
};

for (const [alias, canonical] of Object.entries(MANUAL_ALIASES)) {
  const key = normalizeTaxonomyKey(alias);
  if (key) {
    GENRE_CANONICAL_BY_KEY.set(key, canonical);
  }
}

const TAG_EN_TO_RU_BY_KEY = new Map<string, string>();
const TAG_RU_TO_EN_BY_KEY = new Map<string, string>();

for (const [en, ru] of Object.entries(TAG_TRANSLATIONS)) {
  const enKey = normalizeTaxonomyKey(en);
  const ruKey = normalizeTaxonomyKey(ru);
  if (enKey) TAG_EN_TO_RU_BY_KEY.set(enKey, ru);
  if (ruKey) TAG_RU_TO_EN_BY_KEY.set(ruKey, en);
}

export function canonicalizeGenre(raw: string): string | null {
  const cleanedWhitespace = (raw || '').trim().replace(/\s+/g, ' ');
  if (!cleanedWhitespace || isJunkGenre(cleanedWhitespace)) return null;

  const key = normalizeTaxonomyKey(cleanedWhitespace);
  if (!key) return null;

  const canonical = GENRE_CANONICAL_BY_KEY.get(key);
  if (canonical) return canonical;

  return cleanedWhitespace;
}

export function cleanGenres(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[,;/|]/)
      : [];

  const seen = new Set<string>();
  const out: string[] = [];

  for (const entry of list) {
    const str = typeof entry === 'string' ? entry : entry == null ? '' : String(entry);
    const canonical = canonicalizeGenre(str);
    if (!canonical) continue;
    const key = normalizeTaxonomyKey(canonical);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(canonical);
  }

  return out;
}

export function cleanTags(raw: unknown): string[] {
  const list = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(/[,;/|]/)
      : [];

  const seen = new Set<string>();
  const out: string[] = [];

  for (const entry of list) {
    const rawStr = typeof entry === 'string' ? entry : entry == null ? '' : String(entry);
    const cleaned = rawStr.trim().replace(/^#+/, '').replace(/\s+/g, ' ').trim();
    if (!cleaned || isJunkGenre(cleaned)) continue;
    const key = normalizeTaxonomyKey(cleaned);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(cleaned);
  }

  return out;
}

export function lookupGenreTranslation(genre: string, lang: Language): string | null {
  const key = normalizeTaxonomyKey(genre);
  if (!key) return null;

  const canonical = GENRE_CANONICAL_BY_KEY.get(key);
  if (lang === 'ru') {
    if (GENRE_EN_TO_RU_BY_KEY.has(key)) return GENRE_EN_TO_RU_BY_KEY.get(key)!;
    if (canonical) {
      const cKey = normalizeTaxonomyKey(canonical);
      if (GENRE_EN_TO_RU_BY_KEY.has(cKey)) return GENRE_EN_TO_RU_BY_KEY.get(cKey)!;
    }
    return null;
  }

  if (canonical) return canonical;
  if (GENRE_RU_TO_EN_BY_KEY.has(key)) return GENRE_RU_TO_EN_BY_KEY.get(key)!;
  return null;
}

export function lookupTagTranslation(tag: string, lang: Language): string | null {
  const key = normalizeTaxonomyKey(tag);
  if (!key) return null;

  if (lang === 'ru') {
    if (TAG_EN_TO_RU_BY_KEY.has(key)) return TAG_EN_TO_RU_BY_KEY.get(key)!;
  } else if (TAG_RU_TO_EN_BY_KEY.has(key)) {
    return TAG_RU_TO_EN_BY_KEY.get(key)!;
  }

  return lookupGenreTranslation(tag, lang);
}

export function matchesBilingualLabel(raw: string, displayLabel: string, query: string): boolean {
  const q = normalizeTaxonomyKey(query);
  if (!q) return true;
  if (normalizeTaxonomyKey(raw).includes(q)) return true;
  if (normalizeTaxonomyKey(displayLabel).includes(q)) return true;

  const ruAlt = lookupTagTranslation(raw, 'ru');
  if (ruAlt && normalizeTaxonomyKey(ruAlt).includes(q)) return true;

  const enAlt = lookupTagTranslation(raw, 'en');
  if (enAlt && normalizeTaxonomyKey(enAlt).includes(q)) return true;

  return false;
}
