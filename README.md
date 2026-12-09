# 习近平新时代中国特色社会主义思想概论 · 期末自测复习站

公开访问：<https://mcc-rnb.github.io/sociology-review/>

> 仓库名沿用早期的 `sociology-review`，与当前内容无关。

## 内容范围

- 依据：`2024秋季学期《习近平新时代中国特色社会主义思想概论》期末自测题`（72页PDF，WPS导出）。
- 覆盖：导论、第一章至第十二章、第十七章，共 14 个单元、363 题（单选 216、多选 147）。
- 不含：第十三至第十六章（按使用者要求未收录）。
- 答案：按原卷印出的答案录入，**没有补写解析**；原卷个别题目答案可能存在争议，页面已注明“仅作复习参考”。

## 功能

- 按单元练习、随机 20 题、错题本（答对自动移出）。
- 答错即时显示正确选项及选项原文。
- 做题进度、错题只保存在浏览器 localStorage（键名 `xiThoughtReview.v1`），不上传。
- 支持离线访问：Service Worker 缓存页面与题库。
- 手机端适配、深色模式跟随系统。

## 本地预览

```bash
cd sociology-review
python3 -m http.server 8080
# 打开 http://localhost:8080/
```

直接双击 `index.html` 也能做题，但 Service Worker 不会生效。

## 目录

```text
index.html          首页：进度概况、单元列表
quiz.html           刷题页：章节 / 随机 / 错题
guide.html          要点页：复习主线、易混对照、要点卡
data/questions.js   题库（生成产物，勿手改）
data/guide.js       要点页内容
assets/             样式与页面逻辑
sw.js               离线缓存
server/ worker/ functions/  早期“社会调查”科目的AI服务代码，本版未启用
```

## 题库维护

题库由原始 PDF 解析后人工清洗生成，字段结构：

```js
{ id, ch, type: 'single' | 'multi', q, opts: ['A选项', ...], ans: 'AC' }
```

- `ch`：0 表示导论，其余为真实章号（1—12、17）。
- `ans`：选项字母，多选按字母升序拼接。
- 修改后同步更新 `data/questions.json` 与页面统计数字。

## 说明

- 本项目只用于个人与朋友的课程复习，题目与答案版权归原编写者。
- 早期“社会调查原理与方法”版本仍保留在 Git 历史中（提交 `cc11010` 及更早），如需恢复可从中取回。
