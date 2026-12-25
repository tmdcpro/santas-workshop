import assert from 'node:assert/strict'
import {parseModel,accessorReader} from './model.mjs'

// glTF stores matrices column-major. Apply a node's local transform before its parent.
function pointTransform(n,parent){
  const q=n.rotation??[0,0,0,1],s=n.scale??[1,1,1],t=n.translation??[0,0,0]
  const [x,y,z,w]=q
  const m=n.matrix??[
    (1-2*y*y-2*z*z)*s[0],2*(x*y+w*z)*s[0],2*(x*z-w*y)*s[0],0,
    2*(x*y-w*z)*s[1],(1-2*x*x-2*z*z)*s[1],2*(y*z+w*x)*s[1],0,
    2*(x*z+w*y)*s[2],2*(y*z-w*x)*s[2],(1-2*x*x-2*y*y)*s[2],0,
    ...t,1]
  assert(Array.isArray(m)&&m.length===16&&m.every(Number.isFinite),'Invalid node transform')
  return ([a,b,c])=>parent([0,1,2].map(i=>a*m[i]+b*m[4+i]+c*m[8+i]+m[12+i]))
}
export function staticGeometry(file){
  const source=parseModel(file), {doc}=source, read=accessorReader(source)
  const seen=new Set(),parts=[]
  const roots=doc.scenes?.[doc.scene??0]?.nodes
  assert(Array.isArray(roots),'Missing default scene')
  function visit(id,parent){
    const n=doc.nodes?.[id]
    assert(n&&!seen.has(id),'Invalid GLB node graph')
    seen.add(id)
    const transform=pointTransform(n,parent)
    for(const child of n.children||[])visit(child,transform)
    if(n.mesh===undefined)return
    const mesh=doc.meshes?.[n.mesh]
    assert(mesh&&n.skin===undefined&&!n.extensions?.EXT_mesh_gpu_instancing,'Use baked static geometry')
    for(const p of mesh.primitives){
      assert((p.mode??4)===4&&!p.targets&&!p.extensions?.KHR_draco_mesh_compression,'Use static uncompressed triangles')
      const xyz=read(p.attributes.POSITION,'VEC3')
      const ix=p.indices===undefined?null:read(p.indices,'SCALAR')
      const count=ix?ix.count:xyz.count, positions=[]
      assert(count%3===0,'Invalid triangle count')
      const vertices=Array.from({length:xyz.count},(_,i)=>transform([xyz.at(i),xyz.at(i,1),xyz.at(i,2)]))
      for(let k=0;k<count;k++){
        const vertex=vertices[ix?ix.at(k):k]
        assert(vertex,'Index outside vertex buffer')
        positions.push(...vertex)
      }
      parts.push({name:n.name||mesh.name||'node '+id,positions})
    }
  }
  for(const id of roots)visit(id,p=>p)
  assert(parts.length,'No static triangles in GLB')
  return parts
}
