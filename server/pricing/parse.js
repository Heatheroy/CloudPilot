// Each adapter targets a particular public price table. A missing signature rejects the
// update for that source, leaving its last successful observation intact.
export function plain(raw) {
  return raw.replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,' ')
    .replace(/<[^>]+>/g,' ').replace(/&quot;/g,'"').replace(/&gt;/g,'>').replace(/&lt;/g,'<')
    .replace(/&nbsp;|&#160;|[\u200b\ufeff]/g,' ').replace(/\s+/g,' ')
}
function requireMatch(test) {
  if (!test) throw new Error('来源字段或单位变化')
  return test
}
function rate(value) {
  const n = Number(value)
  requireMatch(n > 0 && n < 1e6)
  return n
}
const get = (t,re,i=1) => rate(requireMatch(t.match(re))[i])
const cloud = (provider,field,sku,values,currency='CNY',extra={}) =>
  ({provider,field,sku,values:values.map(rate),currency,...extra})
const model = (provider,sku,input,output,currency='CNY',note='') =>
  cloud(provider,'ai',sku,[input,output],currency,{note})
const cores = [2,4,8]
const hourly = (cpu,mem) => cores.map(n => +(730*n*(cpu+2*mem)).toFixed(8))
const matchPair = (t,re) => [get(t,re),get(t,re,2)]
const indexed = {
  'tencent-tokenhub':['腾讯云 TokenHub'],
  'cloudflare-workers-ai':['Cloudflare Workers AI'],
  'fireworks-ai':['Fireworks AI'], 'deepinfra':['DeepInfra'],
  'togetherai':['Together AI'], 'upstage':['Upstage'], 'cerebras':['Cerebras'],
  'sambanova':['SambaNova'], 'nebius':['Nebius'], 'digitalocean':['DigitalOcean AI'],
  'novita-ai':['Novita AI'], 'scaleway':['Scaleway'], 'ovhcloud':['OVHcloud'],
  'openai':['OpenAI','gpt-5.4','gpt-5.2','gpt-5.4-mini'],
  'anthropic':['Anthropic','claude-sonnet-4-6','claude-haiku-4-5','claude-opus-4-7'],
  'google':['Google','gemini-3.5-flash-lite','gemini-3.8-flash','gemini-3.1-pro-preview'],
  'volcengine':['火山方舟','doubao-seed-2-1-pro-260915','doubao-seed-2-1-turbo-260628'],
  'huawei-maas':['华为云 MaaS','openpangu-2.0-pro','openpangu-2.0-flash'],
  'minimax-cn':['MiniMax','MiniMax-M4','MiniMax-M3.1-Flash'],
  'stepfun':['阶跃星辰','step-3.5-flash','step-5'],
  'xiaomi':['小米 MiMo','mimo-v2.6-flash','mimo-v2.6-pro'],
  'siliconflow-cn':['硅基流动','deepseek-ai/DeepSeek-V4-Pro','zai-org/GLM-5.3'],
  'amazon-bedrock':['Amazon Bedrock','apac.amazon.nova-pro-v1:0','global.anthropic.claude-opus-5'],
  'azure':['Azure AI','gpt-5.2','gpt-5.4'],
  'xai':['xAI','grok-4.5','grok-4.7'],
  'mistral':['Mistral','mistral-large-latest','mistral-small-latest'],
  'cohere':['Cohere','command-a-03-2025'],
  'meta':['Meta','muse-spark-1.2','muse-ember-1.0'],
  'groq':['Groq','openai/gpt-oss-120b','openai/gpt-oss-20b'],
}

export function parse(source, raw) {
  const t = raw.trimStart().startsWith('{') ? '' : plain(raw)
  switch (source) {
    case 'plusdb': {
      const [rcu,disk]=matchPair(t,/RCU 华东 1（杭州） ([\d.]+) 元\/RCU\/小时 存储 ([\d.]+) 元\/GB\/小时/)
      return [cloud('aliyun','db','RDS MySQL Serverless · 杭州',[1,2,4].map(n=>(rcu+20*disk)*n*730),'CNY',
        {note:'基础系列单节点，按平均 1/2/4 RCU，20/40/80 GB，730 小时。高可用需另配备节点'})]
    }
    case 'pluslb': {
      const base=get(t,/实例单价（元\/小时） 基础版 ([\d.]+)/)
      const lcu=get(t,/LCU 单价（元\/个\/小时） 性能容量单位 LCU ([\d.]+)/)
      return [cloud('aliyun','lb','ALB · 基础版',[(base+lcu)*730],'CNY',{note:'730 小时，假设平均 1 LCU，公网另计'})]
    }
    case 'plusgw': {
      const base=get(t,/按小时固定收取 ([\d.]+) 元\/小时/)*730
      const prices=['0～50 万次','50～100 万次','100 万次以上'].map(x=>100*get(t,new RegExp(x+'：([0-9.]+) 元/万次')))
      return [cloud('aliyun','gw','云原生 API 网关 · Serverless',prices,'CNY',
        {requests:true,steps:[365,730],base,note:'固定 730 小时 + 按小时阶梯，按请求均匀分布折算。不含公网与扩容'})]
    }
    case 'plusredis': {
      const re=/华南 1（深圳） ([\d.]+) 元\/百万次 ([\d.]+) 元\/百万次 ([\d.]+) 元\/小时\/GB/
      return [cloud('aliyun','redis','Tair Serverless KV · Redis 兼容版',[get(t,re,3)*20*730],'CNY',
        {cacheIO:matchPair(t,re),note:'杭州 20 GB 起，730 小时。假设每次请求 1 个读写单位，读写 8:2，按 30 天均摊逐日取整'})]
    }
    case 'pluswaf': {
      const s=t.replaceAll(',','')
      const secu=get(s,/SeCU 的单价为 ([\d.]+) 元/)
      const fixed=get(s,/WAF 实例 ([\d.]+) SeCU\/小时/)+get(s,/已存在防护对象：([\d.]+) SeCU\/小时/)
      const batch=get(s,/基础流量费 1 SeCU[／/](\d+) 次请求\/小时/)
      requireMatch(/1 个域名：0 SeCU/.test(s)&&/≤1000 QPS：0 SeCU/.test(s))
      return [cloud('aliyun','waf','WAF 3.0 · 按量基础防护',[secu*fixed*730],'CNY',
        {secu,batch,note:'实例和默认模板 730 小时，1 个域名，峰值 ≤1000 QPS。另按小时每 '+batch+' 次请求向上取整收 ¥'+secu+'，不含扩展防护'})]
    }
    case 'plusagent': return [cloud('aliyun','waf','Agentic WAF · 高级版',[get(t.replaceAll(',',''),/版本 月总价 高级版 (\d+) 元\/月/)],'CNY',
      {note:'包月版固定费用，不含扩展 QPS。小流量可另比较按量版'})]
    case 'plusasr': return [cloud('aliyun','asr','实时语音识别 · 标准价',[get(t,/实时语音识别 ([\d.]+) 元\/小时/)/60],'CNY',{note:'按标准小时价折算，不减日用量折扣'})]
    case 'plusqueue':
    case 'plustxqueue': {
      const ali=source==='plusqueue'
      const daily=get(t,ali?/队列资源占用费.{1,230}?乌兰察布） ([\d.]+)/:/单价（元\/个\/天） ([\d.]+)/)
      const unit=get(t,ali?/乌兰察布） ([\d.]+) [\d.]+ 马来西亚/:/单价（元 \/百万次） ([\d.]+)/)
      return [cloud(ali?'aliyun':'tencent','queue',ali?'轻量消息队列 · 杭州':'CMQ · 广州',[unit],'CNY',
        {base:daily*30,note:'单队列 30 天 + 普通消息计费请求，未减账户共享额度'})]
    }
    case 'plusemail': return [cloud('aliyun','email','邮件推送 · 按量',[get(t,/单价为 ([\d.]+) 元\/1000 封/)])]
    case 'plustxmail': return [cloud('tencent','email','邮件推送 · 按量',[get(t,/单价为 ([\d.]+)元\/封/)*1000])]
    case 'plussms': return [cloud('aliyun','sms','通知短信 · 1 万条折算',[get(t,/量≤10 万 [\d.]+ ([\d.]+)/)*10000],'CNY',
      {note:'按量首档，每万条计费短信，非预付包。未扣超过 10 万条的折扣'})]
    case 'plusalids': return [cloud('aliyun','disk','ESSD PL1 数据盘',[get(t,/数据盘：ESSD PL1 云盘单价为 ([\d.]+) 元\/1 GiB\/月/)],'CNY',{reference:true,note:'官方包月示例，每 GiB，按填写容量近似'})]
    case 'plusalibk': return [cloud('aliyun','backup','标准快照 · 杭州',[get(t,/杭州地域的标准快照单价为 ([\d.]+) 元\/GB\/月/)],'CNY',{reference:true,note:'官网计费示例，按整月平均容量'})]
    case 'plusvector': return [cloud('aliyun','vector','DashVector · P.small',[get(t,/性能型 P\.small ¥([\d.]+) 元\/小时/)*730],'CNY',{note:'按单实例 730 小时估算'})]
    case 'fx': {
      const data = JSON.parse(raw)
      requireMatch(data.base === 'USD' && data.amount === 1 && /^\d{4}-\d\d-\d\d$/.test(data.date) && data.rates.CNY > 3 && data.rates.CNY < 15)
      return [{date:data.date, cny:rate(data.rates.CNY)}]
    }
    case 'eci': {
      const cpu = get(t,/资源价格 vCPU 单价（vCPU）：([\d.]+) 元\/秒/)
      const mem = get(t,/内存单价（GiB）：\s*([\d.]+) 元\/秒/)
      return [cloud('aliyun','compute','ECI 按核时 · 国内站',hourly(cpu*3600,mem*3600),'CNY',{note:`每核每秒 ¥${cpu}，每 GiB 每秒 ¥${mem}，按 730 小时`})]
    }
    case 'vcip': {
      const [cpu,mem] = matchPair(t,/通用型 n4i vCPU ([\d.]+) 元\/秒\/核 .{1,40}?内存 ([\d.]+) 元\/秒\/GiB/)
      return [cloud('volc','compute','VCI n4i · 中国内地',hourly(cpu*3600,mem*3600),'CNY',{note:'按秒计费，730 小时，不含集群管理等费用'})]
    }
    case 'txlb': return [cloud('tencent','lb','CLB 实例费 · 广州等',[
      get(t,/实例费（元\/月） 广州[\u4e00-\u9fff/]{2,150} ([\d.]+)/)
    ],'CNY',{note:'包月基础费，不含 LCU 与网络费用。需确认轻量主机网络互通'})]
    case 'txgw': return [cloud('tencent','gw','云原生网关 · 标准版 1核2GB',[
      get(t,/单价（元\/节点\/月） 标准版 1核2GB ([\d.]+)/)
    ],'CNY',{note:'每节点包月，按双节点估算，公网出流量另计',nodes:2})]
    case 'txwaf': return [cloud('tencent','waf','SaaS WAF 高级版 · 中国大陆',[
      requireMatch(t.match(/SaaS 型 WAF 高级版 ([\d,]+)元\/月/))[1].replaceAll(',','')
    ],'CNY',{note:'基础套餐，扩展包与超量费用另计'})]
    case 'lin': {
      const types=JSON.parse(raw).data
      return [cloud('linode','compute','Linode Dedicated CPU · G6',cores.map(n=>{
        const plan=types.find(p=>p.id==='g6-dedicated-'+n && p.vcpus===n && p.memory===2048*n)
        return plan.price.monthly
      }),'USD',{note:'默认地域月价，需复核区域差价与可用性'})]
    }
    case 'linLB':
    case 'linDisk': {
      const disk=source==='linDisk'
      const type=JSON.parse(raw).data.find(p=>p.id===(disk?'volume':'nodebalancer'))
      return [cloud('linode',disk?'disk':'lb',type.label+' · 默认地域',[type.price.monthly],'USD',{note:disk?'每 GB 月，需核对地区和最低容量':'按月基础费用，不含超额流量'})]
    }
    case 'linDB': {
      const types=JSON.parse(raw).data
      return [cloud('linode','db','Linode MySQL · 4 / 8 / 16 GB',[4,8,16].map(n=>{
        const plan=types.find(p=>p.class==='standard' && p.memory===1024*n)
        return plan.engines.mysql.find(c=>c.quantity===1).price.monthly
      }),'USD',{note:'单节点共享型，未含额外副本'})]
    }
    case 'vultr': {
      const plans=JSON.parse(raw).plans
      return [cloud('vultr','compute','High Performance AMD · 新泽西',cores.map(n=>{
        const p=plans.find(p=>p.id==='vhp-'+n+'c-'+2*n+'gb-amd' && p.vcpu_count===n && p.ram===2048*n && p.invoice_type==='monthly' && p.locations.includes('ewr'))
        return p.location_cost?.ewr?.monthly_cost??p.monthly_cost
      }),'USD',{note:'共享算力，按月报价，区域 ewr'})]
    }
    case 'doDB': {
      const mysql=requireMatch(t.match(/MySQL Standard MySQL .{1,1500}?Memory vCPUs Disk \$\/hr \$\/mo (.{1,750}?) MongoDB/))[1]
      const cache=get(t,/Managed Caching for Valkey is compatible with Redis.{1,320}?Memory vCPUs Disk \$\/hr \$\/mo 1 GiB 1 vCPU 10 GiB \$[\d.]+ \$([\d.]+)/)
      return [
        cloud('digitalocean','db','MySQL Standard · 4 / 8 / 16 GiB',[4,8,16].map(n=>get(mysql,new RegExp(n+' GiB [0-9] vCPUs Storage range: [^$]+[$][^$]+[$][0-9.]+ [$]([0-9.]+)'))),'USD',{note:'Basic 单节点，额外存储与副本另计'}),
        cloud('digitalocean','redis','Managed Valkey · 1 GiB',[cache],'USD',{note:'Redis 兼容缓存，单节点'})
      ]
    }
    case 'txvector': {
      const ram=get(t,/包年包月（单个节点：元\/GB\/月）.{1,430}?华北地区 北京 ([\d.]+) /)
      const disk=get(t,/包年包月（每个节点：元\/GB\/月）.{1,280}?华北地区 北京 ([\d.]+) /)
      return [cloud('tencent','vector','VectorDB · 北京存储型 6 节点',[(ram*8+disk*40)*6],'CNY',
        {note:'沿用官方示例容量，每节点内存 8 GB、磁盘 40 GB。Embedding、额外容量另核价'})]
    }
    case 'asrtx': {
      const hourlyPrice=get(t,/实时语音识别（大模型2.0版） 无 ([\d.]+) 日结/)
      requireMatch(t.includes('单价（元/小时）'))
      return [cloud('tencent','asr','实时语音识别 · 大模型 2.0',[hourlyPrice/60],'CNY',{note:'后付费每小时 ¥'+hourlyPrice+'，按分钟折算，另核对计时取整'})]
    }
    case 'smstx': {
      const price=get(t,/企业认证用户 1 (\d+) [\d.]+ 国内验证码短信/)
      requireMatch(t.includes('短信条数（万条） 套餐售价（元）'))
      return [cloud('tencent','sms','国内短信 · 企业 1 万条包',[price],'CNY',{note:'按整包采购，条数受长短信拆分影响，未计跨月结转'})]
    }
    case 'alidns': {
      const annual=get(t,/企业旗舰版 \+ DNS 基础防御 (\d+) 元\/个域名\/年/)
      return [cloud('aliyun','zones','云解析 DNS · 旗舰版与基础防御',[annual/12],'CNY',{note:'每域名年付 ¥'+annual+'，按 12 个月摊销'})]
    }
    case 'alilog': return [cloud('aliyun','logs','SLS · 原始日志写入',[get(t,/原始写入数据量 上传日志至日志服务.{1,42}10 TB ([\d.]+) 元\/GB/)],'CNY',{reference:true,note:'官方计费示例，30 天内存储免费，超期及外网读取另计'})]
    case 'logtx': return [cloud('tencent','logs','CLS · 中国大陆标准日志',[get(t,/原始日志量\(标准\)（元\/GB）.{1,190}?中国大陆 北京 上海 广州 南京 成都 重庆 ([\d.]+)/)],'CNY',{note:'按原始日志量，超期存储和外网读流量另计'})]
    case 'AmazonCloudWatch':
    case 'AmazonRoute53':
    case 'transcribe':
    case 'AmazonSES':
    case 'AWSQueueService':
    case 'AmazonApiGateway':
    case 'AmazonCloudFront':
    case 'AmazonElastiCache':
    case 'awswaf': {
      const data = JSON.parse(raw)
      const prices = (usage,unit,steps=[],engine) => {
        const products = Object.values(data.products).filter(({attributes:a})=>
          a.usagetype===usage && (!engine || a.cacheEngine===engine))
        requireMatch(products.length===1)
        const terms=Object.values(data.terms.OnDemand[products[0].sku])
        requireMatch(terms.length===1)
        const dims=Object.values(terms[0].priceDimensions).sort((a,b)=>a.beginRange-b.beginRange)
        requireMatch(dims.length===steps.length+1 && dims.every((d,i)=>d.unit===unit &&
          +d.beginRange===(i?steps[i-1]:0) && d.endRange===String(steps[i]??'Inf')))
        return dims.map(d=>rate(d.pricePerUnit.USD))
      }
      if(source==='AmazonCloudWatch')return [cloud('aws','logs','CloudWatch · 标准日志写入',prices('USE1-DataProcessing-Bytes','GB'),'USD',{note:'弗吉尼亚北部，每 GB，不含存储和分析'})]
      if(source==='transcribe')return [cloud('aws','asr','Transcribe · 流式语音',prices('USE1-StreamingAudio','second').map(v=>v*60),'USD',{note:'弗吉尼亚北部，秒价折算至分钟，按计费时长输入'})]
      if(source==='AmazonSES')return [cloud('aws','email','SES · 外发邮件',prices('USE1-Recipients','Count').map(v=>v*1000),'USD',{note:'弗吉尼亚北部，每千收件人次，未含附件流量'})]
      if(source==='AWSQueueService')return [cloud('aws','queue','SQS · 标准队列',prices('Requests-RBP','Requests',[1e11,2e11]).map(v=>v*1e6),'USD',{steps:[1e5,2e5],note:'弗吉尼亚北部，每百万计费请求，未减共享免费量'})]
      if(source==='AmazonRoute53')return [
        cloud('aws','zones','Route 53 · 托管区域',prices('HostedZone','HostedZone',[25]),'USD',{steps:[25],note:'按每月托管区域数计，查询另计'}),
        cloud('aws','dns','Route 53 · 标准查询',prices('DNS-Queries','Queries',[1e9]).map(v=>v*1e6),'USD',{steps:[1000],note:'每百万次标准 DNS 查询，不含特殊路由'})]
      if (source==='AmazonCloudFront') {
        const steps=[10240,51200,153600,512000,1048576,5242880]
        return [cloud('aws','cdn','CloudFront · 美国',prices('US-DataTransfer-Out-Bytes','GB',steps),'USD',
          {steps,note:'按量阶梯价，未抵扣免费额，HTTPS 请求另计'})]
      }
      if (source==='AmazonApiGateway') {
        return [cloud('aws','gw','HTTP API · 弗吉尼亚北部',prices('USE1-ApiGatewayHttpRequest','Requests',[300000000]).map(n=>n*1e6),'USD',
          {steps:[300],requests:true,note:'每百万计费请求，额外传输费用另计'})]
      }
      if (source==='AmazonElastiCache') {
        return [cloud('aws','redis','ElastiCache Redis · 弗吉尼亚北部',[prices('NodeUsage:cache.t4g.micro','Hrs',[],'Redis')[0]*730],'USD',
          {note:'cache.t4g.micro 单节点 730 小时，另核对容量、副本和互通'})]
      }
      const acl=prices('USE1-WebACLV2','Month')[0]
      const rule=prices('USE1-RuleV2','Month')[0]
      const million=prices('USE1-RequestV2-Tier0','Request')[0]*1e6
      return [cloud('aws','waf','WAF v2 · 弗吉尼亚北部',[acl+rule*5],'USD',
        {million,note:'1 个区域 ACL ($'+acl+') + 5 条规则 (每条 $'+rule+')，另按每百万请求 $'+million+'，不含托管规则组'})]
    }
    case 'txvm': {
      const table = requireMatch(t.match(/中国内地地域的套餐[\s\S]{1,1200}?通用型 2 2 60 .{1,400}/))[0]
      return [cloud('tencent','compute','轻量应用服务器 · 内地通用型',[
        get(table,/2 4 90 6 800 ([\d.]+)/), get(table,/4 8 180 12 2000 ([\d.]+)/),get(table,/8 16 270 18 3500 ([\d.]+)/)
      ],'CNY',{note:'含系统盘和主机流量包，不含独立 CDN，需核对套餐配额'})]
    }
    case 'hw2': {
      requireMatch(t.includes('仅为实例规格参考价') && t.includes('"unit":"/月"'))
      return [cloud('huawei','compute','鲲鹏 ECS kC2 · 国内站 ARM', ['large','xlarge','2xlarge'].map((size,i) => {
        const row = requireMatch(t.split('"value":"kc2.'+size+'.2（'+cores[i]+'核 | '+cores[i]*2+'G）"')[1])
        return get(row.slice(0,95),/"currency":"¥","current":([\d.]+),/)
      }),'CNY',{note:'官网实例规格参考价，需核对可售地域及 ARM 兼容性'})]
    }
    case 'bcc': {
      const annual = get(t,/云服务器经济型 e1 .{1,90}?规格 2核4G 系统盘 40G 带宽 1M 时长 1年 ￥ [\d.]+ ￥ ([\d.]+) 立即购买/)
      return [cloud('baidu','compute','BCC e1 · 国内站年付标价',[annual/12],'CNY',{note:`参考原价 ¥${annual}/年，不含首购优惠。仅有 2 核 4G`})]
    }
    case 'aws': {
      const table = requireMatch(t.match(/Bundles with public IPv4 address .{1,1400}?Compute Optimized .{1,600}/))[0]
      return [
        cloud('aws','compute','Lightsail Compute Optimized · Linux IPv4',cores.map(n =>
          get(table,new RegExp('([0-9.]+) USD/mo '+n*2+' GB Memory '+n+' vCPUs '+n*80+' GB SSD'))),'USD'),
        cloud('aws','disk','Lightsail · 附加 SSD',[get(t,/Block storage starts at 8 GB and costs \$([\d.]+) USD per/)],'USD',{note:'附加块存储，单盘 8 GB 起，不含套餐内磁盘'}),
        cloud('aws','backup','Lightsail · 快照',[get(t,/snapshots \(manual and automatic\).{1,180}?\$([\d.]+) USD GB\/mo/)],'USD',{note:'按快照实际占用 GB 月计费'}),
        cloud('aws','lb','Lightsail 负载均衡',[get(t,/Lightsail load balancers are one simple price per month\. \$([\d.]+) USD\/mo/)],'USD'),
        cloud('aws','db','Lightsail DB · 4G 标准 / 8G、16G 高可用',[
          get(t,/\$([\d.]+) Standard plan USD\/mo \$[\d.]+ High availability plan USD\/mo 4 GB Memory/),
          ...[8,16].map(g=>get(t,new RegExp('([0-9.]+) High availability plan USD/mo '+g+' GB Memory')))
        ],'USD')
      ]
    }
    case 'do': return [cloud('digitalocean','compute','Basic Droplet · 常规共享 CPU',cores.map(n =>
      get(t,new RegExp(n*2+' GiB '+n+' vCPUs [0-9,]+ GiB '+n*40+' GiB [$][0-9.]+ [$] ([0-9.]+)'))),'USD')]
    case 'doLB': return [cloud('digitalocean','lb','Regional LB · 1 节点起',[get(t,/Regional pricing starts at \$([\d.]+) per month/)],'USD')]
    case 'doSpaces': return [cloud('digitalocean','storage','Spaces · 含 250 GiB',[get(t,/250 GiB storage 1 TiB outbound transfer \$([\d.]+)\/GiB additional storage/)],'USD',{base:get(t,/\$([\d.]+) per month Start with one bucket/),free:250})]
    case 'azure2': {
      const items = JSON.parse(raw).Items
      return [cloud('azure','compute','Standard Fsv2 · 美国东部 Linux',cores.map(n=>{
        const matches = items.filter(x => x.armRegionName==='eastus' && x.productName==='Virtual Machines FSv2 Series' && x.skuName==='F'+n+'s v2' && x.armSkuName==='Standard_F'+n+'s_v2' && x.type==='Consumption' && x.currencyCode==='USD' && x.unitOfMeasure==='1 Hour')
        requireMatch(matches.length===1)
        return rate(matches[0].retailPrice)*730
      }),'USD',{note:'按需 730 小时，不含磁盘和带宽'})]
    }
    case 'azureBlob': {
      const rows = JSON.parse(raw).Items.filter(x=>x.armRegionName==='eastus' && x.currencyCode==='USD' && x.meterName==='Hot LRS Data Stored' && x.unitOfMeasure==='1 GB/Month').sort((a,b)=>a.tierMinimumUnits-b.tierMinimumUnits)
      requireMatch(rows.map(r=>r.tierMinimumUnits).join() === '0,51200,512000')
      return [cloud('azure','storage','Blob Hot LRS · 美国东部',rows.map(x=>x.retailPrice),'USD',{steps:[51200,512000]})]
    }
    case 's3': {
      const data = JSON.parse(raw)
      const item = Object.values(data.products).find(p=>p.attributes.regionCode==='us-east-1' && p.attributes.volumeType==='Standard' && p.attributes.usagetype==='TimedStorage-ByteHrs')
      const rows = Object.values(Object.values(data.terms.OnDemand[item.sku])[0].priceDimensions).sort((a,b)=>a.beginRange-b.beginRange)
      requireMatch(rows.every(x=>x.unit==='GB-Mo') && rows.map(x=>x.beginRange).join()==='0,51200,512000')
      const vector=(type,unit)=>{
        const p=requireMatch(Object.values(data.products).find(v=>v.attributes.regionCode==='us-east-1'&&v.attributes.usagetype==='Vectors-'+type))
        const prices=Object.values(Object.values(data.terms.OnDemand[p.sku])[0].priceDimensions)
        requireMatch(prices.length===1&&prices[0].unit===unit&&prices[0].beginRange==='0'&&prices[0].endRange==='Inf')
        return rate(prices[0].pricePerUnit.USD)
      }
      const storage=vector('TimedStorage-ByteHrs','GB-Mo'),write=vector('Put-Bytes','GB')
      const query=vector('Request-Tier3','Requests'),scan=vector('Query-ProcessedBytes-Tier1','GB')
      return [cloud('aws','storage','S3 Standard · 弗吉尼亚北部',rows.map(x=>x.pricePerUnit.USD),'USD',{steps:[51200,512000]}),
        cloud('aws','vector','S3 Vectors · 弗吉尼亚北部',[storage+0.1*write+10000*(query+0.4*scan)],'USD',
          {note:'试点假设，每月存储 1 GB，写入 0.1 GB，1 万次查询，每次首档处理 0.4 GB（≤10 万向量）。不含嵌入、全文索引与超额返回'})]
    }
    case 'oci': {
      const parts = JSON.parse(raw).items
      const part = id => parts.find(x=>x.partNumber===id).currencyCodeLocalizations.find(x=>x.currencyCode==='USD').prices.filter(x=>x.model==='PAY_AS_YOU_GO')
      const cpu = rate(part('B97384')[0].value), mem = rate(part('B97385')[0].value)
      const storage = part('B91628').find(x=>x.rangeMin===10)
      return [cloud('oci','compute','OCI Standard E5 Flex · 公共价',hourly(cpu/2,mem),'USD',{note:'1 OCPU 折 2 vCPU，730 小时'}),
        cloud('oci','storage','OCI Object Storage',[storage.value],'USD',{free:10})]
    }
    case 'aliOSS': return [cloud('aliyun','storage','OSS LRS · 杭州国际站',[get(t,/China\(Hangzhou\) .{0,360}?Standard Storage\(LRS\) 0~5GB Free Standard Storage\(LRS\) >5GB USD ([\d.]+)/)],'USD',{free:5,note:'国际站价格，国内账户需替换为本账户报价'})]
    case 'volctos': return [cloud('volc','storage','TOS 标准存储 · 官方文章参考',[get(t,/当前TOS标准存储的价格是([\d.]+)元\/GB\/月/)],'CNY',{reference:true})]
    case 'dbtx': {
      const table = requireMatch(t.match(/计算节点规格 广州、上海、北京、南京、成都、重庆 .{1,1500}/))[0]
      return [cloud('tencent','db','TDSQL-C 通用节点 · 广州等',cores.map(n=>get(table,new RegExp(n+'核'+2*n+'GB [0-9.]+ ([0-9.]+)'))),'CNY',{note:'仅计算节点，数据库存储另计'})]
    }
    case 'txcdn':
    case 'alicdn': {
      const ali = source==='alicdn'
      const entries = ali ? ['0GB-10TB（含）','10TB-50TB（含）','50TB-100TB（含）','100TB-1PB（含）','大于 1PB'] : ['0TB - 2TB（不含）','2TB - 10TB（不含）','10TB - 50TB（不含）','50TB - 100TB（不含）','≥ 100TB']
      return [cloud(ali?'aliyun':'tencent','cdn','中国内地 CDN · 月阶梯累进',entries.map(k=>get(t,new RegExp(k+' ([0-9.]+)'))),'CNY',{steps:(ali?[10,50,100,1024]:[2,10,50,100]).map(x=>x*1024)})]
    }
    case 'gpr': return [cloud('gcp','compute','Cloud Run · Iowa 实例计费',hourly(get(t,/CPU \(per vCPU-second\) \$([\d.]+)/),get(t,/Memory \(per GiB-second\) \$([\d.]+)/)).map(x=>x*3600),'USD',{note:'持续运行 730 小时，不计免费额'})]
    case 'gstorage': return [cloud('gcp','storage','GCS Standard · Iowa',[get(t,/Standard storage Nearline storage Coldline storage Archive storage Rapid Cache storage \$([\d.]+) \/ 1 gibibyte hour/)*730],'USD',{note:'每 GiB 按 730 小时'})]
    case 'ali': return [
      ...['qwen-flash','qwen3.5-flash','qwen3.5-plus','qwen3.6-plus'].map(sku=>{
        const max=sku==='qwen3.6-plus'?256:128
        const section=t.split(sku+' 当前能力等同于 ')[1]?.slice(0,180)||''
        return model('通义千问',sku,...matchPair(section,new RegExp('0<Token≤'+max+'K ([0-9.]+) 元 ([0-9.]+) 元')),'CNY','北京 · 基础输入 ≤'+max+'K')
      }),model('通义千问','qwen-plus',...matchPair(t,/qwen-plus 当前能力等同于 .{1,75}?0<Token≤128K ([\d.]+) 元 ([\d.]+) 元/),'CNY','北京 · 非思考 · 输入 ≤128K')]
    case 'txhy': return ['Hy4 flash','Hy4'].map(name=>model('腾讯混元',name,...matchPair(t,new RegExp(name+' - ([0-9.]+) 元/百万tokens ([0-9.]+) 元/百万tokens')),'CNY','广州'))
    case 'baiduai': return [model('百度千帆','ERNIE-5.5-Flash-Preview',...matchPair(t,/ERNIE-5.5-Flash-Preview .{1,130}?输入 （元\/百万tokens） 8:00-22:00 ｜ ¥([\d.]+) .{1,70}?输出 （元\/百万tokens） 8:00-22:00 ｜ ¥([\d.]+)/),'CNY','08:00–22:00')]
    case 'kimi': return ['kimi-k2.6','kimi-k2.7-code'].map(name=>model('Kimi',name,...matchPair(raw,new RegExp(name+'[^¥]{1,8}¥([0-9.]+) / MTok[^¥]{1,8}¥([0-9.]+) / MTok'))))
    case 'glm': return ['GLM-5.4','GLM-5.3-Flash'].map(name=>model('智谱',name,...matchPair(t,new RegExp(name+' 1M ([0-9.]+) ([0-9.]+) 限时免费'))))
    case 'ds': {
      requireMatch(t.includes('MODEL deepseek-flash (1) deepseek-v4-pro'))
      const input = matchPair(t,/CACHE MISS\) OFF-PEAK .{1,35}? PEAK \$([\d.]+) \$([\d.]+)/)
      const output = matchPair(t,/1M OUTPUT TOKENS OFF-PEAK .{1,35}? PEAK \$([\d.]+) \$([\d.]+)/)
      return ['deepseek-flash','deepseek-v4-pro'].map((name,i)=>model('DeepSeek',name,input[i],output[i],'USD','高峰 · 未命中缓存'))
    }
    case 'models': {
      const data = JSON.parse(raw)
      const rows = Object.entries(indexed).flatMap(([id,[provider,...skus]]) => {
        const eligible=Object.values(data[id]?.models||{}).filter(m=>
          m.status!=='deprecated' && m.cost?.input>0 && m.cost?.output>0 && m.modalities?.output?.includes('text')
          && !/guard|embedding|rerank|audio|transcri|tts|image|realtime|healthcare/i.test(m.id)
          && m.id.length+provider.length<109 && !skus.includes(m.id))
          .sort((a,b)=>String(b.release_date).localeCompare(String(a.release_date))||a.id.localeCompare(b.id))
        return [...skus,...eligible.slice(0,5).map(m=>m.id)].flatMap(sku=>{
        const m = data[id]?.models?.[sku]
        if (!m?.cost?.input || !m.cost.output || m.status==='deprecated') return []
        return [{...model(provider,sku,m.cost.input,m.cost.output,'USD','Models.dev 汇总 · 基础档'),index:true}]
        })
      })
      requireMatch(rows.length>=35)
      return rows
    }
    default: throw new Error('未登记的数据源')
  }
}

// Point-in-time observations where the public page cannot be read reliably by Node.
export const reviewed = {
  gpr:[cloud('gcp','compute','Cloud Run · Iowa 实例计费',hourly(0.000018*3600,0.000002*3600),'USD',{note:'持续运行 730 小时，未抵扣免费额'})],
  gstorage:[cloud('gcp','storage','GCS Standard · Iowa',[0.000027397*730],'USD',{note:'每 GiB 按 730 小时'})],
  cos:[cloud('tencent','storage','COS 标准存储 · 公有云默认价',[0.118],'CNY',{note:'请按实际地域核对'})],
}
