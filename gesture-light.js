// The four components retain a hold, the age of a tap, the age of a release,
// and the direction set by a second tap. Ages reach one when a response ends.
export const gestureUniforms = `
uniform mediump vec4 act;
uniform mediump vec4 origin;
uniform mediump vec4 kinetic;
`;
export const impulseGLSL = `
vec4 materialImpulse(vec2 screen,vec2 dimensions) {
  vec2 metric=vec2(dimensions.x/max(dimensions.y,1.),1.);
  vec2 start=(screen-origin.xy)*metric;
  vec2 finish=(screen-origin.zw)*metric;
  float r=length(finish), p=act.y, age=act.z;
  float press=act.x*exp(-dot(start,start)*7.7);
  float front=(r-.026-.67*p);
  float tap=exp(-front*front*185.)*(1.-p)*(1.-p);
  float after=(r-.57*age);
  float release=sin(after*48.-.4)*exp(-after*after*90.)*kinetic.w*(1.-age);
  vec2 direction=normalize(kinetic.xy*metric+vec2(.0001,0.));
  vec2 side=vec2(-direction.y,direction.x);
  float lane=dot(finish,direction),width=dot(finish,side);
  float wipe=exp(-width*width*77.)*exp(-pow((lane-.34*age)*4.8,2.))*(1.-age)*kinetic.w;
  return vec4(press,tap,release,wipe);
}
`;
