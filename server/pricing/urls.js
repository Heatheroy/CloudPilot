export const urls = {
  "plusClaude": "https://docs.anthropic.com/en/docs/about-claude/pricing",
  "plusgASR": "https://cloud.google.com/speech-to-text/pricing",
  "plusgLogs": "https://cloud.google.com/stackdriver/pricing",
  "plusgDNS": "https://cloud.google.com/dns/pricing",
  "eci": "https://help.aliyun.com/zh/eci/product-overview/elastic-container-instances",
  "txvm": "https://cloud.tencent.com/document/product/1207/73452",
  "txcdn": "https://cloud.tencent.com/document/product/228/2949",
  "alicdn": "https://help.aliyun.com/zh/cdn/product-overview/billing-rules-of-basic-services/",
  "hw2": "https://www.huaweicloud.com/product/ecs.html",
  "vcip": "https://docs.volcengine.com/docs/vke/pay-as-you-go-13?lang=zh",
  "bcc": "https://cloud.baidu.com/product/bcc",
  "aws": "https://aws.amazon.com/lightsail/pricing/",
  "s3": "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonS3/current/us-east-1/index.json",
  "azure2": "https://prices.azure.com/api/retail/prices?$filter=armRegionName%20eq%20%27eastus%27%20and%20productName%20eq%20%27Virtual%20Machines%20FSv2%20Series%27%20and%20priceType%20eq%20%27Consumption%27",
  "azureBlob": "https://prices.azure.com/api/retail/prices?$filter=armRegionName%20eq%20%27eastus%27%20and%20productName%20eq%20%27General%20Block%20Blob%20v2%27%20and%20meterName%20eq%20%27Hot%20LRS%20Data%20Stored%27",
  "do": "https://www.digitalocean.com/pricing/droplets",
  "doSpaces": "https://www.digitalocean.com/pricing/spaces-object-storage",
  "doLB": "https://www.digitalocean.com/pricing/load-balancers",
  "oci": "https://apexapps.oracle.com/pls/apex/cetools/api/v1/products/?currencyCode=USD",
  "dbtx": "https://cloud.tencent.com/document/product/1003/73002",
  "txhy": "https://cloud.tencent.com/act/pro/tokenplan",
  "baiduai": "https://cloud.baidu.com/product-s/qianfan_home?track=developer-article",
  "ali": "https://help.aliyun.com/zh/model-studio/model-pricing",
  "kimi": "https://platform.kimi.com/docs/pricing/chat",
  "glm": "https://docs.bigmodel.cn/cn/guide/start/pricing",
  "ds": "https://api-docs.deepseek.com/quick_start/pricing",
  "models": "https://models.dev/api.json",
  "fx": "https://api.frankfurter.dev/v1/latest?base=USD&symbols=CNY",
  "gpr": "https://cloud.google.com/run/pricing",
  "gstorage": "https://cloud.google.com/storage/pricing",
}
urls.cos = 'https://buy.cloud.tencent.com/price/cos'
urls.txlb = 'https://cloud.tencent.com/document/product/214/8848'
urls.txgw = 'https://cloud.tencent.com/document/product/1364/77639'
urls.txwaf = 'https://cloud.tencent.com/document/product/627/11730'
for (const service of ['AmazonApiGateway','AmazonCloudFront','AmazonElastiCache','awswaf']) {
  const region = service==='AmazonCloudFront'?'':'us-east-1/'
  urls[service]='https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/'+service+'/current/'+region+'index.json'
}
Object.assign(urls,{
  "lin": "https://api.linode.com/v4/linode/types",
  "vultr": "https://api.vultr.com/v2/plans",
  "asrtx": "https://cloud.tencent.com/document/product/1093/35686",
  "logtx": "https://cloud.tencent.com/document/product/614/45803",
  "smstx": "https://cloud.tencent.com/document/product/382/36132",
  "alidns": "https://help.aliyun.com/zh/dns/pubz-product-billing",
  "alilog": "https://help.aliyun.com/zh/sls/billing-per-amount-of-data-written",
  "doDB": "https://www.digitalocean.com/pricing/managed-databases",
  "linLB": "https://api.linode.com/v4/nodebalancers/types",
  "linDisk": "https://api.linode.com/v4/volumes/types",
  "linDB": "https://api.linode.com/v4/databases/types",
  "AmazonCloudWatch": "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonCloudWatch/current/us-east-1/index.json",
  "AmazonRoute53": "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonRoute53/current/index.json",
  "AWSQueueService": "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AWSQueueService/current/us-east-1/index.json",
  "transcribe": "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/transcribe/current/us-east-1/index.json",
  "AmazonSES": "https://pricing.us-east-1.amazonaws.com/offers/v1.0/aws/AmazonSES/current/us-east-1/index.json"
})
urls.txvector='https://cloud.tencent.com/document/product/1709/103016'

Object.assign(urls,{
  "plusdb": "https://help.aliyun.com/zh/rds/apsaradb-rds-for-mysql/rds-mysql-serverless",
  "pluslb": "https://help.aliyun.com/zh/slb/application-load-balancer/alb-billing-rules",
  "plusgw": "https://help.aliyun.com/zh/api-gateway/serverless-billing-overview",
  "plusredis": "https://help.aliyun.com/zh/redis/product-overview/billing-for-tair-serverless-kv",
  "pluswaf": "https://help.aliyun.com/zh/waf/web-application-firewall-3-0/product-overview/billing-description-v3/",
  "plusagent": "https://help.aliyun.com/zh/waf/web-application-firewall-3-0/product-overview/agentic-waf-billing-instructions",
  "plusasr": "https://help.aliyun.com/zh/isi/getting-started/billing-10",
  "plusqueue": "https://help.aliyun.com/zh/mns/product-overview/billing-overview",
  "plussms": "https://help.aliyun.com/zh/sms/notice-on-price-adjustment-for-domestic-sms-services-2604",
  "plusemail": "https://help.aliyun.com/zh/direct-mail/billing-methods",
  "plusvector": "https://help.aliyun.com/zh/document_detail/2510232.html",
  "plustxmail": "https://cloud.tencent.com/document/product/1288/47930",
  "plusalids": "https://help.aliyun.com/zh/ecs/block-storage-devices",
  "plusalibk": "https://help.aliyun.com/zh/ecs/snapshots-1",
  "plustxcache": "https://buy.cloud.tencent.com/price/redis/overview?lang=jp",
  "plustxqueue": "https://cloud.tencent.com/document/product/1496/72345",
  "plusggw": "https://cloud.google.com/api-gateway/pricing",
  "plusgcloud": "https://cloud.google.com/load-balancing/pricing",
  "plusvultrdb": "https://docs.vultr.com/product-overviews/load-balancer"
})

// China price cards
Object.assign(urls,{
  "plusCNoss": "https://help.aliyun.com/zh/oss/storage-fees",
  "plusCNtos": "https://www.volcengine.com/pricing?product=TOS&tab=1",
  "plusCNbos": "https://cloud.baidu.com/product-price/bos.html",
  "plusCNobs": "https://support.huaweicloud.com/price-obs/obs_42_0031.html",
  "plusCNbcdn": "https://cloud.baidu.com/product-price/cdn.html",
  "plusCNhcdn": "https://support.huaweicloud.com/price-cdn/cdn_01_0158.html",
  "plusCNhdb": "https://support.huaweicloud.com/price-rds-mysql/price-rds-mysql-pdf.pdf#page=15",
  "plusCNhgw": "https://support.huaweicloud.com/price-apig/price-apig-pdf.pdf#page=14",
  "plusCNhr": "https://support.huaweicloud.com/price-dcs/dcs_04_0005.html",
  "plusCNvr": "https://docs.volcengine.com/docs/cache/billing-item-price?lang=zh",
  "plusCNblb": "https://cloud.baidu.com/doc/BLB/s/Wkwn5lral",
  "plusCNdoubao": "https://docs.volcengine.com/docs/ark/model-pricing?lang=zh&redirect=1",
  "plusCNlts": "https://support.huaweicloud.com/helppanel-lts/lts_help_0004.html",
  "plusCNtls": "https://docs.volcengine.com/docs/torch-log-service/billingexamplesbasedonpay-by-feature-mode?lang=zh",
  "plusCNbls": "https://cloud.baidu.com/product-price/bls.html"
})
