// Pure JS shared verbatim by the CLI and the offline preview. Coordinates use metres.
export const defaults = {height:1.8, radius:0.32, step:0.35}
const fail = (ok, why) => { if (!ok) throw Error(why) }
const num = Number.isFinite
const label = s => typeof s === 'string' && s.trim().length > 0
const list = (x, path) => {fail(Array.isArray(x), path+' must be an array'); return x}
const rect = (f,key) => {
  fail(f && [f.x,f.z,f.X,f.Z].every(num) && f.x<f.X && f.z<f.Z,key+' needs x < X, z < Z')
  fail(num(f.y),key+'.y must be a height')
}
// An outline is an extruded, closed, simple ring in metres on the X/Z plane.
// Derive its bounding box once, then run an exact edge-inclusive test only on near points.
export const cross2=([a,b],[c,d],[e,f])=>(c-a)*(f-b)-(d-b)*(e-a)
const onEdge=(a,b,p)=>Math.abs(cross2(a,b,p))<1e-7 && [0,1].every(k=>
  p[k]>=Math.min(a[k],b[k])-1e-7 && p[k]<=Math.max(a[k],b[k])+1e-7)
function outlineBox(b,key){
  const p=list(b.outline,key+'.outline')
  const n=p.length
  fail(n>=3&&n<=512&&p.every(pt=>Array.isArray(pt)&&pt.length===2&&pt.every(num)),
    key+'.outline expects 3–512 [x,z] vertices, no repeated closing point')
  const xs=p.map(t=>t[0]),zs=p.map(t=>t[1])
  const bounds={x:Math.min(...xs),X:Math.max(...xs),z:Math.min(...zs),Z:Math.max(...zs)}
  for(const k of Object.keys(bounds))fail(!(k in b)||b[k]===bounds[k],key+'.'+k+' conflicts with outline; omit bounding coordinates')
  for(let i=0;i<n;i++){
    const a=p[i],c=p[(i+1)%n]
    fail(Math.abs(cross2(p[(i+n-1)%n],a,c))>1e-7,key+' remove repeated or collinear vertex '+i)
    for(let j=i+2;j<n;j++){
      if(!i&&j===n-1)continue
      const d=p[j],e=p[(j+1)%n]
      const crossing=cross2(a,c,d)*cross2(a,c,e)<0 && cross2(d,e,a)*cross2(d,e,c)<0
      fail(!crossing&&![d,e].some(t=>onEdge(a,c,t))&&![a,c].some(t=>onEdge(d,e,t)),
        key+' outline self-intersects at edges '+i+' and '+j)
    }
  }
  return {...b,...bounds}
}
export function inOutline(p,x,z){
  let odd=false
  for(let i=0,j=p.length-1;i<p.length;j=i++){
    const a=p[i],b=p[j]
    if(onEdge(a,b,[x,z]))return true
    if((a[1]>z)!==(b[1]>z) && x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0])odd=!odd
  }
  return odd
}

const viewFields=['pitch','distance','fov','lift','ahead','farFocus']
function lens(input,player,spots){
  const base={pitch:29,distance:26.5*player.height/1.8,fov:24.5,lift:player.height*.77,ahead:0,farFocus:0}
  const exists=s=>label(s)&&spots.filter(t=>t[0]===s).length===1
  function settings(row,key,defaults){
    fail(row&&typeof row==='object'&&!Array.isArray(row),key+' must be an object')
    const out={...defaults}
    for(const field of viewFields)if(field in row)out[field]=row[field]
    fail(Object.values(out).every(num)&&out.pitch>=5&&out.pitch<=85&&out.fov>=8&&out.fov<=100&&out.distance>.1&&out.farFocus>=0,
      key+' expects pitch 5–85°, vertical fov 8–100°, distance > 0.1 m and finite offsets (farFocus ≥ 0)')
    return out
  }
  const fallback=settings(input,'camera',base)
  const cues=list(input.cues===undefined?[]:input.cues,'camera.cues').map((c,i)=>{
    const key='camera.cues['+i+']'
    fail(c&&exists(c.spot)&&num(c.radius)&&c.radius>0,key+' needs a unique existing spot and radius > 0')
    const [,x,z,y]=spots.find(t=>t[0]===c.spot)
    return {x,z,y,radius:c.radius,settings:settings(c,key,fallback)}
  })
  const targets=list(input.targets===undefined?[]:input.targets,'camera.targets')
  for(const [i,t] of targets.entries())fail(t&&exists(t.spot)&&label(t.label)&&Array.isArray(t.at)&&t.at.length===3&&
    t.at.every(num)&&(t.margin===undefined||num(t.margin)&&t.margin>=0&&t.margin<.5),
    'camera.targets['+i+'] needs unique spot, label, at [x,z,y] and optional margin 0..0.49')
  return {...fallback,cues,targets}
}
// Same spatial easing as the Godot template. Include Y so bridges and passages can differ.
export function viewAt(w,p){
  const c=w.camera||lens({},w.player,w.spots), out={}
  const weights=c.cues.map(t=>{
    const a=Math.max(0,1-Math.hypot(t.x-p.x,t.y-p.y,t.z-p.z)/t.radius)
    return a*a*(3-2*a)
  })
  const sum=weights.reduce((a,b)=>a+b,0)
  for(const k of viewFields){
    out[k]=c[k]*Math.max(0,1-sum)
    for(const [i,v] of weights.entries())out[k]+=c.cues[i].settings[k]*v/Math.max(1,sum)
  }
  return out
}

export function prepare(raw) {
  fail(raw && typeof raw==='object' && !Array.isArray(raw),'Expected world.json object')
  const legacy=raw.version===undefined
  fail(legacy || raw.version===1,'Expected version 1')
  fail(raw.player===undefined || raw.player&&typeof raw.player==='object'&&!Array.isArray(raw.player),'Invalid player')
  const player={...defaults,...raw.player}
  fail([player.height,player.radius,player.step].every(n=>num(n)&&n>0)
    && player.step<player.height, 'Expected positive player dimensions and step < height')
  const floors=list(raw.floors,'floors').map((value,i)=>{
    const key='floors['+i+']'
    rect(value,key)
    fail(!('outline' in value),key+' use outlines on water and box solids only')
    const f={type:'land',axis:'',end:value.y,thickness:0.22,...value}
    fail(label(f.name),key+' needs a name')
    fail(['','x','z'].includes(f.axis)&&num(f.end)&& (f.axis || f.end===f.y),key+' invalid axis/end')
    fail(!f.axis || num(value.end),key+' slope needs an end height')
    fail(num(f.thickness) && f.thickness>0,key+' invalid thickness')
    fail(['land','stairs','ramp','deck','bridge'].includes(f.type),key+' unknown type')
    if('tint' in f)fail(typeof f.tint==='string'&&/^[a-f0-9]{6}$/i.test(f.tint),key+' expects six hex digits for tint')
    return f
  })
  fail(floors.length,'Empty floors')
  // Give freestanding terrain a base. Never fill a passage under an overlapping surface.
  const bottom=Math.min(...floors.flatMap(f=>[f.y,f.end]))-.65
  for(const [i,f] of floors.entries()) {
    if(f.type!=='land'||f.axis||raw.floors[i].thickness!==undefined) continue
    const below=floors.some(b=>b!==f&&b.x<f.X&&f.x<b.X&&b.z<f.Z&&f.z<b.Z&&Math.min(b.y,b.end)<f.y)
    if(!below) f.thickness=f.y-bottom
  }
  const solids=list(raw.solids===undefined?[]:raw.solids,'solids').map((b,i)=>{
    const key='solids['+i+']'
    fail(b&&typeof b==='object',key+' must be an object')
    if('outline' in b){
      fail(['box','water'].includes(b.kind||'box')&&!b.slope,key+' outline is for box or water only')
      b=outlineBox(b,key)
    }
    rect(b,key)
    fail(num(b.top)&&b.top>b.y,key+' expects top > y')
    if(b.slope) {
      fail(legacy,key+' slope is a legacy field, use a ramp floor')
      rect(b.slope,key+'.slope')
      fail(['x','z'].includes(b.slope.axis)&&num(b.slope.end),key+'.slope invalid')
    }
    if(b.kind!==undefined) fail(['box','water','house','tower','tree'].includes(b.kind),key+' unknown kind')
    if('tint' in b)fail(typeof b.tint==='string'&&/^[a-f0-9]{6}$/i.test(b.tint),key+' expects six hex digits for tint')
    const building=['house','tower'].includes(b.kind)
    if('roof' in b)fail(building&&['gable','flat','dome','pyramid'].includes(b.roof),key+' invalid roof or kind')
    if('facing' in b)fail(building&&['N','E','S','W'].includes(b.facing),key+' invalid facing or kind')
    if('crown' in b)fail(b.kind==='tree'&&['fan','round','conifer'].includes(b.crown),key+' invalid crown or kind')
    if('spread' in b)fail(b.kind==='tree'&&num(b.spread)&&b.spread>0,key+' invalid tree spread')
    if(b.spread>Math.min(b.X-b.x,b.Z-b.z))fail(b.top-b.y>player.height+.1,key+' wide crown needs clearance above the player')
    return b
  })
  const lights=list(raw.lights===undefined?[]:raw.lights,'lights')
  for(const l of lights){
    fail(l && [l.x,l.z,l.y].every(num),'lights need x, z, y')
    const {x,z,y}=l
    const heights=floors.filter(f=>inside(f,x,z)).map(f=>heightAt(f,x,z)).filter(v=>v<y-.2)
    fail(heights.length,'Place lamp over a floor at least 0.2 m below it')
    solids.push({kind:'lamp',x:x-.16,z:z-.16,X:x+.16,Z:z+.16,y:Math.max(...heights),top:y+.22})
  }
  const spots=list(raw.spots,'spots')
  fail(spots.length,'spots[0] must be the spawn')
  for(const [i,s] of spots.entries()) fail(Array.isArray(s)&&s.length===4&&label(s[0])&&s.slice(1).every(num),'spots['+i+'] expects [name,x,z,y]')
  fail(legacy || label(raw.name),'Map name required')
  const result={name:raw.name||'Blockout',player,floors,solids,spots,lights}
  if(raw.camera!==undefined)result.camera=lens(raw.camera,player,spots)
  return result
}
export function heightAt(f,x,z) {
  const t=f.axis==='x'?(x-f.x)/(f.X-f.x):f.axis==='z'?(z-f.z)/(f.Z-f.z):0
  return f.y+t*(f.end-f.y)
}
const inside=(b,x,z)=>x>=b.x-1e-6&&x<=b.X+1e-6&&z>=b.z-1e-6&&z<=b.Z+1e-6&&(!b.outline||inOutline(b.outline,x,z))
const rim=Array.from({length:8},(_,i)=>[Math.cos(i*Math.PI/4),Math.sin(i*Math.PI/4)])
export function ground(w,x,z,prev) {
  let floor=null, y=prev, best=w.player.step+1e-6
  for(const f of w.floors) if(inside(f,x,z)){
    const h=heightAt(f,x,z), change=Math.abs(h-prev)
    if(change<best || (f.axis && change<=w.player.step)){
      best=change; y=h; floor=f
    }
  }
  if(!floor) return null
  for(const b of w.solids) if(inside(b,x,z)){
    const top=b.slope?heightAt(b.slope,x,z)-.29:b.top
    if(y<top-1e-5 && y+w.player.height>b.y+1e-5) return null
  }
  for(const other of w.floors) if(other!==floor && inside(other,x,z)){
    const cap=heightAt(other,x,z)
    if(cap>y+w.player.step && cap-other.thickness<y+w.player.height-1e-5) return null
  }
  return {x,z,y,floor}
}
export function stand(w,x,z,prev) {
  const g=ground(w,x,z,prev),r=w.player.radius
  if(!g || !rim.every(([a,b])=>ground(w,x+a*r,z+b*r,g.y)))return null
  return g
}
export function move(w,p,dx,dz) {
  const n=Math.max(1,Math.ceil(Math.hypot(dx,dz)/Math.min(.055,w.player.radius/2)))
  for(let i=0;i<n;i++){
    if(dx) p=stand(w,p.x+dx/n,p.z,p.y)||p
    if(dz) p=stand(w,p.x,p.z+dz/n,p.y)||p
  }
  return p
}
export function check(w,paths) {
  let samples=0,blocked=0,passed=0
  function start(point,id){
    const [x,z,y]=point, g=stand(w,x,z,y)
    fail(g&&Math.abs(g.y-y)<.02,id+' cannot stand at '+JSON.stringify(point))
    return g
  }
  w.spots.forEach(([name,...pt],i)=>start(pt,'spot '+i+' '+name))
  for(const [index,path] of list(paths,'routes').entries()){
    const id='route '+(index+1)
    fail(list(path,id).length>=2,id+' needs two or more points')
    path.forEach((point,i)=>fail(Array.isArray(point)&&point.slice(0,3).every(num)&&
       (point.length===3||(i===path.length-1&&point.length===4&&point[3]===false)),id+' invalid point '+(i+1)))
    let p=start(path[0],id)
    for(let k=1;k<path.length;k++){
      const [x,z,y,allowed]=path[k], origin=p
      const len=Math.hypot(x-p.x,z-p.z)
      fail(len>1e-6,id+' point '+(k+1)+' has no horizontal movement')
      const n=Math.ceil(len/Math.min(.05,w.player.radius/2))
      let stopped=false
      for(let j=1;j<=n;j++){
        const t=j/n,X=origin.x+(x-origin.x)*t,Z=origin.z+(z-origin.z)*t
        const next=stand(w,X,Z,p.y)
        samples++
        if(!next){stopped=true;break}
        p=next
      }
      const msg=id+' point '+(k+1)+' near ['+[p.x,p.z,p.y].map(a=>a.toFixed(2)).join(', ')+']'
      if(allowed===false){fail(stopped,msg+' expected a block, path was open');blocked++}
      else {
        fail(!stopped,msg+' blocked before destination')
        fail(Math.abs(p.y-y)<.02,msg+' expected height '+y)
        passed++
      }
    }
  }
  return {spots:w.spots.length,routes:paths.length,passedSegments:passed,blockedAsExpected:blocked,samples}
}
