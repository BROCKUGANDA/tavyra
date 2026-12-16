/** TAVYRA Living Relay — procedural topographic terrain GLSL (value-noise FBM + contour bands + fresnel light). Authored for TAVYRA. */
export const TERRAIN_VERT = /* glsl */ `
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vView;
void main() {
  vPos = position;
  vNormal = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}
`;

export const TERRAIN_FRAG = /* glsl */ `
precision highp float;
varying vec3 vPos;
varying vec3 vNormal;
varying vec3 vView;
uniform float uTime;
uniform float uMotion;
uniform vec3 uTerrainLow;
uniform vec3 uTerrainHigh;
uniform vec3 uCoastline;
uniform vec3 uAtmosphere;

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash(i), hash(i + vec3(1,0,0)), f.x),
        mix(hash(i + vec3(0,1,0)), hash(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hash(i + vec3(0,0,1)), hash(i + vec3(1,0,1)), f.x),
        mix(hash(i + vec3(0,1,1)), hash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 4; i++) {
    v += a * noise(p);
    p *= 2.03;
    a *= 0.5;
  }
  return v;
}

void main() {
  vec3 n = normalize(vPos);
  float h = fbm(n * 2.6 + 11.3);

  // Topographic contour banding — the cartographic linework of the identity.
  float bands = h * 16.0;
  float bandDist = abs(fract(bands) - 0.5);
  float contour = smoothstep(0.42, 0.5, bandDist);

  // Graticule: lat/long reference lines.
  float lat = asin(clamp(n.y, -1.0, 1.0)) * 57.2958;
  float lon = atan(n.z, n.x) * 57.2958;
  float latLine = smoothstep(0.92, 1.0, abs(sin(lat * 3.14159 / 6.0)));
  float lonLine = smoothstep(0.94, 1.0, abs(sin(lon * 3.14159 / 6.0)));
  float graticule = max(latLine, lonLine) * 0.10;

  vec3 base = mix(uTerrainLow, uTerrainHigh, smoothstep(0.25, 0.85, h));
  base = mix(base, uCoastline, contour * 0.35);
  base += graticule;

  // Gentle breathing of the contour field (disabled under reduced motion).
  float breathe = 1.0 + uMotion * 0.02 * sin(uTime * 0.6 + h * 4.0);
  base *= breathe;

  // Fresnel atmosphere rim.
  float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 2.6);
  base += uAtmosphere * fres * 0.55;

  // Simple headlight shading.
  float light = 0.55 + 0.45 * max(dot(normalize(vNormal), normalize(vView)), 0.0);
  gl_FragColor = vec4(base * light, 1.0);
}
`;
