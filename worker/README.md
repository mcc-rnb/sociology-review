# Cloudflare AI服务部署

服务只提供 `/api/health` 与 `/api/generate`，不公开原书或知识库。`worker/knowledge.generated.mjs` 是本地私有构建产物，已被Git忽略。

## 当前生产：Pages Functions

`functions/api/[[path]].js` 复用 `worker/index.mjs`，生产域名为 `https://sociology-review-api.pages.dev`。首次部署：

```bash
node server/scripts/build-worker.mjs
npx wrangler login --device --browser=false
npx wrangler pages project create sociology-review-api --production-branch main
npx wrangler pages deploy pages-static --project-name sociology-review-api --branch main --commit-dirty=true
npx wrangler pages secret put DEEPSEEK_API_KEY --project-name sociology-review-api
npx wrangler pages secret put AI_ACCESS_CODE --project-name sociology-review-api
```

秘密变量配置后必须再部署一次，使其进入生产环境：

```bash
npx wrangler pages deploy pages-static --project-name sociology-review-api --branch main --commit-dirty=true
```

## 备用：独立Worker

```bash
node server/scripts/build-worker.mjs
npx wrangler secret put DEEPSEEK_API_KEY
npx wrangler secret put AI_ACCESS_CODE
npx wrangler deploy
```

独立Worker默认使用 `workers.dev`；如果目标网络无法访问该域，优先使用Pages Functions。

更换服务地址时，修改 `assets/ai-config.js` 的 `apiBase`，不要带末尾斜杠，再发布静态网页。API密钥与访问码只通过Wrangler秘密变量配置，不能写入前端、配置文件或Git仓库。

内存频率限制不是全局强约束，因此生产环境必须配置访问码并保留Origin限制。更换密钥或访问码后，需要更新秘密变量并重新部署。
