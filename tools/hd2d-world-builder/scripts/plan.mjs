// Render a scale drawing directly from the walking data. No browser, font download or art service.
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const r=x=>Number(x.toFixed(2))
const trim=(s,n)=>Array.from(s).length>n?Array.from(s).slice(0,n-1).join('')+'…':s
export function planSVG(w,routes){
  const parts=[...w.floors,...w.solids]
  const lo=Math.min(...parts.map(f=>f.x)),hi=Math.max(...parts.map(f=>f.X))
  const back=Math.min(...parts.map(f=>f.z)),front=Math.max(...parts.map(f=>f.Z))
  const height=Math.max(764,222+w.spots.length*41),s=Math.min(793/(hi-lo),(height-159)/(front-back))
  const X=x=>r(446+(x-(lo+hi)/2)*s), Z=z=>r((height+24)/2+(z-(front+back)/2)*s)
  const out=[`<svg xmlns="http://www.w3.org/2000/svg" width="1230" height="${height}" viewBox="0 0 1230 ${height}" role="img">
  <title>${esc(w.name)}</title>
  <desc>North up. Numbered stops and first positive test path. Heights in metres. Overlapping floors may obscure one another.</desc>
  <defs>
    <pattern id="steps" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0h6" stroke="#725f47" stroke-width="2"/></pattern>
    <pattern id="across" width="6" height="6" patternUnits="userSpaceOnUse"><path d="M0 0v6" stroke="#725f47" stroke-width="2"/></pattern>
  </defs>
  <path fill="#fbf6e9" d="M0 0h1230v${height}H0z"/>
  <path fill="#132e38" d="M888 0h342v${height}H888z"/>
  <g font-family="system-ui,'PingFang SC',sans-serif">
  <text x="39" y="47" font-size="26" font-weight="700" fill="#163940">${esc(trim(w.name,26))}</text>
  <g fill="#1a4047" text-anchor="middle"><text x="841" y="30" font-size="14" font-weight="700">N</text><path d="M841 36l-7 25 7-6 7 6z"/></g>
  <text x="920" y="44" font-size="16" fill="#bcded0" letter-spacing="2">STOPS</text>
  <text x="1196" y="44" text-anchor="end" font-size="15" fill="#bcded0">Y / m</text>`]
  function rect(f,fill,edge='#9d927c',weight=1){
    out.push(`<rect x="${X(f.x)}" y="${Z(f.z)}" width="${r(s*(f.X-f.x))}" height="${r(s*(f.Z-f.z))}" fill="${fill}" stroke="${edge}" stroke-width="${weight}"/>`)
  }
  const nodes=[...w.floors.map(f=>({f,y:(f.y+f.end)/2})),...w.solids.map(f=>({f,y:f.top,solid:true}))]
  for(const {f,solid} of nodes.sort((a,b)=>a.y-b.y)){
    const kind=f.kind,edge=kind==='water'?'#367e88':'#786348'
    const fill=f.tint?'#'+f.tint:solid?(kind==='water'?'#6dbac4':'#b9956e'):f.type==='bridge'?'#dcc294':'#e2decd'
    out.push(`<g><title>${esc(f.name||kind||'box')} · ${r(solid?f.top:f.y)}m</title>`)
    if(!solid){
      rect(f,fill)
      if(f.axis)rect(f,f.axis==='x'?'url(#across)':'url(#steps)')
    }else if(f.outline){
      out.push(`<polygon points="${f.outline.map(([x,z])=>X(x)+','+Z(z)).join(' ')}" fill="${fill}" stroke="${edge}" stroke-width="1.4"/>`)
    }else if(kind==='tree'||kind==='lamp'){
      const rad=(f.spread||Math.min(f.X-f.x,f.Z-f.z))*s/2
      out.push(`<circle cx="${X((f.x+f.X)/2)}" cy="${Z((f.z+f.Z)/2)}" r="${r(rad)}" fill="${kind==='tree'?'#4e8872':'#bc781c'}" fill-opacity=".78" stroke="#3b634e"/>`)
    }else{
      rect(f,fill,edge,1.5)
      if(kind==='house'||kind==='tower'){
        const face=f.facing||'S',tx=X((f.x+f.X)/2),tz=Z((f.z+f.Z)/2)
        if(f.roof==='dome')out.push(`<circle cx="${tx}" cy="${tz}" r="${r(s*Math.min(f.X-f.x,f.Z-f.z)*.4)}" fill="#91bfc3"/>`)
        const u=Math.min(9,s*(f.X-f.x)/4,s*(f.Z-f.z)/4)
        const line='NS'.includes(face)?`M${tx-u} ${Z(face==='N'?f.z:f.Z)}h${u*2}`:`M${X(face==='E'?f.X:f.x)} ${tz-u}v${u*2}`
        out.push(`<path d="${line}" stroke="#305865" stroke-width="5"/>`)
      }
    }
    out.push('</g>')
  }
  const route=routes.find(p=>p.at(-1)[3]!==false)
  if(route){
    const pts=route.map(([x,z])=>X(x)+','+Z(z)).join(' ')
    out.push(`<polyline points="${pts}" fill="none" stroke="#fff8dc" stroke-width="8" stroke-linejoin="round"/>
      <polyline points="${pts}" fill="none" stroke="#b3462c" stroke-width="3.5" stroke-linejoin="round" stroke-dasharray="9 4"/>
      <text x="852" y="${height-31}" fill="#9d3a26" font-size="14" text-anchor="end">ROUTE ${routes.indexOf(route)+1} · X / Z</text>`)
  }
  const bar=Math.pow(10,Math.floor(Math.log10(147/s)))*(147/s/Math.pow(10,Math.floor(Math.log10(147/s)))>=5?5:1)
  out.push(`<path d="M39 ${height-39}v8h${r(s*bar)}v-8" stroke="#1a4047" stroke-width="2" fill="none"/><text x="${r(49+s*bar)}" y="${height-30}" font-size="14" fill="#1a4047">${r(bar)} m</text>`)
  const used=[]
  w.spots.forEach(([name,x,z,y],i)=>{
    const line=88+i*41,ink=i?'#1a4047':'#a9341d',fg=i?'#eaf0db':'#ffcf93'
    let cx=X(x),cz=Z(z)
    // Stacked locations need separate labels even when their XZ coordinates are identical.
    for(let k=0;k<160&&used.some(([u,v])=>Math.hypot(u-cx,v-cz)<32);k++){
      const radius=34*(1+Math.floor(k/8))
      cx=Math.min(858,Math.max(27,X(x)+radius*Math.cos(k*Math.PI/4)))
      cz=Math.min(height-56,Math.max(75,Z(z)+radius*Math.sin(k*Math.PI/4)))
    }
    used.push([cx,cz])
    if(cx!==X(x)||cz!==Z(z))out.push(`<path d="M${X(x)} ${Z(z)}L${cx} ${cz}" stroke="#173740" stroke-width="1.6"/>`)
    out.push(`<circle cx="${cx}" cy="${cz}" r="14" fill="${ink}" stroke="#fff8dc" stroke-width="2"/>
      <text x="${cx}" y="${cz+5}" fill="white" text-anchor="middle" font-size="14" font-weight="700">${i+1}</text>
      <text x="920" y="${line}" fill="#efaa6a" font-weight="600" font-size="15">${String(i+1).padStart(2,'0')}</text>
      <text x="957" y="${line}" fill="${fg}" font-size="17"><title>${esc(name)}</title>${esc(trim(name,11))}</text>
      <text x="1196" y="${line}" text-anchor="end" font-size="16" fill="#cde0d9">${r(y)}</text>`)
  })
  out.push(`<text x="920" y="${height-30}" fill="#90b8b4" font-size="14">HD-2D  /  WORLD BUILDER</text></g></svg>`)
  return out.join('\n')
}
