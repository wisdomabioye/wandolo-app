// Wraps the id map onto the globe, on the graphics chip. For each pixel it takes
// four nearby points, finds the country under each and blends their colours,
// which smooths coasts; where they disagree there is an edge to draw.

import { Skia } from '@shopify/react-native-skia';

const SOURCE = `
uniform shader ids;
uniform shader lookup;
uniform float2 center;
uniform float radius;
uniform float4 view;    // cos λ, sin λ, cos φ, sin φ
uniform float2 mapSize;

const float PI = 3.14159265;
const float SPREAD = 0.6; // how far the four points sit from the pixel

float idAt(float2 p) {
  float vy = (p.x - center.x) / radius;
  float vz = (center.y - p.y) / radius;
  float vx = sqrt(max(0.0, 1.0 - vy * vy - vz * vz));
  float a = view.z * vx - view.w * vz;
  float x = view.x * a - view.y * vy;
  float y = view.y * a + view.x * vy;
  float z = view.w * vx + view.z * vz;
  float2 at = float2(atan(y, x) / (2.0 * PI) + 0.5, 0.5 - asin(clamp(z, -1.0, 1.0)) / PI) * mapSize;
  return floor(ids.eval(clamp(at, float2(0.5), mapSize - 0.5)).r * 255.0 + 0.5);
}

float4 entry(float id, float row) {
  return float4(lookup.eval(float2(id + 0.5, row + 0.5)));
}

half4 main(float2 p) {
  float inside = clamp(radius - distance(p, center), 0.0, 1.0);
  if (inside <= 0.0) return half4(0.0);

  float4 found = float4(
    idAt(p + SPREAD * float2(-1.0, -0.35)),
    idAt(p + SPREAD * float2(0.35, -1.0)),
    idAt(p + SPREAD * float2(1.0, 0.35)),
    idAt(p + SPREAD * float2(-0.35, 1.0)));

  float4 color = float4(0.0);
  float3 rim = float3(0.0);
  float strength = 0.0;
  for (int i = 0; i < 4; i++) {
    float id = found[i];
    if (id > 0.0) {
      color += float4(entry(id, 0.0).rgb, 1.0) * 0.25;
      float s = entry(id, 2.0).r;
      if (s > strength) {
        strength = s;
        rim = entry(id, 1.0).rgb;
      }
    }
  }
  bool edge = found.x != found.y || found.y != found.z || found.z != found.w;
  if (edge) color = mix(color, float4(rim, 1.0), strength);
  return half4(color * inside);
}
`;

export const globeShader = Skia.RuntimeEffect.Make(SOURCE)!;
