// Wraps the id map onto the globe, on the graphics chip. For each pixel it takes
// four nearby points, finds the country under each and blends their colours,
// which smooths coasts; where they disagree there is an edge to draw. Grid
// lines, shade and haze then give it the look of a ball.

import { Skia } from '@shopify/react-native-skia';

const SOURCE = `
uniform shader ids;
uniform shader lookup;
uniform float2 center;
uniform float radius;
uniform float4 view;    // cos λ, sin λ, cos φ, sin φ
uniform float2 mapSize;
uniform float4 depth;   // shade, variation, grid, haze
uniform float3 hazeColor;

const float PI = 3.14159265;
const float SPREAD = 0.6; // how far the four points sit from the pixel
const float GRID_STEP = 15.0; // degrees
const float3 LIGHT = float3(-0.45, 0.5, 0.74); // from the upper left

// Longitude and latitude under a point, in radians.
float2 lonLatAt(float2 p) {
  float vy = (p.x - center.x) / radius;
  float vz = (center.y - p.y) / radius;
  float vx = sqrt(max(0.0, 1.0 - vy * vy - vz * vz));
  float a = view.z * vx - view.w * vz;
  float x = view.x * a - view.y * vy;
  float y = view.y * a + view.x * vy;
  float z = view.w * vx + view.z * vz;
  return float2(atan(y, x), asin(clamp(z, -1.0, 1.0)));
}

float idAt(float2 p) {
  float2 at = (lonLatAt(p) / float2(2.0 * PI, -PI) + 0.5) * mapSize;
  return floor(ids.eval(clamp(at, float2(0.5), mapSize - 0.5)).r * 255.0 + 0.5);
}

float4 entry(float id, float row) {
  return float4(lookup.eval(float2(id + 0.5, row + 0.5)));
}

// A country's own slightly lighter or darker take on its colour.
float3 tone(float id) {
  return min(entry(id, 0.0).rgb * (1.0 + (fract(id * 0.618034) - 0.5) * 2.0 * depth.y), float3(1.0));
}

// 1 on a line of latitude or longitude, fading to 0 a point away.
float gridAt(float2 p, float nz) {
  float2 at = degrees(lonLatAt(p));
  float2 off = abs(mod(at + 0.5 * GRID_STEP, GRID_STEP) - 0.5 * GRID_STEP);
  off.x *= cos(radians(at.y));
  float perPoint = degrees(1.0) / (radius * max(nz, 0.2));
  return 1.0 - clamp(min(off.x, off.y) / perPoint, 0.0, 1.0);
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
      color += float4(tone(id), 1.0) * 0.25;
      float s = entry(id, 2.0).r;
      if (s > strength) {
        strength = s;
        rim = entry(id, 1.0).rgb;
      }
    }
  }
  bool edge = found.x != found.y || found.y != found.z || found.z != found.w;
  if (edge) color = mix(color, float4(rim, 1.0), strength);

  float2 n = float2(p.x - center.x, center.y - p.y) / radius;
  float nz = sqrt(max(0.0, 1.0 - dot(n, n)));
  color = mix(color, float4(1.0), gridAt(p, nz) * depth.z);

  float lit = smoothstep(-0.1, 1.0, dot(float3(n, nz), LIGHT));
  color.rgb = min(color.rgb * mix(1.0 - depth.x, 1.0 + 0.3 * depth.x, lit), float3(color.a));

  float haze = pow(1.0 - nz, 2.5) * depth.w;
  color = mix(color, float4(hazeColor, 1.0), haze);
  return half4(color * inside);
}
`;

export const globeShader = Skia.RuntimeEffect.Make(SOURCE)!;
