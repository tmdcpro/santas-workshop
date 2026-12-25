shader_type spatial;
render_mode diffuse_lambert, specular_disabled, cull_disabled;
// Continuous ground beds only. One texture, two scales, world-locked sampling.
// trail entries store the ends of an XZ segment in metres. Leave trail_count at zero for wild ground.
uniform sampler2D base_map : source_color, filter_nearest_mipmap, repeat_enable;
uniform vec4 tint : source_color = vec4(1.0);
uniform vec4 worn : source_color = vec4(0.76,0.63,0.52,1.0);
uniform float tile_m : hint_range(0.05,80.0) = 5.0;
uniform float pixels_m : hint_range(2.0,180.0) = 28.0;
uniform float path_width : hint_range(0.05,12.0) = 1.45;
uniform float wear : hint_range(0.0,1.0) = 0.5;
uniform float wheel_marks : hint_range(0.0,1.0) = 0.0;
uniform int trail_count = 0;
uniform vec4 trails[32];
varying vec2 xz;
float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float n2(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.0-2.0*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.0),f.x),f.y);
}
void vertex(){
    xz=(MODEL_MATRIX*vec4(VERTEX,1.0)).xz;
}
void fragment(){
    vec2 p=floor(xz*pixels_m+.5)/pixels_m;
    float a=n2(p*.35), b=n2(p*1.57), c=n2(p*5.2);
    vec2 uv=(p+.34*vec2(a,b*.24+a))/tile_m;
    vec2 v=mat2(vec2(.79,.61),vec2(-.61,.79))*uv*.66;
    vec3 broad=texture(base_map,uv).rgb;
    vec3 close=texture(base_map,v+vec2(.34,.73)).rgb;
    vec3 col=mix(broad,close,smoothstep(.22,.78,n2(p*.62)));
    col*=tint.rgb*(.88+.18*a+.074*c);
    float d=1.e6;
    for(int i=0;i<min(trail_count,32);i++){
        vec2 from=trails[i].xy;
        vec2 dv=trails[i].zw-from;
        float t=clamp(dot(p-from,dv)/max(.0001,dot(dv,dv)),0.0,1.0);
        vec2 gap=p-from-dv*t;
        d=min(d,dot(gap,gap));
    }
    if(trail_count>0){
        d=sqrt(d)/max(path_width,.01);
        float edge=d+(b-.5)*.31+(a-.5)*.56+(c-.5)*.19;
        float w=1.-smoothstep(.49,1.17,edge);
        vec3 compact=mix(col,worn.rgb,.72)*(.92+.08*a+.13*b+.05*c);
        col=mix(col,compact,w*wear);
        float line=abs(d+(b-.5)*.06+(a-.5)*.18-.42);
        col*=1.-wheel_marks*(1.-smoothstep(.017,.077,line))*smoothstep(.25,.68,b);
    }
    float grain=hash(floor(p*pixels_m*.57));
    col*=1.+step(.982,grain)*.081-step(grain,.017)*.10;
    ALBEDO=col;
    ROUGHNESS=1.;
}
