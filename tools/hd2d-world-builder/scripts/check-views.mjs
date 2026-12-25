// Visibility before any automatic fading. Uses the actual blockout triangles.
import {pathToFileURL} from 'node:url'
import {load} from './check-world.mjs'
import {staticGeometry} from './static-geometry.mjs'
import {viewAt,stand} from './world.mjs'
import {geometry} from './geometry.mjs'
const dot=([a,b,c],[x,y,z])=>a*x+b*y+c*z
const sub=([a,b,c],[x,y,z])=>[a-x,b-y,c-z]
const cross=([a,b,c],[x,y,z])=>[b*z-c*y,c*x-a*z,a*y-b*x]
function visibility(parts){
  // Fast X pruning is exact for the default north-facing camera and most walk samples.
  const boxes=parts.map(({name,positions:v})=>{
    let lo=Infinity,hi=-Infinity,front=-Infinity,top=-Infinity
    const tris=[]
    for(let i=0;i<v.length;i+=9){
      const a=v.slice(i,i+3), b=v.slice(i+3,i+6), c=v.slice(i+6,i+9)
      tris.push([a,sub(b,a),sub(c,a),Math.min(a[0],b[0],c[0]),Math.max(a[0],b[0],c[0]),Math.max(a[2],b[2],c[2]),Math.max(a[1],b[1],c[1])])
      front=Math.max(front,a[2],b[2],c[2]);top=Math.max(top,a[1],b[1],c[1])
      lo=Math.min(lo,a[0],b[0],c[0]);hi=Math.max(hi,a[0],b[0],c[0])
    }
    return {lo,hi,front,top,name,tris}
  })
  return (eye,end)=>{
    const d=sub(end,eye)
    let nearest=1-.025/Math.max(.025,Math.hypot(...d)), hit=null
    const left=Math.min(eye[0],end[0]),right=Math.max(eye[0],end[0]),floor=Math.min(eye[1],end[1]),back=Math.min(eye[2],end[2])
    for(const {name,tris,lo,hi,top,front} of boxes){
      if(hi<left||lo>right||top<floor||front<back)continue
      for(const [a,u,v,x0,x1,z1,y1] of tris){
        if(x1<left||x0>right||y1<floor||z1<back)continue
        const p=cross(d,v), det=dot(u,p)
        if(Math.abs(det)<1e-9)continue
        const t=sub(eye,a),h=dot(t,p)/det
        if(h<0||h>1)continue
        const q=cross(t,u), k=dot(d,q)/det
        if(k<0||h+k>1)continue
        const r=dot(v,q)/det
        if(r>0&&r<nearest){nearest=r;hit=name}
      }
    }
    return hit
  }
}
function routeSamples(w,path){
  if(!path)return []
  if(path.at(-1)[3]===false)throw Error('Choose a positive route')
  const samples=[]
  let [x,z,y]=path[0]
  for(const [X,Z] of path.slice(1)){
    const n=Math.ceil(Math.hypot(X-x,Z-z)/Math.min(.05,w.player.radius/2))
    for(let j=1;j<=n;j++){
      const p=stand(w,x+(X-x)*j/n,z+(Z-z)*j/n,y)
      if(!p)throw Error('Cannot stand along route')
      y=p.y
      if(j===n||j%10===0)samples.push(['@'+samples.length,p.x,p.z,p.y])
    }
    x=X;z=Z
  }
  return samples
}
export function inspectViews(w,aspect=16/9,model=null,paths=[]){
  if(!Number.isFinite(aspect)||aspect<=0)throw Error('Expected a positive aspect ratio such as 1.77778')
  const ray=visibility(model?staticGeometry(model):geometry(w)),rows=[],issues=[]
  const extra=paths.flatMap(([index,path])=>routeSamples(w,path).map(([s,...pt])=>['@'+index+'/'+s.slice(1),...pt]))
  for(const [j,[spot,x,z,y]] of [...w.spots,...extra].entries()){
    const v=viewAt(w,{x,y,z})
    const a=v.pitch*Math.PI/180,s=Math.sin(a),c=Math.cos(a),scale=2*Math.tan(v.fov*Math.PI/360)
    const eye=[x,y+v.lift+v.distance*s,z-v.ahead+v.distance*c]
    function test([tx,tz,ty],margin){
      const target=[tx,ty,tz], [dx,dy,dz]=sub(target,eye)
      const depth=-dy*s-dz*c
      const u=.5+dx/(depth*scale*aspect), t=.5-(dy*c-dz*s)/(depth*scale)
      const inFrame=depth>.05&&u>=margin&&u<=1-margin&&t>=margin&&t<=1-margin
      const blocker=inFrame?ray(eye,target):null
      return {uv:[u,t].map(n=>Math.round(n*1000)/1000),inFrame,blocker,visible:inFrame&&!blocker}
    }
    const body=[.05,.55,.93].map(f=>test([x,z,y+w.player.height*f],.025))
    const count=body.filter(b=>b.visible).length
    const targets=(j<w.spots.length?w.camera?.targets||[]:[]).filter(t=>t.spot===spot).map(t=>({label:t.label,...test(t.at,t.margin??.05)}))
    const heroPixels720=Math.round(Math.abs(body[0].uv[1]-body[2].uv[1])*720)
    const at=[x,z,y].map(n=>+n.toFixed(3))
    rows.push({spot,at,body,visibleSamples:count,heroPixels720,targets})
    if(count<2)issues.push({spot,at,label:'player',visibleSamples:count,blockers:[...new Set(body.map(b=>b.blocker).filter(Boolean))]})
    for(const t of targets)if(!t.visible)issues.push({spot,...t})
  }
  return {source:model?'static GLB':'blockout',aspect,spots:w.spots.length,routeSamples:extra.length,targets:w.camera?.targets.length||0,issues,rows}
}
if(import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    const [file,...args]=process.argv.slice(2), {w,routes}=load(file)
    let model=null,aspect=16/9,paths=[],details=false
    while(args.length){
      const flag=args.shift()
      if(flag==='--details'){details=true;continue}
      const value=args.shift()
      if(!value)throw Error('Missing argument for '+flag)
      if(flag==='--model')model=value
      else if(flag==='--aspect')aspect=Number(value)
      else if(flag==='--route'){
        paths=value==='all'?routes.map((r,i)=>[i+1,r]).filter(([,r])=>r.at(-1)[3]!==false):[[Number(value),routes[Number(value)-1]]]
        if(!paths.length||!paths[0][1])throw Error('Choose an existing positive route, starting at 1, or all')
      }else throw Error('Usage: node scripts/check-views.mjs world.json [--model file.glb] [--aspect 1.7778] [--route 1|all] [--details]')
    }
    const report=inspectViews(w,aspect,model,paths)
    const {rows,issues,...summary}=report
    const issueCount=issues.length
    const brief={...summary,issueCount,issues:issues.slice(0,12)}
    if(issueCount>12)brief.remaining='Use --details for '+(issueCount-12)+' more issues and all samples'
    console.log(JSON.stringify(details?report:brief,null,2))
    if(report.issues.length)process.exitCode=2
  }catch(e){console.error(e.message);process.exitCode=1}
}
