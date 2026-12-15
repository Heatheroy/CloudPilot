# CloudPilot 试用与上线配置清单

2026-12-14 核对。本机使用 WorkBuddy、SQLite 和 Auth0。ALLOW_GUESTS=true 允许访客与账号分开保存，公网部署前请复核匿名使用额度。

## 先决定开放范围

| 开放范围 | 建议做法 |
| --- | --- |
| 自己演示 | 保持当前配置，从同一浏览器、同一主机名打开 [本地网站](http://127.0.0.1:3001/)。及时保存方案并打印重要报告。 |
| 邀请少数企业试用 | 先接通登录和账号隔离，明确企业数据的处理方式，配置 HTTPS、备份、监控及模型费用上限。单机持久化 SQLite 可以继续使用。 |
| 一个企业有多个成员 | 另做企业工作区、邀请、角色、共享权限和离职移交。现有数据模型只区分个人。 |
| 对外收费 | 另做套餐、用量账本、支付与退款、对账和服务支持。免费试用可以暂缓。 |

## 1. 接入注册、登录和找回密码

**先保护旧方案。** 访客身份来自浏览器 Cookie。改用 Auth0 后，方案所有者会由访客标识改为 Auth0 用户 ID。旧数据不会自动归入新账号。保留原浏览器 Cookie，切换前导出重要报告。停服后备份整个 `server/data/`，若使用自定义 `SQLITE_PATH`，还要备份对应数据库。建议先在独立测试环境和空数据库联调。正式迁移需开发经验证的访客方案认领，逐个核对所有者。

已接入 Auth0 React SDK，使用授权码与 PKCE。以下为重建环境时使用的配置。

1. 在 Auth0 控制台创建 Single Page Application，记录 Domain 和 Client ID。再创建自定义 API，设置唯一的 [Identifier](https://auth0.com/docs/get-started/apis/api-settings)，例如 `https://api.cloudpilot.example`，采用 RS256。两端的 Audience 都必须等于这个 Identifier。
2. 在 [应用设置](https://auth0.com/docs/get-started/applications/application-settings) 登记下表地址，联调时保持浏览器地址、回调地址和主机名一致。生产应用单独使用正式 HTTPS 域名。

   | Auth0 设置 | 本地测试值 |
   | --- | --- |
   | Allowed Callback URLs | `http://127.0.0.1:3001/` |
   | Allowed Logout URLs | `http://127.0.0.1:3001` |
   | Allowed Web Origins | `http://127.0.0.1:3001` |

3. 在 Authentication → Database 将邮箱密码连接关联到应用。开放自助注册时确认 Disable Sign Ups 已关闭。邀请制内测可以限制注册并预建测试用户。使用 Universal Login 的[密码重置流程](https://auth0.com/docs/authenticate/database-connections/password-change)，启用验证邮件。正式发信需配置[外部邮件服务](https://auth0.com/docs/customize/email/smtp-email-providers)。若要求验证邮箱才能访问方案，需在身份提供方或后端强制校验，仅发送邮件不能限制访问。
4. 在根目录从 [.env.example](.env.example) 新建 `.env`，已有文件只更新对应项。以下均为占位值。Domain 不带协议、路径或末尾斜杠。

   ```dotenv
   PORT=3001
   HOST=127.0.0.1
   FRONTEND_URL=http://127.0.0.1:3001
   AUTH_PROVIDER=auth0
   AUTH0_DOMAIN=your-tenant.us.auth0.com
   AUTH0_AUDIENCE=https://api.cloudpilot.example
   DB_PROVIDER=sqlite
   AI_PROVIDER=workbuddy
   ```

5. 在根目录 `.env.local` 写入前端公开值。前端读取的是 `VITE_AUTH0_CLIENT_ID`，仅设置服务端的 `AUTH0_CLIENT_ID` 无法显示登录入口。所有 `VITE_` 值都可能进入浏览器，禁止填写客户端密钥、数据库密钥和模型密钥。

   ```dotenv
   VITE_AUTH0_DOMAIN=your-tenant.us.auth0.com
   VITE_AUTH0_CLIENT_ID=replace-with-spa-client-id
   VITE_AUTH0_AUDIENCE=https://api.cloudpilot.example
   VITE_AUTH0_REDIRECT_URI=http://127.0.0.1:3001/
   ```

6. 在项目根目录执行 `npm run preflight`，再停止旧服务并执行 `npm start` 重新构建及启动。预检只检查 Auth0 配置是否可初始化。实际登录须在浏览器完成。若出现登录循环，先核对前端是否重新构建，再核对回调地址、Domain 和 Audience。

**访问策略需要明确。** 当前 [API 中间件](server/app.js) 启用 Auth0 且未开启 ALLOW_GUESTS 时，健康检查仍开放，AI、报价、测算、行业资讯和方案接口都要求登录。前端可能仍显示内置快照。如果希望新访客先体验再注册，需要另做公开只读接口、有额度的匿名试用、保存时登录和草稿认领。

**验收**　用两个独立浏览器账号测试注册、验证邮件、登录、找回密码、退出、过期重登。账号 A 保存的方案应在另一台设备登录 A 后可见，账号 B 不能查看、修改或删除。确认未登录时有明确提示，登录后能对话、刷新报价、保存并重新打开历史报告。

## 2. 选择存储和备份方式

账号跨设备使用依赖同一后端、同一身份和持久数据库。可以先保留 SQLite，数据库默认位于 `server/data/cloudpilot.sqlite`。单机每天做一致性备份，保留异地副本，在独立目录定期验证恢复。运行中用 SQLite 备份工具，避免只复制正在写入的主文件。

如果使用 Supabase，在新项目的 SQL Editor 执行 [schema.sql](supabase/schema.sql)，确认 `projects` 和 `price_catalog` 已创建。按 [Supabase 密钥说明](https://supabase.com/docs/guides/api/api-keys) 获取项目 URL 和服务端密钥。项目现有适配器使用下列变量名，新版服务端 secret key 先在测试环境验证兼容性。不要把服务端密钥发给浏览器或提交到 Git。

```dotenv
DB_PROVIDER=supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=replace-with-server-only-key
```

重启前运行 `npm run preflight`，再实测新建、修改、加载与删除。切换数据库不会复制旧数据。当前服务端使用高权限密钥，依靠 [后端适配器](server/adapters/db/supabase.js) 的用户过滤隔离方案，不可直接把 Auth0 用户标识当作 Supabase Auth 的 UUID。

**即使切到 Supabase，也要持久保存并备份 `server/data/quotes/`。** 当前新版报价快照按版本存为文件，数据库中的 `price_catalog` 仅用于旧版价格接口。多实例部署需要共享报价版本存储，否则历史方案可能找不到原报价。恢复后用一份旧方案核对版本、费用明细和总价。

## 3. 企业试用前的其他必备项

| 项目 | 现状与操作 | 验收 |
| --- | --- | --- |
| 企业数据处理 | 已有脱敏提示。补充收集目的、发送给模型的内容、保存期限、删除和联系方式。确认模型服务条款及授权，优先用虚构数据测试。增加账号注销、关联数据删除和日志脱敏。 | 用户可知道哪些数据外发并能申请删除，日志不记录企业原文、令牌或密钥。 |
| 草稿与恢复 | 目前手动保存。需开发自动保存、版本记录和登录中断恢复，防止误覆盖。 | 刷新、断网重连、重新登录后仍可继续未完成的评估。 |
| 模型成本 | WorkBuddy 沿用项目绑定。核实正式使用权限，在供应商控制台设预算告警及可用的硬限额。现有每分钟 30 次限流仅在单进程内有效，需开发按账号统计的日/月额度、超额处理和失败告警。 | 超限可控，调用失败时有明确提示，未提交的输入仍在。 |
| 报价可靠性 | 目前按访问触发刷新，失败会沿用快照。设置定时检查、来源过期阈值和失败通知。将地域、折扣、免费量、跨云费用、合同价和缺项写入报告。 | 能追溯来源及时间，缺价不计为免费，历史报告能复现。 |
| 公网服务 | [Nginx 模板](deploy/nginx.conf.example) 只有 HTTP。配置域名、HTTPS 证书和续期、HTTP 跳转、同源反向代理及 SSE，Node 保持监听回环地址。按 [systemd 模板](deploy/cloudpilot.service) 设置运行用户、路径和持久目录权限。修改前端及 Auth0 允许地址后重建。 | 外部网络可登录、流式对话、读写方案。重启服务后数据仍在。 |
| 可用性与运营 | 配置异常通知、磁盘和备份告警、服务健康检查及用户支持渠道。现有 `/api/health` 仅报告适配器，另需检测数据库读写、AI 和报价时效。 | 模拟故障后收到通知，能从备份恢复服务。 |

## 4. 检查命令

在项目根目录分开执行。正常联调无需反复请求模型。

| 命令 | 用途 |
| --- | --- |
| `npm run preflight` | 检查数据库、内置报价和适配器配置 |
| `npm run preflight -- --quotes` | 联网核对价格来源，查看哪些来源仍沿用历史数据 |
| `npm run preflight -- --live` | 用虚构需求调用模型一次，可能消耗额度 |
| `npm test` | 回归测试，不替代两个真实账号的端到端验收 |
| `npm start` | 重新构建并启动本机服务，先确认旧服务已经停止 |
