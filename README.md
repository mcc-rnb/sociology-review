# 社会调查原理与方法 · 复习站

手机优先的课程复习站，覆盖第一至第十章，共141道原题。第十一章不考、未收录。新增“本章继续练”AI拓展练习；AI题与原题库分开保存、分开统计。

## 页面与入口

- `index.html`：首页、十章目录、原题进度和原错题本。
- `quiz.html`：章节练习、随机20题、错题重做及AI题作答。
- `guide.html`：七节点研究主线、六组对照表、十二张难点卡与搜索。
- `ai.html?ch=6`：第六章AI练习设置；替换数字可选择第一至第十章。

原题入口：

- `quiz.html?ch=1`：第一章练习。
- `quiz.html?mode=random`：随机20题。
- `quiz.html?mode=wrong`：原题错题重做。

## 本章继续练

- 默认5题，可切换10题；支持混合、客观题、主观题及指定题型。
- 练习方向包括薄弱点优先、易混概念、新情境和综合覆盖。
- 浏览器只提交本章薄弱原题ID和近期AI题干用于检索、避重，不上传完整学习记录。
- 服务端以课程课件和配套题库为主依据；用户上传的2008年第一版扫描书只在重合概念上补充，并明确标注PDF页码。
- 没有导入或冒充第五版全文。公开检索到的第五版书目信息只用于核对版本。
- 模型生成后独立审校一次，再由程序检查题量、题型、选项、答案格式、来源、重复题及已发现的方法论错误。
- AI自动复核仍可能有误，题目只作拓展复习参考，不是老师原题或权威评分。
- 生成失败、超时或知识库未配置时，不影响原题库、离线练习和已保存AI题。
- 每组AI题可单独删除；其独立作答记录同时删除，原141题记录不变。

## 本地存储

- 原141题：`sociologyReview.v1`。
- AI题组、AI统计和AI错题：`sociologyReview.ai.v1`，最多保留20组。
- AI访问码：仅保存在当前标签页的 `sessionStorage`，不会写入长期学习记录。

两套存储互不合并，AI作答不会增加首页原141题的已做数、正确率或原错题数。

## 目录

```text
index.html / quiz.html / guide.html / ai.html
assets/
  styles.css / common.js / home.js / quiz.js / guide.js
  ai-config.js / ai.js / ai-page.js
data/
  questions.js / questions.json / guide.js
server/
  index.mjs / core.mjs / test.mjs
  scripts/build_knowledge.py / build-worker.mjs
  private/knowledge.json   # 私有构建产物，禁止公开提交
worker/
  index.mjs / README.md
  knowledge.generated.mjs  # 私有构建产物，禁止公开提交
sw.js / wrangler.toml / README.md
```

原静态站不需要npm、数据库、外部字体或CDN。生成新AI题必须联网并连接私有服务；已缓存页面和已保存AI题可离线打开。

## 本地预览原题库

```bash
python3 -m http.server 8000
```

打开 `http://localhost:8000/`。HTML也可直接双击打开，`file://` 下可刷原题；Service Worker需要HTTP/HTTPS环境。

## 本地启动AI版

1. 准备私有 `server/private/knowledge.json`。
2. 将 `.env.example` 复制为 `server/.env`，填入DeepSeek服务端密钥；不要把真实文件提交到Git。
3. 运行：

```bash
node server/index.mjs
```

4. 打开 `http://localhost:8787/`，从章节结算页进入“本章继续练”。

知识库构建方式见 `server/README.md`。真实密钥、`.dev.vars`、私有OCR知识库和Worker生成知识库均被 `.gitignore` 排除。

## 测试

```bash
node --test server/test.mjs
```

测试覆盖请求边界、课程检索、结构校验、重复题、多选答案、已发现的方法论错误、上游超时及真实二次审校调用流程。浏览器验收还覆盖了真实生成、五题作答、独立结算、历史重做、单组删除、服务停止后的离线查看和原141题统计隔离。

注意：原141题完成了结构校验，不应据此声称逐题完成学术审校；单元测试也不能替代对真实模型输出的人工抽查。

## 部署

仓库：`mcc-rnb/sociology-review`（Public）。GitHub Pages设置为 `Deploy from a branch → main → /(root)`，静态站地址为 `https://mcc-rnb.github.io/sociology-review/`。

GitHub Pages不能运行私有AI后端。当前生产AI使用Cloudflare Pages Functions，地址为 `https://sociology-review-api.pages.dev`；`functions/api/[[path]].js` 复用同一套生成与校验核心，私有知识库在部署前本地打包。线上生成需要访问码，访问码不进入仓库。

也支持以下备用方式：

- 将 `server/index.mjs` 部署到支持长期Node进程的HTTPS平台。
- 使用 `wrangler.toml` 与 `worker/index.mjs` 部署独立Cloudflare Worker。

重新部署或更换平台时，只在 `assets/ai-config.js` 修改AI服务的HTTPS根地址，不能填写API密钥。Pages Functions的部署步骤见 `worker/README.md`。

修改页面、脚本、样式或数据后，应更新 `sw.js` 顶部缓存版本号，避免旧设备继续使用过期资源。
