// OKLCH to hex. In OKLCH equal lightness looks equally light whatever the hue,
// so a set of hues can be told apart without some shouting and others fading.

const toByte = (linear: number) => {
  const c = linear <= 0.0031308 ? 12.92 * linear : 1.055 * linear ** (1 / 2.4) - 0.055;
  return Math.round(Math.max(0, Math.min(1, c)) * 255);
};

function linearRgb(l: number, c: number, hue: number): [number, number, number] {
  const a = c * Math.cos((hue * Math.PI) / 180);
  const b = c * Math.sin((hue * Math.PI) / 180);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

const fits = (rgb: number[]) => rgb.every((v) => v >= -0.001 && v <= 1.001);

/** `lightness` 0–1, `chroma` from 0 (grey), `hue` in degrees. A chroma the
 *  screen can't show is eased off rather than clipped, which would shift the hue. */
export function oklch(lightness: number, chroma: number, hue: number): string {
  let c = chroma;
  while (c > 0 && !fits(linearRgb(lightness, c, hue))) c -= 0.005;
  const hex = linearRgb(lightness, Math.max(0, c), hue).map((v) => toByte(v).toString(16).padStart(2, '0'));
  return `#${hex.join('')}`.toUpperCase();
}
