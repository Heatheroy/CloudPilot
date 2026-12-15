// Rank by data dependencies. Feedback paths use separate exterior channels.
export function graphLayout({nodes,edges}){
  const left=new Set(nodes.map((_,i)=>i))
  const levels=nodes.map(()=>0), rows=[]
  while(left.size){
    let group=[...left].filter(i=>!edges.some(e=>e.to===i&&left.has(e.from)))
    if(!group.length)group=[[...left].sort((a,b)=>levels[b]-levels[a])[0]]
    for(let i=0;i<group.length;i+=4){
      const row=group.slice(i,i+4)
      rows.push(row)
      for(const n of row){
        left.delete(n)
        for(const e of edges)if(e.from===n)levels[e.to]++
      }
    }
  }
  const cols=Math.max(...rows.map(r=>r.length),2)
  const points=[]
  rows.forEach((row,j)=>row.forEach((id,i)=>{
    points[id]={x:72+(cols-row.length)*94+i*188,y:22+j*113,rank:j}
  }))
  const width=cols*188+116
  let channel=0
  const paths=edges.map(({from,to},i)=>{
    const a=points[from],b=points[to]
    const sx=a.x+80,sy=a.y+68,tx=b.x+80,ty=b.y
    if(b.rank===a.rank+1)return 'M'+sx+' '+sy+' C'+sx+' '+(sy+26)+' '+tx+' '+(ty-26)+' '+tx+' '+ty
    const side=(channel++%5)*8+12
    const rail=sx+tx<width?side:width-side
    const offset=10+(i%4)*6
    return 'M'+(sx-18)+' '+sy+' v'+offset+' H'+rail+' V'+(ty-14)+' H'+(tx+18)+' V'+ty
  })
  return {points,paths,width,height:rows.length*113+4}
}
