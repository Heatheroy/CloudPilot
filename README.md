# CloudPilot · 云与 AI 决策助手

CloudPilot 帮助企业评估上云和引入 AI 的投入与回报。输入业务目标、现有系统、数据边界和预算后，可以核对技术架构、比较不同厂商的产品与费用，并生成一份可复核的决策报告。

[访问 CloudPilot](https://cloudpilot.my-ai-tutor.xyz/) · [本地运行](#本地运行) · [接入真实服务](#接入真实服务) · [上线检查清单](LAUNCH_CHECKLIST.md)

## 一次评估能回答哪些问题

| 步骤 | 需要做的决定 | 重点核对 |
| --- | --- | --- |
| 需求诊断 | 哪些业务适合引入云或 AI？ | 当前与目标业务量、数据来源、人工审批、验收指标和现有投入 |
| 架构确认 | 哪些环节留在本地，哪些可以上云？ | 数据流向、接入方式、离线要求和可借鉴的行业实践 |
| 选型与测算 | 同一业务量下，各家方案的差异在哪里？ | 产品与规格、用量、模型费、报价来源、缺价项和预算余量 |
| 决策报告 | 是否值得试点，下一步要验证什么？ | 企业现状、方案成本、收益假设、风险和待确认条件 |

### 用一个制造业案例试跑

在工作台选择内置制造业示例，或输入下面这段虚构需求。

> 佛山工厂希望减少设备停机，并让维修人员更快查到操作手册。设备日志每天导出一次，现场报警断网时也要可用。原始记录必须留在厂内，只有脱敏汇总数据可以上云。试点每月云与 AI 预算上限为 6 万元，目前每月 IT 实际支出 3.2 万元。

先核对月预算和现有 IT 月支出是否分别为 60,000 元和 32,000 元。再检查架构能否在断网时继续报警，以及每日导出的数据能否满足分析时效。进入选型后，在「全部厂商」调整比较清单，核对推荐页和报告中的厂商是否同步。

**解读测算结果时请保留三个区别。**

- 预算是支出上限，现有支出是比较基线。计算节省金额时还要扣除迁移后继续保留的费用。
- 工时减少代表释放的产能。只有能够实际减少的现金支出，才适合作为现金节省。
- 缺价时只能把已有金额看作小计。采购前请按地域、规格、计费周期、用量阶梯和合同折扣向厂商复核。

## 本地运行

使用 Node.js 22.13 或更高版本和 npm，推荐 Node.js 24。以下命令适用于 macOS 或 Linux。首次运行可选择本地演示模式，无需申请模型密钥或创建云数据库。

### 1. 下载与安装

```bash
git clone https://github.com/heatheroy/CloudPilot.git
cd CloudPilot
npm ci
```

已有项目时，直接进入包含 `package.json` 的目录，跳过克隆。依赖已安装且锁文件没有变化时，可跳过 `npm ci`。

### 2. 配置演示环境

仅在新副本中创建 `.env`。以下命令将模板中的模型改为 `mock`，保留默认的 SQLite 和本地访客模式。已有 `.env` 时会跳过创建，沿用原配置。

```bash
if [ ! -e .env ]; then
  sed 's/^AI_PROVIDER=workbuddy$/AI_PROVIDER=mock/' .env.example > .env
fi
npm run preflight
npm run dev
```

打开 [本地工作台](http://127.0.0.1:3001/)。按 `Ctrl+C` 停止服务。演示模式使用本地规则处理需求和生成架构草案，方案默认保存在 `server/data/cloudpilot.sqlite`。访客方案与浏览器 Cookie 关联，切换浏览器或主机名可能看不到原方案。

在另一个终端检查 [健康接口](http://127.0.0.1:3001/api/health)。

```bash
curl -fsS http://127.0.0.1:3001/api/health
```

新建演示环境的预期结果为 `{"ok":true,"adapters":{"ai":"mock","db":"sqlite","auth":"none"}}`。该接口只说明服务正在运行及当前使用的适配器。外部服务需要分别验证。

## 接入真实服务

后端从项目根目录的 `.env` 读取配置，变量见 [配置模板](.env.example)。修改后重启 Node.js 服务。各项服务可以独立切换。

| 服务 | 配置方法 |
| --- | --- |
| Kimi | 设置 `AI_PROVIDER=kimi`、`KIMI_API_KEY`、`KIMI_BASE_URL` 和账号可用的 `KIMI_MODEL`。服务端直接调用 Kimi API。 |
| WorkBuddy | 设置 `AI_PROVIDER=workbuddy`，按需配置 `WORKBUDDY_ENDPOINT` 和 `WORKBUDDY_PUBLISHABLE_KEY`。完整的 AI 架构生成功能请使用 Kimi。 |
| Supabase | 在新项目中执行 [数据库脚本](supabase/schema.sql)，设置 `DB_PROVIDER=supabase`、`SUPABASE_URL` 和 `SUPABASE_SERVICE_ROLE_KEY`。切换数据库不会自动迁移 SQLite 方案。 |
| Auth0 | 后端设置 `AUTH_PROVIDER=auth0`、`AUTH0_DOMAIN` 和 `AUTH0_AUDIENCE`。设置 `ALLOW_GUESTS=false` 时，AI、报价、测算及方案接口要求登录。 |

启用 Auth0 时，另在根目录创建 `.env.local`，填写以下**公开配置**。将示例值替换为自己的应用信息，前后端 Audience 必须一致。

```dotenv
VITE_AUTH0_DOMAIN=your-tenant.us.auth0.com
VITE_AUTH0_CLIENT_ID=your-spa-client-id
VITE_AUTH0_AUDIENCE=https://api.example.com
VITE_AUTH0_REDIRECT_URI=http://127.0.0.1:3001/
```

将回调、退出和 Web 来源地址登记到 Auth0。生产环境使用实际 HTTPS 域名，修改前端配置后重新构建。详细步骤见 [上线检查清单](LAUNCH_CHECKLIST.md)，其中早期环境示例请按当前部署调整。

**不要将模型密钥、数据库服务端密钥或管理密钥写入任何 `VITE_` 变量。** 提交代码前检查暂存清单，排除真实环境文件、方案数据、数据库备份和部署包。使用外部模型前请先对企业资料脱敏。

## 测试与维护

| 命令 | 用途 |
| --- | --- |
| `npm test` | 运行自动化测试，覆盖需求提取、架构、报价、收益计算和方案隔离等行为 |
| `npm run preflight` | 检查数据库、内置报价目录、访问模式和模型配置 |
| `npm run preflight -- --live` | 使用虚构需求验证已配置的真实模型，可能产生调用费用 |
| `npm run preflight -- --quotes` | 尝试联网刷新报价，检查哪些来源失败并沿用旧值 |
| `npm run build` | 将前端构建到 `dist/` |
| `npm run server` | 用 Node.js 提供已构建的前端和 API |
| `npm start` | 先构建前端，再启动 Node.js 服务 |

### 常见问题

- **架构很快就生成了，如何确认是否调用了 AI？** 检查架构来源和登录状态。演示模式、未登录或首次生成遇到模型故障时，页面可能提供规则草案。可用 `--live` 单独测试模型连通性，再登录实际生成一次架构。
- **能看到报价，但接口返回 401？** 页面可以显示随包快照。启用登录限制时，先登录再刷新报价或复核报告。
- **更新 GitHub 后正式站没有变化？** 仓库的 [Pages 工作流](.github/workflows/deploy-pages.yml) 在推送到 `main` 或 `master` 时尝试发布静态前端。腾讯云正式站需要单独更新前端和 Node.js 后端。

## 部署与目录

生产环境可由 Nginx 终止 HTTPS，将请求转发到 Node.js，再用 systemd 管理服务。构建时需要开发依赖。后端还会导入 `src/lib/` 和 `src/data/` 中的文件，部署时请保留这些目录。

[部署模板](deploy/) 中的用户、Node.js 路径和端口需按实际机器调整。`deploy/deploy.sh` 假设服务器目录是 Git 仓库，健康检查默认使用端口 `3001`。使用压缩包发布或使用其他端口时，请先调整部署方式及检查地址。

| 路径 | 内容 |
| --- | --- |
| [src/pages/](src/pages/) 和 [src/components/](src/components/) | React 页面、交互组件和图表 |
| [src/lib/](src/lib/) | 需求解析、架构规则、报价匹配、成本与收益计算 |
| [src/data/](src/data/) | 演示案例、行业实践、报价和资讯快照 |
| [server/](server/) | Express API、架构生成、模型与数据库适配器、报价更新 |
| [supabase/](supabase/) | 数据库初始化脚本 |
| [test/](test/) | Node.js 自动化测试 |
