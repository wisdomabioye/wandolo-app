// Every answer is one integer, so scoring and storage don't care about the
// question type: an option index, an encoded ordering, or an encoded country.
// The content build encodes the correct answer the same way.

/** `order[i]` is the option the player placed i-th. */
export function encodeOrder(order: readonly number[]): number {
  return order.reduce((acc, i) => acc * order.length + i, 0);
}

export function decodeOrder(value: number, length: number): number[] {
  const order: number[] = [];
  for (let rest = value, i = 0; i < length; i++, rest = Math.floor(rest / length)) {
    order.unshift(rest % length);
  }
  return order;
}

/** ISO alpha-2 → integer. */
export function encodeCountry(code: string): number {
  const c = code.toUpperCase();
  return (c.charCodeAt(0) - 65) * 26 + (c.charCodeAt(1) - 65);
}

export function decodeCountry(value: number): string {
  return String.fromCharCode(65 + Math.floor(value / 26), 65 + (value % 26));
}
