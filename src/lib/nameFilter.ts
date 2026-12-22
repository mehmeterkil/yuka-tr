// Veritabanında isimle arama süzgeci (PostgREST). Postgres "İ/i/ı" ve "ç/c" gibi harfleri eş
// saymaz; "cikolata" yazan "ÇİKOLATA"yı da bulsun diye her harfin bütün yazılışları aranır.
const VARIANTS = ['iıİI', 'cçÇC', 'gğĞG', 'oöÖO', 'sşŞS', 'uüûÜÛU', 'aâÂA'];

/** words yalnızca harf ve rakamdan oluşur (bkz. searchWords); böylece süzgecin yapısını bozamaz. */
export function nameFilter(words: string[]): string {
  const letter = (ch: string) => {
    const v = VARIANTS.find((x) => x.includes(ch));
    return v ? `[${v}]` : ch;
  };
  // Sondaki "k" ek alınca yumuşar: fıstık → fıstığı.
  const pattern = (w: string) => [...w].map(letter).join('').replace(/k$/i, '[kKğĞ]');
  return `(${words.map((w) => `or(name.imatch."${pattern(w)}",brand.imatch."${pattern(w)}")`).join(',')})`;
}
