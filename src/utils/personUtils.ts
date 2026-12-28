const EXACT_NAME_OVERRIDES: Record<string, string> = {
  'кристофера нолана': 'Кристофер Нолан',
  'даниэль канемана': 'Даниэль Канеман',
  'даниэля канемана': 'Даниэль Канеман',
  'стивена спилберга': 'Стивен Спилберг',
  'питера джексона': 'Питер Джексон',
  'дэвида финчера': 'Дэвид Финчер',
  'квентина тарантино': 'Квентин Тарантино',
  'ридли скотта': 'Ридли Скотт',
  'джеймса кэмерона': 'Джеймс Кэмерон',
  'дени вильнёва': 'Дени Вильнёв',
  'дени вильнева': 'Дени Вильнёв',
  'фрэнк герберта': 'Фрэнк Герберт',
  'фрэнка герберта': 'Фрэнк Герберт',
  'стивена кинга': 'Стивен Кинг',
  'джорджа мартина': 'Джордж Мартин',
  'джорджа р. р. мартина': 'Джордж Р. Р. Мартин',
  'джорджа р.р. мартина': 'Джордж Р. Р. Мартин',
  'винса гиллигана': 'Винс Гиллиган',
  'андрея тарковского': 'Андрей Тарковский',
  'алексея балабанова': 'Алексей Балабанов',
  'леонида гайдая': 'Леонид Гайдай',
  'сергея бодрова': 'Сергей Бодров',
};

const MASCULINE_FIRST_NAME_GENITIVE: Record<string, string> = {
  кристофера: 'Кристофер',
  стивена: 'Стивен',
  питера: 'Питер',
  дэвида: 'Дэвид',
  джеймса: 'Джеймс',
  джорджа: 'Джордж',
  фрэнка: 'Фрэнк',
  даниэля: 'Даниэль',
  квентина: 'Квентин',
  ридли: 'Ридли',
  майкла: 'Майкл',
  джона: 'Джон',
  пола: 'Пол',
  роберта: 'Роберт',
  мартина: 'Мартин',
  александра: 'Александр',
  андрея: 'Андрей',
  сергея: 'Сергей',
  алексея: 'Алексей',
  дмитрия: 'Дмитрий',
  владимира: 'Владимир',
  михаила: 'Михаил',
  николая: 'Николай',
};

const PROTECTED_RU_WORDS = new Set([
  'дюма',
  'золя',
  'гойя',
  'санчо',
  'исса',
  'айра',
  'анна',
  'эмма',
  'саша',
  'миша',
  'илья',
  'никита',
  'бренда',
  'пина',
  'маккенна',
]);

function matchCase(source: string, replacement: string): string {
  if (!source) return replacement;
  if (source === source.toUpperCase() && source !== source.toLowerCase()) {
    return replacement.toUpperCase();
  }
  if (source[0] === source[0].toUpperCase()) {
    return replacement.charAt(0).toUpperCase() + replacement.slice(1);
  }
  return replacement;
}

function cleanSpaces(value: string): string {
  return value.replace(/\u00A0/g, ' ').replace(/\s+/g, ' ').trim();
}

function isInitialToken(token: string): boolean {
  return /^[A-Za-zА-Яа-яЁё]\.?$/.test(token);
}

function isCyrillicWord(token: string): boolean {
  return /^[А-Яа-яЁё-]+$/.test(token);
}

function normalizeRuWordWithEnHint(ruWord: string, enWord: string): string {
  const lowerRu = ruWord.toLowerCase();
  const lowerEn = enWord.toLowerCase().replace(/[^a-z-]/g, '');
  if (!isCyrillicWord(ruWord) || !lowerEn || PROTECTED_RU_WORDS.has(lowerRu)) {
    return ruWord;
  }

  if (
    lowerRu.length >= 7 &&
    lowerRu.endsWith('ого') &&
    /(sky|ski|skiy|skoy|oy|y)$/.test(lowerEn)
  ) {
    return ruWord.slice(0, -3) + matchCase(ruWord.slice(-3), 'ий');
  }

  if (
    lowerRu.length >= 5 &&
    lowerRu.endsWith('я') &&
    !/[аеёиоуыэюя]я$/.test(lowerRu) &&
    !lowerRu.endsWith('нья') &&
    lowerEn.endsWith('l')
  ) {
    return ruWord.slice(0, -1) + matchCase(ruWord.slice(-1), 'ь');
  }

  if (
    lowerRu.length >= 5 &&
    lowerRu.endsWith('а') &&
    !/[аеёиоуыэюя]а$/.test(lowerRu) &&
    !lowerRu.endsWith('нна') &&
    /[bcdfghjklmnpqrstvwxz]$/.test(lowerEn) &&
    !/(ah|ha|oa|ia|ya)$/.test(lowerEn)
  ) {
    return ruWord.slice(0, -1);
  }

  return ruWord;
}

function normalizeSurnameWithoutHint(ruWord: string): string {
  const lowerRu = ruWord.toLowerCase();
  if (!isCyrillicWord(ruWord) || PROTECTED_RU_WORDS.has(lowerRu)) {
    return ruWord;
  }
  if (lowerRu.length >= 7 && lowerRu.endsWith('ого')) {
    return ruWord.slice(0, -3) + matchCase(ruWord.slice(-3), 'ий');
  }
  if (
    lowerRu.length >= 5 &&
    lowerRu.endsWith('а') &&
    !/[аеёиоуыэюя]а$/.test(lowerRu) &&
    !lowerRu.endsWith('нна')
  ) {
    return ruWord.slice(0, -1);
  }
  return ruWord;
}

export function normalizeRussianPersonName(ruName: string, enHint = ''): string {
  const cleaned = cleanSpaces(ruName);
  if (!cleaned) return '';

  const lower = cleaned.toLowerCase();
  const override = EXACT_NAME_OVERRIDES[lower];
  if (override) {
    return cleaned === cleaned.toUpperCase() && cleaned !== cleaned.toLowerCase()
      ? override.toUpperCase()
      : override;
  }

  const ruTokens = cleaned.split(' ');
  const ruMainIndices: number[] = [];
  ruTokens.forEach((tok, idx) => {
    if (!isInitialToken(tok)) ruMainIndices.push(idx);
  });

  const cleanEn = cleanSpaces(enHint);
  if (cleanEn) {
    const enMainTokens = cleanEn.split(' ').filter((tok) => !isInitialToken(tok));
    if (enMainTokens.length > 0 && enMainTokens.length === ruMainIndices.length) {
      const nextTokens = [...ruTokens];
      let changed = false;
      ruMainIndices.forEach((tokIdx, pairIdx) => {
        const normalized = normalizeRuWordWithEnHint(ruTokens[tokIdx], enMainTokens[pairIdx]);
        if (normalized !== ruTokens[tokIdx]) {
          nextTokens[tokIdx] = normalized;
          changed = true;
        }
      });
      if (changed) {
        return nextTokens.join(' ');
      }
    }
  }

  if (ruMainIndices.length >= 2) {
    const firstIdx = ruMainIndices[0];
    const firstLower = ruTokens[firstIdx].toLowerCase();
    const mappedFirst = MASCULINE_FIRST_NAME_GENITIVE[firstLower];
    if (mappedFirst) {
      const nextTokens = [...ruTokens];
      nextTokens[firstIdx] = matchCase(ruTokens[firstIdx], mappedFirst);
      const lastIdx = ruMainIndices[ruMainIndices.length - 1];
      nextTokens[lastIdx] = normalizeSurnameWithoutHint(nextTokens[lastIdx]);
      return nextTokens.join(' ');
    }
  }

  return cleaned;
}

export function normalizeRussianPersonNames(ruValue: string, enHintValue = ''): string {
  const cleaned = cleanSpaces(ruValue);
  if (!cleaned) return '';

  const ruParts = cleaned
    .split(',')
    .map((p) => cleanSpaces(p))
    .filter(Boolean);
  if (ruParts.length === 0) return '';

  const enParts = cleanSpaces(enHintValue)
    .split(',')
    .map((p) => cleanSpaces(p))
    .filter(Boolean);

  const aligned = enParts.length === ruParts.length;
  return ruParts
    .map((part, idx) => normalizeRussianPersonName(part, aligned ? enParts[idx] : ''))
    .join(', ');
}

export function normalizeRussianPersonList(ruList: string[], enHints: string[] = []): string[] {
  const aligned = enHints.length === ruList.length;
  return ruList
    .map((name, idx) => normalizeRussianPersonName(name, aligned ? enHints[idx] : ''))
    .filter(Boolean);
}
