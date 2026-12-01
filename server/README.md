# 私有AI服务

此目录是复习站的安全中转服务。DeepSeek密钥和原书OCR知识库均不进入浏览器或公开Git提交。

## 接口

- `GET /api/health`：只返回密钥、知识库是否就绪及章节数量，不返回秘密。
- `POST /api/generate`：按章生成5或10题。每次先由模型生成，再独立审校一次，最后由程序检查题型、选项、答案、去重、来源编号和已发现的方法论错误。自动复核不能保证绝对正确，真实输出仍需人工抽查。

请求示例：

```json
{
  "ch": 6,
  "count": 5,
  "kind": "mixed",
  "focus": "weak",
  "weakIds": ["c6-single-1"],
  "avoidStems": ["近期已经生成过的题干"],
  "accessCode": "仅在服务端设置AI_ACCESS_CODE时需要"
}
```

## 本地启动

1. 将原书OCR和课程材料生成的 `knowledge.json` 放到 `server/private/knowledge.json`。该目录已被 `.gitignore` 排除。
2. 将仓库根目录 `.env.example` 复制为 `server/.env`，填入服务端密钥。
3. 运行 `node server/index.mjs`，访问 `http://localhost:8787/`。

知识库构建脚本：

```bash
python3 server/scripts/build_knowledge.py \
  --courseware /path/to/courseware-text.txt \
  --questions data/questions.json \
  --ocr-dir /path/to/private-ocr \
  --output server/private/knowledge.json
```

上传的2008年第一版只作补充参考；脚本不会把它标成第五版。课程PPT和配套题库是主依据。

## 部署边界

GitHub Pages只能托管静态前端，不能安全运行本服务。当前生产环境使用Cloudflare Pages Functions（`functions/api/[[path]].js`），也可将 `server/index.mjs` 部署到支持长期Node进程的平台，或使用项目根目录 `wrangler.toml` 与 `worker/index.mjs` 部署独立Cloudflare Worker。Pages Functions构建与秘密变量配置见 `worker/README.md`。

两种方式的整组生成与审校默认总时限均为210秒，前端默认等待230秒；超时不会写入题组或影响原题库。部署后把前端 `assets/ai-config.js` 的 `apiBase` 改成服务的HTTPS根地址。

不要在公共静态网页中填写DeepSeek密钥。若设置 `AI_ACCESS_CODE`，前端只会把访问码保存在当前标签页的会话存储中。
