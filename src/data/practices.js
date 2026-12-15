// Each entry is a short editorial synopsis of the linked vendor publication.
// The experiment and metric are suggestions for this tool, not reported results.
export const reviewedOn='2026-12-14'
export const practices=[
 ['goodme','古茗','零售电商','阿里云','连锁门店如何承接大促订单','大促 订单 消息队列 日志','门店促销时，订单和营销请求同时增长。古茗用 RocketMQ 配合微服务治理、日志和链路监控，定位跨服务的瓶颈。','在一个门店回放峰值订单，检查重复消费和失败重试。','订单成功率、队列积压时间','https://www.aliyun.com/customer-stories/retail-2026-goodme'],
 ['siemens','西门子能源','制造业','AWS','把分散的生产设备接入统一平台','设备 工厂 采集 工业物联网','Connected Factory 使用 AWS IoT 把不同工厂的设备接入统一平台，减少人工采集，便于维护团队查看设备状态。','先接一条产线，只上传已批准的统计值，保留现场断网缓冲。','采集完整率、人工抄表工时','https://aws.amazon.com/solutions/case-studies/siemens-energy-video-case-study/'],
 ['ksn','KSN Education','教育科技','Google Cloud','支持学生用语音追问的 AI 导师','语音 口语 问答 无服务器','学习平台把 Gemini 与语音识别、语音合成组合起来，让学生通过说话和共享屏幕参与辅导。平台采用无服务器架构。','选一节课程，比较文字和语音两种入口的完成率与单次费用。','首句延迟、每次练习成本','https://cloud.google.com/customers/ksneducation'],
 ['klarna','Klarna','金融科技','OpenAI','将售后咨询分流到多语言助手','客服 售后 退货 电商','Klarna 在购物和支付服务中引入 AI 助手，处理跨语言咨询、退货和退款相关问题。','先开放订单状态查询，复杂退款交给人工确认。','首次解决率、转人工率','https://openai.com/index/klarna/'],
 ['shuyun','数云','零售电商','阿里云','在促销窗口按需扩展数据库','电商 大促 数据库 扩容','营销系统在大促前需要快速调整数据库资源。数云使用 PolarDB 的节点扩展能力，应对短时高并发。','用脱敏订单压测读写分离，演练活动结束后的缩容。','扩容用时、峰值查询延迟','https://help.aliyun.com/zh/polardb/polardb-for-mysql/new-retail-shuyun'],
 ['jung','永恒力 Jungheinrich','制造业','AWS','在工厂边缘统一设备接入','设备 边缘 数据 工业','企业用 Shop Floor Connectivity 与 IoT Greengrass 统一机器连接，在工业边缘部署软件，改善采集数据质量。','为两类设备统一字段与时间戳，先在本地做校验。','新增设备接入时间、无效数据率','https://aws.amazon.com/solutions/case-studies/jungheinrich-case-study/'],
 ['jzx','精准学','教育科技','阿里云','把 AI 答题扩展为分步教学','学习 答疑 辅导 教育','精准学把模型能力融入查题、定位薄弱点和学习辅导，让教学助手能够持续跟进学习过程。','用一批教研员审定的题目，比较直接给答案与分步提示。','独立解题率、教师纠错率','https://www.aliyun.com/customer-stories/education-2025-91jzx'],
 ['lumeris','Lumeris','企业服务','AWS','员工自助查询内部制度','内部 知识库 文档 检索 问答','Lumeris 通过 Amazon Kendra 索引人力资源文档，将检索结果交给 Bedrock 生成员工问题的回答。','从公开的员工手册开始，抽查答案引用和越权访问。','引用准确率、人工答疑时间','https://aws.amazon.com/solutions/case-studies/lumeris-bedrock/'],
 ['central','Central Retail','零售电商','Google Cloud','用图片检索匹配商品目录','商品 推荐 搜索 图片','零售团队利用 Vertex AI Search for retail，把顾客上传的图片与商品库匹配，并用生成式 AI 辅助制作商品描述。','只在一个品类中试用相似商品检索，抽样核对匹配错误。','前五项命中率、商品上架时间','https://cloud.google.com/customers/central-group'],
 ['arneg','Arneg','制造业','AWS','用设备历史数据提前安排维护','设备 检修 预测 运维','商用制冷设备制造商用物联网数据和预测模型探索预防性维护。原文记录了当时的技术选型，采购时需重核可用服务。','拿历史工单做离线回测，让现场工程师复核预警。','误报率、停机时长','https://aws.amazon.com/cn/solutions/case-studies/arneg/'],
 ['prep','Prep Edu','教育科技','Google Cloud','多地区课程媒体分发','视频 课程 存储 分发','语言学习平台把课程媒体处理和分发放在 Google Cloud 上，以便不同市场复用同一条内容交付流程。','在一个新增地区比较缓存策略，核对传输和存储费用。','首帧时间、每课时流量成本','https://cloud.google.com/customers/prepedu'],
 ['yahoo','Yahoo Taiwan EC','零售电商','AWS','为限时抢购拆分数据负载','零售 抢购 数据库 搜索','平台采用 RDS 与 DynamoDB 应对促销活动，并把索引及分析交给 OpenSearch。','把商品搜索从订单写入拆开，复现活动期间两者同时增长的情形。','搜索延迟、订单超时率','https://aws.amazon.com/solutions/case-studies/yahoo-ec/'],
 ['doordash','DoorDash','企业服务','AWS','用生成式 AI 支持自助服务','客服 工单 自助服务','DoorDash 与 AWS 合作，结合 Bedrock、Amazon Connect 和 Claude 优化面向配送人员的自助支持。','选一类重复问题测试，保留随时转接人工的路径。','重复咨询率、每单支持费用','https://aws.amazon.com/solutions/case-studies/doordash-bedrock-case-study/'],
 ['axcx','安心财险','金融科技','腾讯云','新业务上线时如何规划机房资源','保险 容量 数据中心 合规','安心财险的历史案例介绍了在筹备期用金融云部署业务系统，降低自建机房的交付压力。','先梳理拟迁移系统的数据分类和验收范围，与合规负责人核对清单。','交付周期、待整改项数量','https://cloud.tencent.com/customer/axcx'],
 ['txedu','腾讯课堂','教育科技','腾讯云','直播课堂里的互动设计','课程 实时音视频 直播 教学','腾讯云的历史案例介绍了实时音视频、共享屏幕和白板等功能如何配合课堂提问与讲解。','在弱网条件下验证语音与课件能否优先传输。','卡顿率、有效互动次数','https://cloud.tencent.com/customer/txkt'],
 ['honor','荣耀 HONOR','零售电商','Google Cloud','用购买倾向预测辅助广告投放','投流 投放 广告 广告投放优化 电商','荣耀在墨西哥市场用 BigQuery 分析电商行为数据，结合 Google Analytics 和 Google Ads 构建目标受众。','在同一市场保留对照组，统一归因窗口并扣除退款后核对广告收益。','增量毛利、广告支出回报率','https://cloud.google.com/customers/honor'],
 ['wayfair','Wayfair','零售电商','OpenAI','多供应商商品目录校验与工单分流','客服 工单 选品 商品 供应商','家居电商用模型辅助检查商品目录信息，并对供应商支持请求进行分类。','选取一个品类，用人工复核记录检查属性遗漏与工单错分。','关键属性准确率、错误分流率','https://openai.com/index/wayfair/'],
 ['zalando','Zalando','零售电商','OpenAI','让顾客用日常语言描述购物需求','推荐 商品 用户 搜索 客服','Zalando 的购物助手结合顾客的自然语言需求提供商品建议。','用同一批购物需求对照关键词检索和对话导购，排除缺货商品。','可售命中率、加购率','https://openai.com/index/zalando/'],
 ['mercado','Mercado Libre','零售电商','OpenAI','多个团队复用 AI 开发平台','平台 开发 电商','Mercado Libre 构建 Verdi 平台，为开发者提供接入生成式 AI 的公共能力。','让两个业务团队共用模型接入层，分开设置权限和费用上限。','接入工时、每项任务成本','https://openai.com/index/mercado-libre/'],
 ['booking','Booking.com','企业服务','OpenAI','从旅行偏好生成筛选条件并总结评论','筛选 评论 推荐 搜索','预订平台在搜索筛选和住客评论摘要中使用生成式 AI。','对照原始评论核实摘要是否遗漏负面体验。','事实错误率、搜索完成率','https://openai.com/index/booking-com/'],
 ['indeed','Indeed','企业服务','OpenAI','结合求职者背景解释职位匹配','匹配 推荐 招聘','Indeed 为求职者提供结合个人背景和职位信息的匹配说明。','对照职位原文检查推荐理由，保留反馈入口。','理由可验证率、有效申请率','https://openai.com/index/indeed/'],
 ['morgan','Morgan Stanley','金融科技','OpenAI','用测试集检验顾问助手','问答 知识库 检索 合规','团队为内部资料问答和会议摘要设计了不同的评测任务，核对结果质量。','分开测试引用准确性与会议纪要遗漏，要求负责人签署后才能发出。','引用正确率、重要事项遗漏率','https://openai.com/index/morgan-stanley/'],
 ['duolingo','Duolingo','教育科技','OpenAI','情境对话与错题解释','语音 口语 答疑 教学','语言学习产品将模型用于角色对话与解释练习答案。','让教研团队盲评不同难度的解释，再跟踪同类题重做效果。','反馈准确率、复测通过率','https://openai.com/index/duolingo/'],
 ['canva','Canva','企业服务','OpenAI','在设计流程里起草营销文案','营销 广告 投放 投流 文案','Canva 在设计产品中提供 Magic Write 写作辅助功能。','对同一商品生成不同文案，审核事实和品牌用语后对照投放。','审稿工时、素材通过率','https://openai.com/index/canva/'],
 ['moderna','Moderna','企业服务','OpenAI','业务团队创建内部 AI 助手','企业内部 知识库 文档 办公','Moderna 向多个部门推广企业版 ChatGPT，让员工针对日常任务创建专用助手。','从非敏感文档整理开始，按部门限制资料范围并抽查结果。','员工采用率、返工工时','https://openai.com/index/moderna/'],
].map(([id,company,industry,provider,title,tags,summary,pilot,metric,url])=>({
  id,company,industry,provider,title,tags:tags.split(' '),summary,pilot,metric,url,
}))

const sectors={'制造业':/工厂|产线|制造/,'零售电商':/电商|零售|商城/,'教育科技':/教育|培训|教学/,'金融科技':/金融|银行/,'企业服务':/SaaS|企业服务/i}
export function references(req,ids=[]){
  if(ids.length)return ids.map(id=>practices.find(p=>p.id===id)).filter(Boolean)
  const text=[req.industry,req.scenario,...req.aiNeeds].join(' ')
  return practices.map(item=>{
    const score=(text.includes(item.industry)?5:sectors[item.industry]?.test(text)?3:0)
      +item.tags.filter(t=>text.includes(t)).length*2
    return {item,score}
  }).filter(x=>x.score>0).sort((a,b)=>b.score-a.score).slice(0,2).map(x=>x.item)
}
