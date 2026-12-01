# 社会调查原理与方法 · 复习站

手机优先的静态课程复习站，覆盖第一至第十章，共 141 题。第十一章不考，未收录。

## 页面

- `index.html`：首页、十章目录、已做进度、正确率和错题本入口。
- `quiz.html`：章节练习、随机 20 题、错题重做。
- `guide.html`：七节点研究主线、六组对照表、十二张难点卡与搜索。

练习入口：

- `quiz.html?ch=1`：第一章练习，其他章节替换数字。
- `quiz.html?mode=random`：从全部题库随机抽取 20 题，不重复。
- `quiz.html?mode=wrong`：错题重做。

## 目录

```text
index.html
quiz.html
guide.html
assets/
  styles.css
  common.js
  home.js
  quiz.js
  guide.js
data/
  questions.js
  questions.json
  guide.js
sw.js
README.md
```

不需要 npm、构建工具、外部字体、CDN、服务器、数据库或密钥。

## 本地预览

在本目录运行：

```bash
python -m http.server 8000
```

然后打开 `http://localhost:8000/`。三个 HTML 页面也可直接双击打开；题库通过 `data/questions.js` 引入，不依赖 `fetch`，因此 `file://` 下也能刷题。Service Worker 离线缓存需要在 HTTP/HTTPS 环境运行。

## 本地记录

- localStorage 键：`sociologyReview.v1`
- `stats`：每题作答次数、答对次数、最近结果与时间。
- `wrong`：当前错题 ID 列表。
- 客观题答错或主观题自评“没记住”时加入错题本。
- 客观题答对或主观题自评“会了”时移出错题本。
- 首页“清空全部做题记录”只清除进度，不修改题库。

## 更新题库

浏览器实际读取 `data/questions.js`，其结构为：

```js
window.QUIZ_DATA = { title, subtitle, chapters, items };
```

题型 `type`：

- `single`：单选，`opts` 为四个选项，`ans` 为一个字母，如 `"B"`。
- `multi`：多选，`ans` 为全部正确选项字母，如 `"ABD"`。
- `term` / `short` / `essay`：主观题，`ans` 为参考答案，`\n` 会按段落展示。
- `material`：材料题，`q` 为材料，`subs` 为小问及答案数组。

修改题目、答案或选项后，要同步检查正确答案。增删题目时要保持 `id` 唯一，并更新对应章节的 `count`。`questions.json` 是同内容备份；若两份都维护，请同步修改。

## 更新思路页

`data/guide.js` 包含 `flow`、`comparisons`、`cards` 三部分。内容依据用户提供的课程复习课件、配套题库与风笑天主编《社会调查原理与方法》第五版范围整理。

## 发布与缓存

仓库：`mcc-rnb/sociology-review`（Public）。GitHub Pages 设置为 `Deploy from a branch → main → /(root)`，访问 `https://mcc-rnb.github.io/sociology-review/`。

修改任何页面、脚本、样式或数据后，应同时更新 `sw.js` 顶部的缓存版本号，例如将 `sociology-review-v1` 改为 `sociology-review-v2`，避免已打开过网站的设备继续使用旧缓存。
