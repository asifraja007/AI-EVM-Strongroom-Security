varying vec2 atlas;
varying vec3 viewPosition;
varying vec3 surfaceNormal;
void main() {
  atlas = vec2(uv.x,1.-uv.y);
  vec4 mv = modelViewMatrix * vec4(position,1.);
  viewPosition = -mv.xyz;
  surfaceNormal = normalMatrix * normal;
  gl_Position = projectionMatrix * mv;
}
