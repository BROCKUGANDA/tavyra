/** TAVYRA Living Relay — network flow pathway GLSL. Authored for TAVYRA. */
export const FLOW_VERT = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const FLOW_FRAG = /* glsl */ `
precision highp float;
varying vec2 vUv;
uniform float uTime;
uniform float uMotion;
uniform vec3 uColor;
void main() {
  float speed = 0.55 * uMotion;
  float t = vUv.x * 6.0 - uTime * speed;
  float pulse = smoothstep(0.42, 0.5, abs(fract(t) - 0.5));
  float edge = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x);
  float a = 0.22 * edge + (0.55 * pulse + 0.12) * edge * uMotion;
  if (uMotion < 0.5) a = 0.3 * edge;
  gl_FragColor = vec4(uColor, a);
}
`;
