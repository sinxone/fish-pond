# REST API 中间层

把小程序的 Supabase REST 请求翻译成 MySQL 查询，连平凯云。

## 架构

```
小程序 → HTTP → Node.js (server.js) → MySQL (平凯云)
```

小程序代码几乎不改，只改 `state-store.js` 里的 URL。

## 本地启动

```bash
cd server
npm install
npm start
# 运行在 http://localhost:3000
```

## 部署到云端（3 选 1）

### 方案 A：Railway（推荐，免费）

1. 去 https://railway.app 注册
2. New Project → Deploy from GitHub（把项目推到 GitHub）
3. 设置环境变量：
   - `DB_HOST` = 平凯云 host
   - `DB_PORT` = 4000
   - `DB_USER` = 平凯云 user
   - `DB_PASSWORD` = 平凯云 password
   - `DB_NAME` = sys
   - `API_KEY` = 自定义密钥
4. 得到 URL 如 `https://xxx.up.railway.app`

### 方案 B：Render（免费）

1. 去 https://render.com 注册
2. New Web Service → 从 GitHub 仓库
3. 设置环境变量（同上）
4. 得到 URL 如 `https://xxx.onrender.com`

### 方案 C：Fly.io（免费额度）

1. 去 https://fly.io 注册
2. `fly launch` 部署
3. 设置环境变量

## 部署后

把 `state-store.js` 里的 URL 改为你的服务器地址：

```js
const SUPABASE_URL = 'https://xxx.up.railway.app/rest/v1';
const SUPABASE_KEY = '你的API_KEY';
```

## 建表

在平凯云 MySQL 执行 `schema-mysql.sql`（39 张表）。

## 数据迁移

运行 `migrate.js` 从 Supabase 导出数据导入 MySQL：

```bash
node migrate.js
```

## API 兼容

| 操作 | 小程序调用 | 中间层处理 |
|------|-----------|-----------|
| 查询 | GET /rest/v1/表名?select=* | SELECT * FROM 表名 |
| 新增 | POST /rest/v1/表名 | INSERT INTO 表名 |
| 编辑 | PATCH /rest/v1/表名?id=eq.5 | UPDATE 表名 SET ... WHERE id=5 |
| 删除 | DELETE /rest/v1/表名?id=eq.5 | DELETE FROM 表名 WHERE id=5 |

支持查询参数：`select`, `order`, `limit`, `offset`, `eq.`, `neq.`, `like.`, `in.`, `gte.`, `lte.`, `gt.`, `lt.`
