// Fixed vendor RSS endpoints only. Never fetch, render or persist article HTML.
export const channels={
  awsNews:['AWS 中国','https://aws.amazon.com/cn/blogs/china/feed/'],
  cf:['Cloudflare 中文','https://blog.cloudflare.com/zh-cn/rss/'],
  az:['Microsoft Azure','https://azure.microsoft.com/en-us/blog/feed/'],
  awsML:['AWS 机器学习','https://aws.amazon.com/blogs/machine-learning/feed/'],
}
function decode(s){
  const chars={amp:'&',quot:'"',apos:"'",lt:'<',gt:'>'}
  return s.replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/,'$1')
    .replace(/&(amp|quot|apos|lt|gt);/g,(_,k)=>chars[k])
    .replace(/&#(x[0-9a-f]+|\d+);/gi,(_,k)=>String.fromCodePoint(k[0]==='x'?parseInt(k.slice(1),16):Number(k))).trim()
}
export function articles(channel,raw){
  const [provider,feed]=channels[channel]
  const scope=feed.replace(/(feed|rss)\/$/,'')
  const items=[]
  for(const [,body] of raw.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)){
    const field=k=>decode(body.match(new RegExp('<'+k+'>([\\s\\S]*?)</'+k+'>','i'))?.[1]?.trim()||'')
    const title=field('title'),path=field('link'),date=Date.parse(field('pubDate'))
    if(!title||!path.startsWith(scope)||!Number.isFinite(date)||date>Date.now()+3600000)continue
    const url=new URL(path).href
    if(url.startsWith(scope)&&!items.some(i=>i.url===url))items.push({title:title.slice(0,210),url,provider,date:new Date(date).toISOString()})
    if(items.length>=10)break
  }
  if(!items.length)throw new Error('无有效文章')
  return items
}
async function download(url){
  const res=await fetch(url,{signal:AbortSignal.timeout(10000),redirect:'error'})
  if(!res.ok)throw new Error('订阅源无法访问')
  const chunks=[]
  let size=0
  for await(const chunk of res.body){
    size+=chunk.length
    if(size>4*1024*1024)throw new Error('订阅内容过大')
    chunks.push(chunk)
  }
  return Buffer.concat(chunks).toString()
}
export function newsReader(seed,load=download){
  const data={...seed}
  let last=0, pending, failed=[]
  return async function read(force=false){
    if(!pending&&Date.now()-last>=(force?60000:6*3600000)){
      const errors=[]
      pending=Promise.all(Object.entries(channels).map(async ([key,[name,url]])=>{
        try{
          const items=articles(key,await load(url))
          data[key]={items,at:new Date().toISOString()}
        }catch{errors.push(name)}
      })).then(()=>{failed=errors;last=Date.now();pending=null})
    }
    if(force||pending)await pending
    return {ok:true,data,failed,last}
  }
}
