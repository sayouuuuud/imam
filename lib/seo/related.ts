const STOP_WORDS = new Set([
  "الشيخ", "السيد", "سلامة", "مراد", "خطبة", "الجمعة", "درس", "الدروس",
  "الخطبة", "المقال", "كتاب", "الكتاب", "الجزء", "الحلقة", "الأولى",
  "الثانية", "الثالثة", "الله", "محمد", "عليه", "عليها", "عليهم", "وسلم",
  "صلى", "الذي", "التي", "الذين", "عنها", "فيها", "هذا", "هذه", "على", "إلى",
  "للشيخ", "المسلم", "المسلمين", "المسلمة", "المسلمات", "المؤمن", "المؤمنين",
  "الإسلام", "الإسلامي", "الإسلامية", "الشرعية", "الدينية",
  "تذكرة", "الأواه", "المنبرية", "المنبر", "العام", "العامة", "مجموعة",
])

export function topicWords(title: string): string[] {
  const words = title.normalize("NFKC").match(/[\p{L}\p{N}]+/gu) || []
  return [...new Set(words.filter((word) => word.length >= 4 && word.length <= 40 && !STOP_WORDS.has(word)))]
    .sort((a, b) => b.length - a.length).slice(0, 2)
}

export function topicScore(title: string, words: string[]): number {
  const text = title.normalize("NFKC")
  return words.reduce((score, word) => score + (text.includes(word) ? 1 : 0), 0)
}

export function topicTitleKey(title: string): string {
  return (title.normalize("NFKC").match(/[\p{L}\p{N}]+/gu) || [])
    .filter((word) => !STOP_WORDS.has(word))
    .join(" ")
}
