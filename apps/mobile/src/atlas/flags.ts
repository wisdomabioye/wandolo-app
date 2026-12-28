/** The flag emoji for an ISO alpha-2 code: the fallback until every country's
 *  flag image is in the content. */
export function flagEmoji(code: string): string {
  return [...code.toUpperCase()]
    .map((letter) => String.fromCodePoint(0x1f1e6 + letter.charCodeAt(0) - 65))
    .join('');
}
