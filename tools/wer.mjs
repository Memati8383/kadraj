/**
 * Kelime hatası oranı (WER) hesabı — B/09 model matrisi.
 *
 * Neden ayrı modül: matris betiği ağ ve model indirme gerektirir, çalıştırılması
 * dakikalar sürer. Ölçümün kendisi ise saf aritmetiktir ve her koşuda test
 * edilebilmelidir. İki iş ayrı dosyada durur.
 *
 * Tanım: WER = (yerine koyma + silme + ekleme) / referans kelime sayısı.
 * Levenshtein mesafesi tam olarak bu toplamı verir.
 */

const ONES = [
  "zero",
  "one",
  "two",
  "three",
  "four",
  "five",
  "six",
  "seven",
  "eight",
  "nine",
  "ten",
  "eleven",
  "twelve",
  "thirteen",
  "fourteen",
  "fifteen",
  "sixteen",
  "seventeen",
  "eighteen",
  "nineteen",
];
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"];

/**
 * 0–99 arası sayıyı İngilizce kelimeye çevirir; desteklenmeyen değerde null.
 * Aralık bilinçli olarak dar: uydurma değil, ölçülen fixture'ın ihtiyacı.
 */
export const numberToWords = (value) => {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0 || number > 99) return null;
  if (number < 20) return ONES[number];
  const tens = Math.floor(number / 10);
  const ones = number % 10;
  return ones === 0 ? TENS[tens] : `${TENS[tens]} ${ONES[ones]}`;
};

/**
 * Karşılaştırma için normalleştirme: küçük harf, noktalama ve fazla boşluk yok.
 * Türkçe `İ`/`ı` gibi harfler için yerel küçük harfe çevirme kullanılır.
 *
 * Sayılar kelimeye açılır: model `-16` yazsa da referans `minus sixteen` yazsa da
 * aynı şeyi söyler. Aksi hâlde yazım farkı konuşma hatası gibi sayılırdı.
 */
export const normalizeWords = (text, locale = "tr") => {
  const prepared = String(text ?? "")
    .toLocaleLowerCase(locale)
    .replace(/(^|[^\p{L}\p{N}])-(\d+)/gu, "$1minus $2");
  return prepared
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .flatMap((token) => {
      if (!/^\d+$/.test(token)) return [token];
      const words = numberToWords(token);
      return words ? words.split(" ") : [token];
    });
};

/** İki kelime dizisi arasındaki Levenshtein mesafesi (ekleme/silme/yerine koyma). */
export const editDistance = (a, b) => {
  let previous = Array.from({ length: b.length + 1 }, (_, index) => index);
  for (let row = 1; row <= a.length; row += 1) {
    const current = [row];
    for (let column = 1; column <= b.length; column += 1) {
      const cost = a[row - 1] === b[column - 1] ? 0 : 1;
      current[column] = Math.min(
        previous[column] + 1,
        current[column - 1] + 1,
        previous[column - 1] + cost,
      );
    }
    previous = current;
  }
  return previous[b.length];
};

/**
 * WER. Referans boşsa `null` döner: sıfıra bölme uydurulmaz, "0 % hata" yalanı
 * yazılmaz.
 *
 * @returns {{wer: number, referenceWords: number, actualWords: number} | null}
 */
export const wordErrorRate = (reference, hypothesis, locale = "tr") => {
  const expected = normalizeWords(reference, locale);
  const actual = normalizeWords(hypothesis, locale);
  if (expected.length === 0) return null;
  return {
    wer: editDistance(expected, actual) / expected.length,
    referenceWords: expected.length,
    actualWords: actual.length,
  };
};
