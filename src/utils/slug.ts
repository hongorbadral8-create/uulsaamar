const CYRILLIC_TO_LATIN: Record<string, string> = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'ye', ё: 'yo', ж: 'j',
  з: 'z', и: 'i', й: 'i', к: 'k', л: 'l', м: 'm', н: 'n', о: 'o',
  ө: 'u', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ү: 'u', ф: 'f',
  х: 'kh', ц: 'ts', ч: 'ch', ш: 'sh', щ: 'shch', ъ: '', ы: 'y', ь: '',
  э: 'e', ю: 'yu', я: 'ya',
};

export function transliterateCyrillic(input: string): string {
  return Array.from(input.toLowerCase())
    .map((ch) => (ch in CYRILLIC_TO_LATIN ? CYRILLIC_TO_LATIN[ch] : ch))
    .join('');
}

export function createGuestSlug(name: string, company: string, suffix?: string): string {
  const companyPrefix = company.includes('Уулс') ? 'uuls' : 'sharnarst';
  const namePart = transliterateCyrillic(name)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 28);
  const randomSuffix = suffix || Math.random().toString(36).slice(2, 6);
  const base = namePart ? `${companyPrefix}-${namePart}` : `${companyPrefix}-guest`;
  return `${base}-${randomSuffix}`;
}

export function validateGuestInput(name: string, company: string): { valid: boolean; error?: string } {
  const cleanName = (name || '').trim();
  if (cleanName.length < 2) {
    return { valid: false, error: 'Зочны нэр хамгийн багадаа 2 тэмдэгт байх ёстой.' };
  }
  if (cleanName.length > 80) {
    return { valid: false, error: 'Зочны нэр 80 тэмдэгтээс хэтрэхгүй байх ёстой.' };
  }
  if (company !== 'Уулс Заамар' && company !== 'Шар Нарст') {
    return { valid: false, error: 'Компанийн нэр буруу байна.' };
  }
  return { valid: true };
}
