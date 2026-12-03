export const pigmentNoiseGLSL = `
float pigmentHash(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
  v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.y)*v.z);
}

float pigmentNoise(vec2 p) {
  vec2 cell=floor(p), fraction=fract(p);
  fraction=fraction*fraction*(3.-2.*fraction);
  return mix(mix(pigmentHash(cell),pigmentHash(cell+vec2(1.,0.)),fraction.x),
             mix(pigmentHash(cell+vec2(0.,1.)),pigmentHash(cell+1.),fraction.x),fraction.y);
}
`;
