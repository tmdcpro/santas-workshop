import {heightAt,cross2} from './world.mjs'

// Shared, flat-shaded triangles. Floor tops use exactly the walker's height function.
export function geometry(w) {
  const meshes=[]
  let part
  function begin(name,color,glow=false){
    part={name,color,glow,positions:[],normals:[]}
    meshes.push(part)
  }
  function tri(a,b,c){
    const [x,y,z]=b.map((n,i)=>n-a[i]),[u,v,t]=c.map((n,i)=>n-a[i])
    const normal=[y*t-z*v,z*u-x*t,x*v-y*u], d=Math.hypot(...normal)
    if(d<1e-10)return
    const unit=normal.map(n=>n/d)
    part.positions.push(...a,...b,...c)
    part.normals.push(...unit,...unit,...unit)
  }
  function prism(top,bottom){
    for(let i=1;i<top.length-1;i++){
      tri(top[0],top[i+1],top[i])
      tri(bottom[0],bottom[i],bottom[i+1])
    }
    for(let i=0;i<top.length;i++){
      const j=(i+1)%top.length
      tri(top[i],top[j],bottom[j]);tri(top[i],bottom[j],bottom[i])
    }
  }
  function rect(x,z,X,Z,at){
    return [[x,z],[X,z],[X,Z],[x,Z]].map(([a,b])=>[a,at(a,b),b])
  }
  function box(x,z,X,Z,y,top){
    prism(rect(x,z,X,Z,()=>top),rect(x,z,X,Z,()=>y))
  }
  function cone(x,z,r,y,h){
    const base=Array.from({length:8},(_,i)=>[x+r*Math.cos(i*Math.PI/4),y,z+r*Math.sin(i*Math.PI/4)])
    prism(base.map(()=>[x,y+h,z]),base)
  }
  // Ear clipping preserves concave banks. The walker uses the same vertices.
  function extrusion(source,y,top){
    const p=source.slice()
    if(p.reduce((s,v,i)=>s+cross2([0,0],v,p[(i+1)%p.length]),0)<0)p.reverse()
    const up=([x,z])=>[x,top,z],low=([x,z])=>[x,y,z]
    p.forEach((v,i)=>{
      const b=p[(i+1)%p.length]
      tri(up(v),up(b),low(b));tri(up(v),low(b),low(v))
    })
    while(p.length>2){
      let found=false
      for(let i=0;i<p.length;i++){
        const a=p[(i+p.length-1)%p.length],b=p[i],c=p[(i+1)%p.length]
        if(cross2(a,b,c)<=1e-9)continue
        if(p.some(q=>a!==q&&b!==q&&c!==q&&cross2(a,b,q)>=-1e-9&&
          cross2(b,c,q)>=-1e-9&&cross2(c,a,q)>=-1e-9))continue
        tri(up(a),up(c),up(b));tri(low(a),low(b),low(c))
        p.splice(i,1);found=true;break
      }
      if(!found)throw Error('Cannot triangulate '+part.name+'; simplify the outline')
    }
  }
  function band(x,z,r,y,n=12){
    return Array.from({length:n},(_,i)=>[x+r*Math.cos(i*2*Math.PI/n),y,z+r*Math.sin(i*2*Math.PI/n)])
  }
  function round(x,z,r,y,h,rows){
    let base=band(x,z,r*rows[0][0],y+h*rows[0][1])
    for(const [scale,level] of rows.slice(1)){
      const next=band(x,z,r*scale,y+level*h)
      prism(next,base);base=next
    }
  }
  function palm(x,z,r,y,h){
    for(let i=0;i<9;i++){
      const a=i*2*Math.PI/9,d=i%2?.72:1
      const at=(s,w,v)=>[x+r*(s*d*Math.cos(a)-w*Math.sin(a)),y+h*v,z+r*(s*d*Math.sin(a)+w*Math.cos(a))]
      const b=at(0,0,.36),m=at(.50,0,i%2?1:.79),t=at(1,0,i%2?.55:0.)
      for(const side of [-1,1]){
        const edge=at(.54,side*.17,i%2?.84:.62)
        if(side<0){tri(b,m,edge);tri(m,t,edge)}else{tri(b,edge,m);tri(m,edge,t)}
      }
    }
  }
  for(const [i,f] of w.floors.entries()){
    const {x,z,X,Z,thickness:d}=f
    const h=(a,b)=>heightAt(f,a,b)
    begin('Floor_'+i+'_'+f.name,f.tint||(f.type==='bridge'?'cfbda4':f.axis?'d6bd97':'dee4e6'))
    prism(rect(x,z,X,Z,h),rect(x,z,X,Z,(a,b)=>h(a,b)-d))
    if(f.axis){
      // Slope markers are flush visual cues, never extra collision steps.
      begin('Treads_'+i,'eddfc6')
      const horizontal=f.axis==='x'
      const span=horizontal?X-x:Z-z
      const count=Math.min(160,Math.max(2,Math.round(span/.5)))
      for(let k=0;k<count;k++){
        const u=span*(k+.42)/count,v=span*(k+.52)/count
        const vs=rect(horizontal?x+u:x,horizontal?z:z+u,horizontal?x+v:X,horizontal?Z:z+v,(a,b)=>h(a,b)+.008)
        tri(vs[0],vs[2],vs[1]);tri(vs[0],vs[3],vs[2])
      }
    }
  }
  for(const [i,b] of w.solids.entries()){
    const {x,z,X,Z,y,top,kind}=b,cx=(x+X)/2,cz=(z+Z)/2
    if(kind==='lamp')continue
    const name=(kind==='water'?'Water_':'Solid_')+i+'_'+(b.name||kind||'Wall')
    const h=top-y,depth=Z-z,width=X-x
    if(kind==='water'){
      begin(name,b.tint||'68b9c1')
      part.bank=b.outline||[[x,z],[X,z],[X,Z],[x,Z]]
      extrusion(part.bank,y,top)
      continue
    }
    if(b.outline){
      begin(name,b.tint||'f5f2ea')
      extrusion(b.outline,y,top)
      continue
    }
    if(kind==='tree'&&(b.crown||b.spread)){
      const r=(b.spread||Math.min(depth,width))/2
      const trunk=Math.min(width,depth)*.36
      const wide=2*r>Math.min(depth,width)
      const base=y+Math.max(h*(b.crown==='fan'?.55:.29),wide?w.player.height+.07:0)
      const span=top-base
      begin(name,'967966');box(cx-trunk,cz-trunk,cx+trunk,cz+trunk,y,base+span*.42)
      begin('Crown_'+i,b.tint||'80ab93')
      if(b.crown==='fan')palm(cx,cz,r,base,span)
      else if(b.crown==='round')round(cx,cz,r,base,span,[[.35,0],[.91,.19],[1,.53],[.72,.85],[.12,1]])
      else{cone(cx,cz,r,base,span*.74);cone(cx,cz,.74*r,base+span*.33,span*.67)}
      continue
    }
    if(kind==='tree'){
      const r=Math.min(depth,width)*.5
      begin(name,'9cafa9');box(cx-r*.2,cz-r*.2,cx+r*.2,cz+r*.2,y,y+h*.5)
      begin('Crown_'+i,b.tint||'a1bdb3')
      const crown=Math.min(h*.26,r)
      cone(cx,cz,crown,y+h*.18,h*.56);cone(cx,cz,crown*.73,y+h*.4,h*.60)
      continue
    }
    begin(name,b.tint||'f5f2ea')
    if(b.slope){
      prism(rect(x,z,X,Z,(a,c)=>heightAt(b.slope,a,c)-.29),rect(x,z,X,Z,()=>y))
      continue
    }
    if(kind!=='house'&&kind!=='tower'){box(x,z,X,Z,y,top); continue}
    const tower=kind==='tower'
    const roof=b.roof||(tower?'pyramid':'gable')
    const eave=top-Math.min(h*.31,(roof==='flat'?.065:roof==='pyramid'?.72:.42)*Math.min(width,depth))
    box(x,z,X,Z,y,eave)
    begin('Roof_'+i,tower?'829eae':'afc5d2')
    if(roof==='flat'){
      const d=Math.min(.15,.09*width,.09*depth)
      box(x,z,X,z+d,eave,top);box(x,Z-d,X,Z,eave,top)
      box(x,z+d,x+d,Z-d,eave,top);box(X-d,z+d,X,Z-d,eave,top)
    }else if(roof==='dome'){
      round(cx,cz,Math.min(width,depth)*.5,eave,top-eave,[[1,0],[.95,.37],[.72,.72],[.4,.93],[.05,1]])
    }else{
      const r=rect(x,z,X,Z,()=>eave),peak=roof==='pyramid',across=width>=depth
      prism(r.map(([a,_,b])=>[peak||!across?cx:a,top,peak||across?cz:b]),r)
    }
    begin('Trim_'+i,'8294a2')
    box(x-.015,z-.015,X+.015,Z+.015,Math.max(y,eave-.115),eave)
    const face=b.facing||'S',sideFace=['W','E'].includes(face)
    const span=sideFace?depth:width
    function mark(offset,half,lo,hi){
      const u=(sideFace?cz:cx)+offset, v=({S:Z,N:z,W:x,E:X})[face]
      if(sideFace)box(v-.015,u-half,v+.015,u+half,lo,hi)
      else box(u-half,v-.015,u+half,v+.015,lo,hi)
    }
    const door=Math.min(.58,span*.15),doorTop=y+Math.min(2.05,(eave-y)*.73)
    mark(0,door,y,doorTop)
    for(const side of [-1,1])mark(span*.32*side,span*.071,y+(doorTop-y)*.42,doorTop)
    if(tower){
      box(x-.01,z-.01,X+.01,Z+.01,eave-h*.14,eave-h*.10)
      for(const k of [-1,0,1]){
        mark(k*span*.24,span*.065,eave-h*.29,eave-h*.17)
      }
    }
  }
  for(const [i,l] of w.lights.entries()){
    const surfaces=w.floors.filter(f=>f.x<=l.x&&f.X>=l.x&&f.z<=l.z&&f.Z>=l.z)
    const base=Math.max(...surfaces.map(f=>heightAt(f,l.x,l.z)).filter(y=>y<l.y-.2))
    if(Number.isFinite(base)){
      begin('Post_'+i,'768e99')
      box(l.x-.055,l.z-.055,l.x+.055,l.z+.055,base,l.y)
      box(l.x-.16,l.z-.16,l.x+.16,l.z+.16,l.y+.17,l.y+.22)
    }
    begin('Light_'+i,'ffcc7d',true)
    box(l.x-.11,l.z-.11,l.x+.11,l.z+.11,l.y-.17,l.y+.17)
  }
  return meshes
}

// Subdivide only the rendered top, preserving the original perimeter and collision.
// U approximates bank proximity, with one common subdivision count along shared edges.
function waterProfile({positions:src,normals:ns,bank}){
  const positions=[],normals=[],uv=[],cache=new Map()
  const n=Math.max(4,Math.min(16,Math.floor(Math.sqrt(4000/bank.length))))
  const minZ=Math.min(...bank.map(p=>p[1])),depth=Math.max(...bank.map(p=>p[1]))-minZ
  const edges=bank.map(([x,z],i)=>{
    const [X,Z]=bank[(i+1)%bank.length],a=X-x,b=Z-z
    return [x,z,a,b,a*a+b*b]
  })
  let widest=1e-9
  function sample(x,z){
    const key=x.toFixed(6)+'/'+z.toFixed(6)
    if(cache.has(key))return cache.get(key)
    let d=Infinity
    for(const [u,v,a,b,l] of edges){
      const dx=x-u,dz=z-v,t=Math.max(0,Math.min(1,(a*dx+b*dz)/l))
      d=Math.min(d,(dx-a*t)**2+(dz-b*t)**2)
    }
    d=Math.sqrt(d)
    widest=Math.max(widest,d)
    cache.set(key,d)
    return d
  }
  for(let k=0;k<src.length;k+=9){
    if(ns[k+1]<.99999){
      positions.push(...src.slice(k,k+9));normals.push(...ns.slice(k,k+9))
      uv.push(0,0,0,0,0,0)
      continue
    }
    const [x,y,z,X,,Z,u,,v]=src.slice(k,k+9)
    function emit(i,j){
      const a=x+((X-x)*i+(u-x)*j)/n,b=z+((Z-z)*i+(v-z)*j)/n
      positions.push(a,y,b);normals.push(0,1,0)
      uv.push(sample(a,b),(b-minZ)/depth)
    }
    for(let i=0;i<n;i++)for(let j=0;j<n-i;j++){
      emit(i,j);emit(i+1,j);emit(i,j+1)
      if(i+j+1<n){emit(i+1,j);emit(i+1,j+1);emit(i,j+1)}
    }
  }
  for(let i=0;i<uv.length;i+=2)uv[i]=1-uv[i]/widest
  return {positions,normals,uv}
}

// Self-contained glTF 2.0, metres, Y up. One named node per selectable part.
export function glb(parts){
  const data={asset:{version:'2.0',generator:'hd2d-world-builder'},scene:0,scenes:[{nodes:[]}],
    nodes:[],meshes:[],materials:[],accessors:[],bufferViews:[],buffers:[]}
  const bytes=[],matIndex=new Map()
  let offset=0
  function attribute(values,position=false,components=3){
    const vec=Float32Array.from(values)
    const view=data.bufferViews.push({buffer:0,byteOffset:offset,byteLength:vec.byteLength,target:34962})-1
    bytes.push(Buffer.from(vec.buffer));offset+=vec.byteLength
    const a={bufferView:view,componentType:5126,count:vec.length/components,type:components===2?'VEC2':'VEC3'}
    if(position){
      a.min=[Infinity,Infinity,Infinity];a.max=[-Infinity,-Infinity,-Infinity]
      vec.forEach((v,k)=>{const j=k%3;a.min[j]=Math.min(a.min[j],v);a.max[j]=Math.max(a.max[j],v)})
    }
    return data.accessors.push(a)-1
  }
  for(const part of parts){
    const {name,color,glow}=part
    const {positions,normals,uv}=part.bank?waterProfile(part):part
    const key=color+glow
    if(!matIndex.has(key)){
      const rgb=color.match(/../g).map(s=>Math.pow(parseInt(s,16)/255,2.2))
      matIndex.set(key,data.materials.push({name:key,doubleSided:true,
        pbrMetallicRoughness:{baseColorFactor:[...rgb,1],metallicFactor:0,roughnessFactor:.93},
        emissiveFactor:glow?rgb:[0,0,0]})-1)
    }
    const attributes={POSITION:attribute(positions,true),NORMAL:attribute(normals)}
    if(uv)attributes.TEXCOORD_0=attribute(uv,false,2)
    const mesh=data.meshes.push({name,primitives:[{attributes,material:matIndex.get(key)}]})-1
    data.scenes[0].nodes.push(data.nodes.push({name,mesh})-1)
  }
  data.buffers.push({byteLength:offset})
  const json=Buffer.from(JSON.stringify(data))
  const padded=Buffer.concat([json,Buffer.alloc((4-json.length%4)%4,32)])
  const header=Buffer.alloc(20),bin=Buffer.alloc(8)
  header.write('glTF');header.writeUInt32LE(2,4);header.writeUInt32LE(28+padded.length+offset,8)
  header.writeUInt32LE(padded.length,12);header.write('JSON',16)
  bin.writeUInt32LE(offset,0);bin.write('BIN\0',4)
  return Buffer.concat([header,padded,bin,...bytes])
}
