// Unit, investment bucket and architecture layer travel together, so optional
// lines are counted once in the bill and once on each migration path.
export const extras={
  disk:['附加云盘','GB','storage','data','额外的应用数据盘，不含实例已带的磁盘。'],
  backup:['备份快照','GB','storage','data','按整月平均快照占用量估算，按恢复目标安排保留周期。'],
  logs:['日志写入','GB','security','security','请填原始日志量。索引、检索与超期保留另核价。'],
  queue:['消息队列','百万次','compute','app','缓存突发订单或事件。发送、接收和删除都可能产生计费请求。'],
  email:['外发邮件','千人次','network','infra','发送订单回执或学习通知，按收件人次计算。'],
  sms:['国内短信','万条','network','infra','按万条填写，区分包量采购和按量计费，核对签名和长短信拆分。'],
  zones:['域名托管','个','network','entry','管理域名解析。按域名或托管区域数量填，确认防护等级。'],
  dns:['DNS 查询','百万次','network','entry','标准 DNS 查询请求量。套餐已含的部分无需另加。'],
}
export const extraKeys=Object.keys(extras)
export function extraLines(quantities={}){
  return extraKeys.filter(id=>quantities[id]>0).map(id=>{
    const [name,unit,,layer,note]=extras[id]
    return {id,name,layer,qty:quantities[id],unit,formula:'每月 '+quantities[id]+' '+unit+' · '+note,icon:'Boxes'}
  })
}
