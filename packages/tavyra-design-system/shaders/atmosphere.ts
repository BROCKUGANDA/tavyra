/** TAVYRA Living Relay — fresnel atmosphere GLSL. Authored for TAVYRA. */
export const ATMO_FRAG = /* glsl */ `
precision highp float;
varying vec3 vNormal;
varying vec3 vView;
uniform vec3 uColor;
void main() {
  float fres = pow(1.0 - max(dot(normalize(vNormal), normalize(vView)), 0.0), 3.2);
  gl_FragColor = vec4(uColor, fres * 0.5);
}
`;
