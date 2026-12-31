// Relight the projected walls and lock in linear light, then draw the
// restricted area in floor coordinates so it follows the same perspective.
uniform sampler2D photo;
uniform float opacity;
uniform vec3 perimeter;
varying vec2 atlas;
varying vec3 viewPosition;
varying vec3 surfaceNormal;
float grain(vec2 p){
  vec3 q=fract(vec3(p.xyx)*.1031);
  q+=dot(q,q.yzx+33.33);
  return fract((q.x+q.y)*q.z);
}
float segment(vec2 p,vec2 a,vec2 b){
  vec2 v=b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.,1.));
}
void main(){
  vec2 p=atlas*vec2(1672.,941.);
  vec3 albedo=texture2D(photo,vec2(atlas.x,1.-atlas.y)).rgb;
  float value=dot(albedo,vec3(.26,.65,.09));
  float floorMask=smoothstep(719.,760.,p.y);
  float door=smoothstep(0.,14.,min(min(p.x-942.,1454.-p.x), min(p.y-153.,736.-p.y)));
  float lockRadius=length(p-vec2(1203.,455.));
  float mechanism=1.-smoothstep(90.,108.,lockRadius);
  vec3 V=normalize(viewPosition);
  vec3 N=normalize(surfaceNormal);
  vec3 key=normalize(vec3(-.32,.78,.66));
  float diffuse=max(dot(N,key),0.);
  float brushed=grain(floor(p*vec2(.10,1.3)));
  float microOcclusion=clamp((value-.045)*8.,0.,1.);
  float metal=max(door,mechanism);
  vec3 base=mix(vec3(1.09,1.035,.95),vec3(1.025,1.015,.98),metal);
  vec3 color=base*value*(.78+diffuse*.57);
  // A satin highlight over the locking ring and grazing light along the steel.
  vec2 radial=(p-vec2(1203.,455.))/max(lockRadius,1.);
  float ring=1.-smoothstep(3.,9.,abs(lockRadius-88.));
  vec3 ringNormal=normalize(vec3(radial*.58,.84));
  float spec=pow(max(dot(ringNormal,normalize(key+V)),0.),32.);
  color+=vec3(1.,.93,.84)*spec*ring*microOcclusion*(.48+.3*brushed);
  color+=metal*microOcclusion*(brushed-.5)*.022;
  float rim=exp(-abs(p.x-1433.)*.055)+exp(-abs(p.x-965.)*.065);
  color+=perimeter*rim*sqrt(value)*.37;
  // Overhead strip, soft shaft through the air, and warm bounce on the left wall.
  float depth=max(.0,atlas.y-.085);
  float beam=1.-smoothstep(.07,.15+depth*.17,abs(atlas.x-.699+depth*.02));
  float strip=exp(-abs(p.y-89.+(p.x-1174.)*.071)*.029)*beam;
  float haze=beam*exp(-depth*5.)*smoothstep(.06,.13,atlas.y);
  color+=vec3(1.,.6,.30)*(strip*.26+haze*.054);
  color+=vec3(1.,.32,.085)*exp(-abs(atlas.x-.48)*16.)*(value*.59+.007);
  if(p.y>705.){
    float d=min(segment(p,vec2(437.,778.),vec2(787.,724.)),
                min(segment(p,vec2(437.,778.),vec2(1633.,802.)),segment(p,vec2(1633.,802.),vec2(1481.,733.))));
    float wet=clamp(.12+sqrt(value)*2.,0.,1.);
    float reflection=exp(-d*.035)*wet*floorMask;
    // Isolate the inlaid tracer from the source and add a new emissive core.
    float trace=smoothstep(.11,.32,albedo.b-albedo.r)*exp(-d*.066);
    color=mix(color,perimeter*(value*2.+.21),trace);
    color+=perimeter*(.6*reflection+exp(-d*.25)*.69);
    color+=vec3(1.,.32,.047)*(1.-smoothstep(.55,2.,d))*1.7;
    color+=vec3(.72,.28,.06)*floorMask*value*.49;
  }
  color+=(grain(gl_FragCoord.xy)-.5)*(.001+.032*sqrt(value));
  gl_FragColor=vec4(max(color,vec3(.0)),opacity);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
