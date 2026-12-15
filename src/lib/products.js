import {money} from './investment.js'
import {sizes} from './market.js'

const features={
  aliyun:{
    compute:'ECI 按容器资源秒计，适合有镜像的弹性任务。长驻服务按 730 小时核算，另核持久卷。',
    db:'RDS MySQL 以平均 RCU 与存储估算。基础系列单节点，主备需求须另核。',
    storage:'OSS 本地冗余只计标准容量。异地容灾需另核复制和第二份存储。',
    gw:'Serverless 网关含固定费和小时请求阶梯。突发流量需按小时重算。',
    lb:'ALB 基础版按实例与消耗计费，需验证连接速率和吞吐量。',
    redis:'Tair KV 按容量和读写计量，读多写少与频繁写入的成本不同。',
    vector:'DashVector 按实例小时，需压测向量维数、并发和召回率。',
    waf:'按量防护要核对小时峰值和域名数，波峰请求会改变用量费。',
    cdn:'按内地流量累进。跨境站需重新选加速区，单独核对回源成本。'
  },
  tencent:{
    compute:'轻量主机按套餐包月。含盘和主机流量，先核实与托管服务的内网互通。',
    db:'TDSQL-C 按计算节点估算，另核存储容量和只读节点。',
    storage:'COS 标准型适合常读对象，冷数据需对比取回费和访问频次。',
    gw:'云原生网关按节点包月。此处按双节点，需核对峰值吞吐与出口带宽。',
    lb:'CLB 月费仅覆盖基础实例。容量单位和公网另计。',
    redis:'按主副本预留内存，需核对热点数据大小与连接数。',
    vector:'VectorDB 按内存、磁盘和节点计费。六节点示例需按实际数据量校准。',
    waf:'SaaS WAF 按包月套餐，核对防护域名、扩展 QPS 和超量。',
    cdn:'月流量累进，独立加速费用与轻量主机流量包分开。'
  },
  huawei:{
    compute:'鲲鹏为 ARM 架构。购买前用实际镜像、驱动和依赖做兼容测试。',
    storage:'OBS 单可用区示例仅含容量，跨区冗余需另选规格。',
    db:'通用主备示例包含备用实例，需按云盘类型补充存储价。',
    redis:'DCS 示例按 8 GB 主备配置，比较前统一可用内存和副本数。',
    gw:'APIG 专业版按实例时长计，先核实吞吐要求能否使用低档。',
    cdn:'按月流量阶梯累进，核对流量包抵扣和实际加速区域。'
  },
  volc:{
    compute:'VCI 按容器资源时长计费。需核实集群管理与持续运行开销。',
    redis:'按节点内存计费。分片模式及额外带宽会改变费用。',
    storage:'TOS 按 GiB 计价，标准与多可用区单价不同，核对跨区复制。'
  },
  baidu:{
    compute:'BCC e1 按年付原价摊月。仅核到入门规格，不推算大规格单价。',
    storage:'BOS 普通标准型按 30 天计量。多可用区单独核价。',
    cdn:'中国内地流量按十进制阶梯，需核实境外流量占比。',
    lb:'应用型 BLB 按实例和 CU 计费，需按连接、带宽和请求复核。'
  }
}
const candidates={
  huawei:{lb:['共享型 ELB','https://support.huaweicloud.com/price-elb/elb_billing_0004.html','按购买时长计费，核实性能和带宽。']},
  volc:{db:['RDS for MySQL','https://docs.volcengine.com/docs/rds-for-mysql/charge-items-and-price?lang=zh','先确认系列、节点与备份容量。']},
  baidu:{db:['RDS for MySQL','https://cloud.baidu.com/product/mysql.html','确认实例类型、存储及备份费用。'],redis:['SCS Redis 标准版','https://cloud.baidu.com/doc/SCS/s/vjxvpqv8d','单分片，核对带宽和连接数。'],gw:['API 网关','https://cloud.baidu.com/doc/APIGW/s/Zjx2ls63a','公测规则不作正式生产报价。']}
}
export function product(v,line,mode){
  const {id,quote:q}=line
  const alt=candidates[v.key]?.[id]
  const tier=['economy','balanced','growth'].indexOf(mode)
  const sku=line.manual?'自填合同单价':q?.sku||alt?.[0]||line.name
  const spec=id==='compute'&&q&&!line.manual?' · '+sizes[tier]:''
  const detail=id==='compute'&&q&&v.key==='tencent'?['90 GB 盘 / 800 GB 流量','180 GB 盘 / 2000 GB 流量','270 GB 盘 / 3500 GB 流量'][tier]:''
  const feature=line.manual?'请核实合同有效期与计费单位。':q?(features[v.key]?.[id]||q.note):alt?.[2]
  return {name:sku+spec,detail,feature:feature||(q?'按所列规格核算，请确认地域与套餐包含项。':'未匹配公开规格，需向供应商询价。'),url:!q&&!line.manual&&alt?.[1]}
}
export function splitBill(v){
  const lines=v.bill?.lines||[]
  const shared=lines.filter(l=>l.id.startsWith('ai-'))
  const cloud=lines.filter(l=>!shared.includes(l)&&!l.id.startsWith('custom-'))
  const sum=arr=>money(arr.reduce((s,l)=>s+(l.amount??0),0))
  const custom=lines.filter(l=>l.id.startsWith('custom-'))
  return {cloud,shared,custom,cloudFee:sum(cloud),modelFee:sum(shared),other:sum(custom),covered:lines.filter(l=>!l.missing).length,count:lines.length}
}
export function comparisonSet(ranked,picked,primary){
  if(picked?.length)return picked.map(k=>ranked.find(v=>v.key===k)).filter(Boolean)
  const top=ranked.slice(0,3)
  const active=ranked.find(v=>v.key===primary)
  if(active&&!top.includes(active))top.splice(2,1,active)
  return top
}

// Compare a single, identifiable cost driver. Missing rows never imply savings.
export function procurement(options,vendor,mode){
  const v=options.find(x=>x.key===vendor)
  if(!v?.bill)return ''
  const b=splitBill(v)
  const notes=[]
  if(v.marketWarning)notes.push(v.marketWarning)
  if(options.some(x=>x.marketWarning))notes.push('不同区域的价格不可直接比价，需在目标地域复核同一配置。')
  const main=[...b.cloud].filter(l=>!l.missing&&l.amount>0).sort((a,b)=>b.amount-a.amount)[0]
  if(v.partial){
    const complete=options.find(x=>!x.partial)
    notes.push(v.name+' 尚缺 '+v.bill.missing.length+' 项价格。'+(complete?'可先核对'+complete.name+'的完整清单，再补齐相同范围。':'先补齐缺项，再比较总价和回收期。'))
  }
  if(b.modelFee>0&&b.modelFee>=b.cloudFee&&b.modelFee>=b.other)
    notes.push('共用模型占已计月费约 '+Math.round(b.modelFee/v.monthly*100)+'%。更换主云不会改变此项，先用同一批业务样本验证模型质量与调用成本。')
  if(main){
    const p=product(v,main,mode)
    notes.push('已计云产品中，'+p.name+' 占比最高，约占 '+Math.round(main.amount/b.cloudFee*100)+'%。'+p.feature)
    const match=options.filter(x=>x!==v).map(x=>({x,l:x.bill.lines.find(l=>l.id===main.id&&!l.missing&&l.amount!=null)})).find(({l})=>l)
    if(match){
      const alt=product(match.x,match.l,mode)
      notes.push('对照 '+match.x.name+' 的 '+alt.name+'。'+alt.feature)
    }
  }else if(!b.shared.length&&!b.cloud.length)notes.push('未单列标准云服务。请核实现有环境能否承载新增负载，再向集成商询价。')
  return notes.join('')
}
