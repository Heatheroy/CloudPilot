# CloudPilot 产品化升级说明

本版本已完成从「纯静态 Demo」到「前后端分离、可接真实服务」的架构升级。
所有外部服务都通过适配器接入，**更换供应商只需改环境变量，不用改业务代码**。

## 一、已经完成的部分

### 架构
- `server/` — Node.js + Express 后端
  - `/api/ai/analyze` 需求解析
  - `/api/ai/chat` AI 对话（SSE 流式）
  - `/api/prices` 价格目录读取/更新
  - `/api/projects` 方案云端存取
  - `/api/me` 当前用户
  - `/api/health` 健康检查
- 三个可替换适配器目录：
  - `server/adapters/ai/` — kimi / workbuddy / mock
  - `server/adapters/db/` — supabase / memory
  - `server/adapters/auth/` — auth0 / none
- `src/lib/apiClient.js` — 前端 API 客户端，后端不可用时自动回退到静态演示模式
- `src/lib/authClient.js` — Auth0 前端适配器（可选）

### 默认演示模式（已验证可用）
未填任何凭据时：
- AI = mock（明确标注「演示模式」，不冒充真实 AI）
- DB = memory（本地 JSON 文件持久化）
- AUTH = none（游客模式）

启动方式：
```bash
npm run server     # 后端 :3001
npm run dev        # 前端 :3000（需 VITE_API_BASE=http://localhost:3001）
```

## 二、接入你的真实服务（需要你提供凭据）

复制 `.env.example` 为 `.env`，填入以下值（`.env` 已被 git 忽略，不会泄露到仓库）：

| 服务 | 需要的凭据 | 用途 |
|---|---|---|
| Kimi | API Key | AI 对话与需求解析 |
| Supabase | URL、anon key、service role key | 方案存储、价格目录 |
| Auth0 | Domain、Client ID、Audience | 用户登录与身份校验 |
| 腾讯云服务器 | IP、SSH 登录 | 部署后端与前端 |
| 域名（可选） | 已备案域名 | HTTPS 访问 |

前端还需要一个 `.env.local`（用于 Vite 注入的公开配置）：
```
VITE_API_BASE=https://你的域名
VITE_AUTH0_DOMAIN=你的.auth0域名
VITE_AUTH0_CLIENT_ID=...
VITE_AUTH0_AUDIENCE=...
VITE_AUTH0_REDIRECT_URI=https://你的域名/
```

填好后先跑自检，确认三项服务都能连通再部署：
```bash
npm run preflight
```
它会逐项检查 Kimi 是否能解析需求、Supabase 是否能读写表、Auth0 配置是否完整，
缺哪个凭据会明确报出来。

## 三、数据库初始化

在 Supabase SQL Editor 中执行 `supabase/schema.sql`。它会创建：
- `projects` 表（存用户方案，按 user_id 隔离）
- `price_catalog` 表（存带版本的价格快照）

## 四、Auth0 配置要点

1. 创建 Single Page Application
2. Allowed Callback URLs: `https://你的域名/`
3. Allowed Logout URLs: `https://你的域名/`
4. 创建 API（Audience），用于后端 JWT 校验
5. 把 Domain / Client ID / Audience 填入环境变量

## 五、部署到腾讯云

`deploy/` 目录已提供：
- `nginx.conf.example` — 反向代理 + SSE 流式配置
- `cloudpilot.service` — systemd 服务文件
- `deploy.sh` — 一键拉取、构建、重启脚本

## 六、可更换性说明

| 想换的服务 | 改动范围 |
|---|---|
| AI 从 Kimi 换别的 | 新增 `server/adapters/ai/xxx.js`，改 `AI_PROVIDER` |
| 数据库换供应商 | 新增 `server/adapters/db/xxx.js`，改 `DB_PROVIDER` |
| 登录换供应商 | 新增 `server/adapters/auth/xxx.js`，改 `AUTH_PROVIDER` |
| 换部署平台 | 前端是标准 Vite，后端是标准 Node.js，无平台绑定 |

核心业务代码（`src/lib/engine.js`、`src/pages/`、`src/components/`）完全不依赖任何具体供应商。
