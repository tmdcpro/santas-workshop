// Static GLB review hints. Identity here describes triangles, not artistic quality.
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
import {parseModel,accessorReader} from './model.mjs'

function inspect(file) {
  const {doc,view}=parseModel(file)
  const cache=new Map(), seen=new Set(), visible=[], groups=new Map()
  const accessor=accessorReader({doc,view})
  function meshInfo(id) {
    if(cache.has(id)) return cache.get(id)
    const mesh=doc.meshes?.[id]
    assert(mesh?.primitives?.length,'Empty or missing mesh '+id)
    const triangles=[], materials=[], notes=[]
    let mapped=0
    for(const [index,p] of mesh.primitives.entries()) {
      assert((p.mode??4)===4 && !p.targets && !p.extensions?.KHR_draco_mesh_compression,
        'Export static, uncompressed triangles for mesh '+id)
      const xyz=accessor(p.attributes.POSITION,'VEC3')
      const idx=p.indices===undefined?null:accessor(p.indices,'SCALAR')
      const count=idx?.count??xyz.count
      assert(count%3===0,'Incomplete triangles in mesh '+id)
      const material=doc.materials?.[p.material]
      const tex=material?.pbrMetallicRoughness?.baseColorTexture
      let uv=null,flat=0
      if(tex) {
        mapped++
        const transform=tex.extensions?.KHR_texture_transform
        const key='TEXCOORD_'+(transform?.texCoord??tex.texCoord??0)
        if(p.attributes[key]===undefined) notes.push({index,issue:'missing '+key})
        else {
          uv=accessor(p.attributes[key],'VEC2')
          if(uv.count!==xyz.count) { notes.push({index,issue:'UV count mismatch'}); uv=null }
          if(transform?.scale?.includes(0)) notes.push({index,issue:'zero texture scale'})
        }
        materials.push({index,material:material.name??p.material,texture:tex.index})
      }
      const points=new Map()
      for(let i=0;i<count;i+=3) {
        const ids=idx?[idx.at(i),idx.at(i+1),idx.at(i+2)]:[i,i+1,i+2]
        // Ignore UV seam splits, primitive order, triangle winding and materials.
        const corners=ids.map(v=>{
          if(!points.has(v)) points.set(v,[xyz.at(v),xyz.at(v,1),xyz.at(v,2)].join(','))
          return points.get(v)
        })
        triangles.push(corners.sort().join('|'))
        if(uv) {
          const [a,b,c]=ids, u=uv.at(a),v=uv.at(a,1)
          if((uv.at(b)-u)*(uv.at(c,1)-v)===(uv.at(c)-u)*(uv.at(b,1)-v)) flat++
        }
      }
      if(flat) notes.push({index,zeroAreaUVTriangles:flat,total:count/3})
    }
    const key=createHash('sha256').update(triangles.sort().join('\n')).digest('hex')
    const info={key,triangles:triangles.length,primitives:mesh.primitives.length,mapped,materials,notes}
    cache.set(id,info)
    return info
  }
  const roots=doc.scenes?.[doc.scene??0]?.nodes
  assert(Array.isArray(roots),'No default scene nodes')
  const pending=[...roots]
  while(pending.length) {
    const id=pending.pop(), node=doc.nodes?.[id]
    assert(node && !seen.has(id),'Invalid scene at node '+id)
    seen.add(id)
    if(node.children) pending.push(...node.children)
    if(node.mesh===undefined) continue
    assert(node.skin===undefined,'Use static meshes for this inspection')
    const {key,...details}=meshInfo(node.mesh)
    const label=id+' '+(node.name||doc.meshes[node.mesh].name||'unnamed')
    visible.push({node:label,mesh:node.mesh,...details})
    if(!groups.has(key)) groups.set(key,[])
    groups.get(key).push(label)
  }
  assert(visible.length,'No meshes in the selected scene')
  return {groups,visible}
}

try {
  const [current,baseline,...extra]=process.argv.slice(2)
  assert(current&&!extra.length,'Usage: node scripts/audit-art.mjs current.glb [baseline.glb]')
  const {groups,visible}=inspect(current)
  const before=baseline?inspect(baseline).groups:null
  const matches=before?[...groups].filter(([key])=>before.has(key))
    .map(([key,nodes])=>({current:nodes,baseline:before.get(key)})):null
  console.log(JSON.stringify({
    scope:'Review candidates only. Exact mesh-local triangles, ignoring node transforms and materials.',
    nodes:visible.length, uniqueLocalGeometry:groups.size,
    matchingBaseline:matches, repeatedGeometry:[...groups.values()].filter(names=>names.length>1),
    withoutBaseColorMap:visible.filter(n=>!n.mapped).map(n=>n.node),
    uvReview:visible.filter(n=>n.notes.length).map(n=>({node:n.node,notes:n.notes})),
    details:visible
  },null,2))
} catch(e) {
  console.error(e.message)
  process.exitCode=1
}
