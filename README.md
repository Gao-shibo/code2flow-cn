# 📊 Code2Flow CN

> 代码一键生成流程图/架构图/类图/调用关系图 — 让代码可视化

[![npm version](https://img.shields.io/npm/v/code2flow-cn.svg)](https://www.npmjs.com/package/code2flow-cn)
[![license](https://img.shields.io/npm/l/code2flow-cn.svg)](LICENSE)

**看代码不如看图。** 一行命令把你的代码库变成直观的 Mermaid 图表——架构图、流程图、类图、函数调用图，全自动生成。

## ✨ 为什么用 Code2Flow CN？

| | 手画流程 | Code2Flow CN |
|---|---|---|
| 出图时间 | 😰 几小时 | 🚀 几秒 |
| 图表规范 | 😅 随便画 | 🎯 Mermaid 标准 |
| 中文标注 | 😞 手动翻译 | ✅ 自动中文 |
| 版本同步 | 💀 代码改了图不改 | ✅ 每次生成最新 |

## 🎬 效果预览

**源码：**
```
src/
├── userService.ts
├── orderService.ts
└── database.py
```

**一行命令：**
```bash
code2flow
```

**自动生成：**

🏗️ **架构图**
```mermaid
graph LR
  用户服务模块 --> 数据库模块
  订单服务模块 --> 数据库模块
```

📞 **函数调用图**
```mermaid
graph TB
  updateUser() --> getUserInfo()
  deleteUser() --> getUserInfo()
  createOrder() --> calculateTotal()
```

🏛️ **类图** → 自动显示继承关系和方法

🔄 **流程图** → 数据流和控制流一目了然

## 🚀 快速开始

```bash
npm install -g code2flow-cn
code2flow
```

## 📦 高级用法

```bash
# 只生成架构图和类图
code2flow -t architecture,class

# 指定源码和输出目录
code2flow -i ./src -o ./docs/diagrams

# 排除测试目录
code2flow -e test,fixtures

# 指定项目名
code2flow -n "我的项目"
```

## 🛠️ 与 AutoDoc CN 配合

```bash
# 文档 + 图表，一步到位
npm install -g autodoc-cn code2flow-cn
autodoc && code2flow
```

## 📊 支持的图表

- 🏗️ **架构图** — 模块依赖关系
- 🔄 **流程图** — 数据/控制流
- 🏛️ **类图** — 类结构和继承
- 📞 **调用关系图** — 函数调用链

图表使用 [Mermaid](https://mermaid.js.org/) 语法，GitHub/VSCode/Notion 原生支持。

## 🤝 赞助

Code2Flow CN 完全开源。如果帮到了你：

- ⭐ Star 这个项目
- 💰 [GitHub Sponsors](https://github.com/sponsors/Gao-shibo)

## 📄 许可证

MIT © Code2Flow CN

---

<p align="center">
  <b>AutoDoc CN 写文字，Code2Flow CN 画图。</b><br>
  🦞 中文开发者工具链，一条龙。
</p>
