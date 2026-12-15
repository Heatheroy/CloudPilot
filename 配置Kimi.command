#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/usr/local/bin:/opt/homebrew/bin:$PATH"
umask 077
echo '将用一条虚构需求测试 Kimi，可能产生少量费用。成功后仅修改本机 .env。'
read -rs 'secret?请粘贴 Kimi API Key（不会显示），按回车确认：'
echo
print -rn -- "$secret" | node --input-type=module -e '
import fs from "node:fs"
import { createKimiAdapter } from "./server/adapters/ai/kimi.js"
const apiKey=fs.readFileSync(0,"utf8").trim()
const baseUrl="https://api.moonshot.cn/v1", model="kimi-k3.1-pro"
if(!/^[A-Za-z0-9._-]{16,}$/.test(apiKey)){console.error("密钥格式有误，未修改配置");process.exit(1)}
const ai=createKimiAdapter({apiKey,baseUrl,model})
const original=fs.readFileSync(".env","utf8")
console.log("正在验证 Kimi，请稍候…")
try{
 const result=await ai.analyze("电商企业，月活3000人，云及AI每月预算1.5万元，需要智能客服。")
 if(Number(result.budget)!==15000 || Number(result.mau)!==3000){console.error("已收到结果，但预算或月活提取不正确，未切换");process.exit(1)}
}catch(e){console.error("验证失败，未切换",e.status||e.name);process.exit(1)}
const settings={AI_PROVIDER:"kimi",KIMI_MODEL:model,KIMI_BASE_URL:baseUrl,KIMI_API_KEY:apiKey}
const updated=original.split("\n").filter(line=>!/^\s*(?:export\s+)?(?:AI_PROVIDER|KIMI_MODEL|KIMI_BASE_URL|KIMI_API_KEY)\s*=/.test(line)).join("\n").trimEnd()+"\n"+Object.entries(settings).map(([k,v])=>k+"="+v).join("\n")+"\n"
if(original!==fs.readFileSync(".env","utf8"))throw Error("配置已变化，请重试")
const tmp=".env."+process.pid+".tmp"
fs.writeFileSync(tmp,updated,{flag:"wx",mode:0o600})
fs.renameSync(tmp,".env")
console.log("Kimi 验证成功，月活 3000，预算 15000 元。本地配置已保存，等待重启。")
'
unset secret
