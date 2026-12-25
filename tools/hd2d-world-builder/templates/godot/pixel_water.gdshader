shader_type spatial;
render_mode cull_disabled, specular_disabled, diffuse_lambert;
// Map UV.x to shallow water (1) / deep water (0). Opaque, no screen/depth read needed.
uniform vec4 deep : source_color = vec4(.025,.32,.44,1.);
uniform vec4 mid : source_color = vec4(.046,.65,.69,1.);
uniform vec4 shallows : source_color = vec4(.46,.84,.73,1.);
uniform vec4 sunlit : source_color = vec4(.94,1.,.93,1.);
uniform float pixels_m : hint_range(2.,120.) = 28.;
uniform float ripple_speed : hint_range(0.,4.) = 1.;
uniform float edge_foam : hint_range(0.,1.) = .46;
uniform float reflect_strength : hint_range(0.,1.) = 0.;
uniform sampler2D mirror : source_color, filter_linear,repeat_disable;
varying vec2 xz;
float hash(vec2 p){
    vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));
    q+=dot(q,q.yzx+33.33);
    return fract((q.x+q.y)*q.z);
}
float n2(vec2 p){
    vec2 i=floor(p),f=fract(p);
    f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);
}
void vertex(){xz=(MODEL_MATRIX*vec4(VERTEX,1.)).xz;}
void fragment(){
    vec2 p=floor(xz*pixels_m+.5)/pixels_m;
    float t=TIME*ripple_speed;
    float drift=n2(p*vec2(.65,2.7)+vec2(-t*.24,.2*t));
    float glint=n2(p*vec2(1.85,13.7)+vec2(.31*t,drift*1.2-t*.68));
    float fine=n2(p*vec2(1.32,5.11)+vec2(-.34*t,.17*t));
    float depth=UV.x+.14*(drift-.52)+.11*(n2(p*.8)-.5)+.045*(fine-.5);
    vec3 col=mix(deep.rgb,mid.rgb,smoothstep(.03,.86,depth));
    col=mix(col,shallows.rgb,smoothstep(.7,1.015,depth));
    col*=.91+.16*drift+.11*fine+.08*glint;
    if(reflect_strength>.001){
        vec2 uv=vec2(SCREEN_UV.x,1.-SCREEN_UV.y)+vec2((glint-.5)*.019,(fine+glint-1.)*.027);
        vec3 refl=texture(mirror,uv).rgb;
        float w=reflect_strength*clamp(.7+fine*.49-.45*smoothstep(.86,1.,depth),0.,1.);
        col=mix(col,refl*vec3(.68,.87,.95),w);
    }
    float crest=smoothstep(.72,.94,glint)*smoothstep(.32,.73,fine+drift*.31);
    float beach=1.-smoothstep(.007,.018,abs(UV.x+.01*drift+.019*sin(t*1.31+p.x*.62)-.978));
    float lines=smoothstep(.82,.89,glint)*smoothstep(.52,.75,fine);
    float spark=step(.91,glint)*smoothstep(.4,.85,sin(t*1.5+p.y));
    float caustic=1.-smoothstep(.0,.065,abs(drift*.66+fine*.34-.52));
    col*=1.+.23*caustic*smoothstep(.62,.88,UV.x);
    col=mix(col,sunlit.rgb,min(.87,crest*.25+beach*edge_foam*(.35+fine)+lines*.34));
    ALBEDO=col;
    EMISSION=col*.19+sunlit.rgb*(spark*.86+lines*.28+beach*edge_foam*.13);
    ROUGHNESS=.72;
}
