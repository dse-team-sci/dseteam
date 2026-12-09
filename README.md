# 研究团队网站静态版

西安工程大学数据驱动的科学工程建模与计算团队的公开网站。

**在线访问 / Live Demo：** https://dse-team-sci.github.io/dseteam/

## 团队简介

数据驱动的科学工程建模与计算团队依托西安工程大学，以微分方程、动力系统、统计学习与优化方法为理论支撑，围绕“数学模型—数据驱动—数值计算—工程应用”开展研究。四个主要研究方向：

1. 人工智能融合的微分方程数值方法
2. 数据驱动的复杂系统可计算建模与仿真
3. 动力系统驱动的数据科学
4. 纺织材料性能模拟计算

## About (English)

This repository hosts the public website of the Data-Driven Scientific and Engineering Modeling and Computing Team at Xi'an Polytechnic University. The team works on differential equations, dynamical systems, statistical learning and optimization, with research spanning AI-enhanced numerical methods for differential equations, data-driven modeling and simulation of complex systems, dynamical-systems-driven data science, and computational modeling of textile materials.

Live site: https://dse-team-sci.github.io/dseteam/

Next.js 将页面导出到 `out/`，访客的站内搜索、新闻翻页和浏览均由浏览器与静态文件完成。编辑、审核、登录和备份由原系统管理。

本次内容取自 2026 年 12 月 7 日下载的线上备份，线上代码发布编号为 `20261115-184614-category-export`，内容修订为 `8e438079-c9e7-45de-a988-6a2309a84d02`。原样保留 22 篇公开新闻的编号，移除备份中的 10 条草稿及内部编辑字段。150 个公开上传附件已核对备份中的大小和 SHA-256。

## 本地预览

需要 Node.js 22.13 或更高版本。交付文件已有 `out/` 时，可直接执行 `npm run preview`。修改内容或在新机器重建时，执行：

```sh
npm ci
npm run build
npm run preview
```

默认预览地址为 [http://127.0.0.1:4173/dseteam/](http://127.0.0.1:4173/dseteam/)。可用 `PORT` 调整端口。若用 `NEXT_PUBLIC_BASE_PATH` 改动站点前缀，构建和预览时使用相同设置。空字符串对应域名根路径。可用 `SITE_ORIGIN` 设置站点地图和规范链接的域名。

## 更新网站内容

可直接在 GitHub 编辑 `content/` 下的 UTF-8 Markdown 文件。

| 目录 | 内容 |
| --- | --- |
| `content/news/` | 新闻稿，每篇一份 Markdown，标题、日期等写在文首 |
| `content/pages/` | 首页、联系我们和栏目的文字介绍 |
| `content/team/` | 团队成员的研究简介 |
| `content/research/` | 研究方向、研究主题和代表成果说明 |
| `content/outcomes/` | 论文、项目、专利和获奖档案的文字介绍 |
| `content/education/` | 人才培养总览及子栏目的正文 |

`app/saved-content.json` 保存页面标题、栏目顺序、论文与获奖表格、旧站新闻编号、配图和版式。字段中的 `markdownFile` 是相对 `content/` 的路径。素材放在 `public/`。

新闻的发布步骤见 [content/news/README.md](content/news/README.md)。新增新闻只需在栏目文件夹上传一份 Markdown（连同照片和 PDF/Word 原文），开头写标题和日期，不再修改 JSON 或登记编号。新闻网址采用「日期＋短英文主题」，例如 `/news/2026-12-07-seminar-11/`。首次发布时自动生成并写回稿件，之后改标题、日期或栏目都沿用原网址。之前发布的拼音、英文和 `.htm` 地址会跳转到对应新闻。

每个 PR 会运行「News check」：检查稿件格式，在 PR 下列出每篇新闻发布后的网址，并试构建整站。本地可运行 `npm run news:check`。

`npm run import:online` 仍会用线上备份整体替换 `content/`，导入时沿用当前稿件已固定的网址。

仍使用原后台时，先由负责人发布修改，再从「备份与恢复」下载线上备份。在本地运行以下命令。导入需安装 `unzip`，会核对线上发布版本、正文哈希及包内附件。

```sh
npm run import:online -- /绝对路径/research-site-backup-online-日期.zip
npm run build
```

源备份 ZIP 私下保存。导入生成的公开数据及素材可提交到静态仓库。

## GitHub Pages

把本项目的源码放到可启用 Pages 的 GitHub 仓库，在仓库的 **Settings → Pages → Build and deployment** 选择 **GitHub Actions**。工作流使用 Pages 返回的域名和路径重新构建，并部署生成的 `out/`。可在 **Actions → GitHub Pages → Run workflow** 首次发布，之后推送到 `main` 自动更新。

默认项目链接为 [https://dse-team-sci.github.io/dseteam/](https://dse-team-sci.github.io/dseteam/)。本次交付包含本地静态产物和发布工作流。实际访问地址由所选仓库的 Pages 设置决定。














