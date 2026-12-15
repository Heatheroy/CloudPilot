import { extras, extraKeys } from './extras.js'
// Keep upstream services next to their consumers. Connections between rows in
// the same column run vertically, so they don't pass through adjacent nodes.
const columns=[
  ['entry-web','waf'],
  ['cdn','gateway'],
  ['autoscale','compute','lb'],
  ['db','redis','storage','ai-model','asr','analytics','import-job','read-api','approval',...extraKeys],
  ['vpc','vector','audit']
]
export const nodeNames={
  ...Object.fromEntries(extraKeys.map(k=>[k,extras[k][0]])),
  'import-job':'批量导入','read-api':'只读数据连接',approval:'人工复核',
  'entry-web':'业务入口',gateway:'API 网关',cdn:'内容分发',waf:'应用防火墙',
  autoscale:'弹性伸缩',compute:'应用算力',lb:'负载均衡',db:'业务数据库',
  redis:'缓存服务',storage:'对象存储','ai-model':'文本模型',asr:'语音识别',
  analytics:'数据分析',vpc:'网络隔离',vector:'向量检索',audit:'日志与备份'
}
export const width=152, height=60, spacing=215
export function topology({nodes}){
  const positions={}
  const present=id=>nodes.some(n=>n.id===id)
  const used=columns.map(col=>col.filter(present))
  const rows=Math.max(3,used[3].length)
  const rowY=r=>20+r*90
  const center=(rows-1)/2
  used.forEach((col,i)=>col.forEach((id,j)=>{
    let row=center+j-(col.length-1)/2
    if (i===3) row=j+(rows-col.length)/2
    if (i===4) {
      if (id==='vpc') row=0
      if (id==='vector') row=used[3].indexOf('ai-model')
      if (id==='audit') row=used[4].includes('vector')?1:rows-1
    }
    positions[id]={x:18+i*spacing,y:rowY(Math.max(0,row))}
  }))
  return {positions,groups:used.filter(group=>group.length),width:36+4*spacing+width,height:rows*90+10}
}

export function connector(a,b){
  if(a.x===b.x){
    const x=a.x+width/2
    return a.y<b.y?`M${x} ${a.y+height} V${b.y-3}`:`M${x} ${a.y} V${b.y+height+3}`
  }
  const forward=a.x<b.x
  const x=a.x+(forward?width:0), y=a.y+height/2
  const end=b.x+(forward?-3:width+3), bottom=b.y+height/2
  const mid=(x+end)/2
  return `M${x} ${y} C${mid} ${y} ${mid} ${bottom} ${end} ${bottom}`
}
