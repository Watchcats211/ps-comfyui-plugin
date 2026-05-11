<div align="center">
  <img src="icons/icon.png" width="108" alt="PS ComfyUI Plugin Logo" />
  <h1>ps-comfyui-plugin</h1>
  <p><strong>Photoshop UXP 插件 — 把 ComfyUI 工作流直接放进 Photoshop。</strong></p>
  <p>
    <img src="https://img.shields.io/badge/version-1.0.0-0A7BFF" alt="version" />
    <img src="https://img.shields.io/badge/Photoshop-23%2B-31A8FF?logo=adobephotoshop&logoColor=white" alt="Photoshop" />
    <img src="https://img.shields.io/badge/UXP-Manifest%20v5-111111" alt="UXP" />
    <img src="https://img.shields.io/badge/license-Apache--2.0-3DA639" alt="license" />
  </p>
</div>

一个在 Adobe Photoshop 面板内直接调用 **本地 ComfyUI** 执行 AI 工作流的 UXP 插件。

无需离开 Photoshop，即可完成"捕获图像 → 上传 ComfyUI → 运行工作流 → 下载结果 → 回贴"的完整链路。

<p align="center">
  <img src="icons/flat-workspace.svg" width="22%" alt="Workspace" />
  <img src="icons/flat-tools.svg" width="22%" alt="Tools" />
  <img src="icons/flat-settings.svg" width="22%" alt="Settings" />
  <img src="icons/flat-upload.svg" width="22%" alt="Upload" />
</p>

## 项目来源

本项目基于 [PixelRunner](https://github.com/XIAOTsune/PixelRunner) 进行改编，将原插件的 RunningHub 云端 API 后端替换为本地 ComfyUI 服务。

核心改动：
- **RunningHub → ComfyUI**：将所有 API 调用从 RunningHub 云端迁移至本地 ComfyUI
- **工作流管理**：支持导入本地 ComfyUI 工作流 JSON，自动解析输入节点
- **图层捕获**：支持捕获单个图层（保留透明通道）或画布/选区

## 功能

### 工作台（Workspace）

- 选择已导入的 ComfyUI 工作流
- 动态渲染参数表单：提示词、step、seed、CFG、模型选择、图片输入等
- **两种捕获模式**：
  - **画布/选区**：捕获整个画布可见内容或选框区域
  - **图层**：只捕获当前选中的单个图层（保留透明度，自动定位回贴）
- 任务队列与并发调度
- 运行日志与任务状态追踪

### 设置（Settings）

- **ComfyUI 连接配置**：填入自定义服务器地址（默认 `http://127.0.0.1:8188`），一键检测连接
- **工作流管理**：导入 ComfyUI 工作流 JSON，自动解析所有输入节点并保存
- **提示词模板**：保存常用提示词，支持多模板组合
- **高级设置**：轮询间隔、超时时间、并发数、上传压缩参数等

### 工具箱（Tools）

保留高频 Photoshop 辅助操作入口，无需在 AI 工作流之外频繁切换工具：

- 黑白观察层 / 中性灰图层
- 高斯模糊 / 锐化 / 高反差保留
- 内容识别填充
- 选择并遮住
- 盖印图层

## 安装

### 环境要求

- Adobe Photoshop **23.0 或更高版本**
- 本地运行的 [ComfyUI](https://github.com/comfyanonymous/ComfyUI)
- UXP Developer Tool（用于加载插件）

### 步骤

1. **下载本仓库**：
   ```bash
   git clone https://github.com/Watchcats211/ps-comfyui-plugin.git
   ```

2. **使用 Adobe UXP Developer Tool 加载**：
   - 打开 UXP Developer Tool
   - 点击 "Add Plugin" → 选择本项目的 `manifest.json`
   - 点击 "Actions" → "Load"
   - Photoshop 中会出现 "ComfyUI 修图助手" 面板

3. **配置 ComfyUI 连接**：
   - 在插件面板中进入 "设置" 标签页
   - 填入 ComfyUI 服务器地址（默认 `http://127.0.0.1:8188`）
   - 点击 "检测连接" 确认 ComfyUI 可达

4. **导入工作流**：
   - 从 ComfyUI 导出工作流为 JSON（Save As → API Format）
   - 或在设置页粘贴工作流 JSON
   - 点击 "解析"，命名后保存

5. **开始使用**：
   - 回到 "工作台"，选择已导入的工作流
   - 填写参数（提示词、seed 等）
   - 选择捕获模式（画布/选区 或 图层）
   - 点击图片区域从 Photoshop 捕获图像
   - 点击 "开始运行"

## 工作流示例

1. 在 Photoshop 中打开一张图片
2. 选中要处理的图层（或者直接用选区框选区域）
3. 插件面板中选择图生图工作流（需要工作流中有 LoadImage 节点）
4. 填写提示词、设置参数
5. 点击图片区域 → 插件自动从 PS 捕获图像 → 上传至 ComfyUI
6. ComfyUI 执行完成后，结果自动下载并回贴到文档中

## 项目结构

```text
├── index.html / index.js / style.css     # 插件入口
├── manifest.json                          # UXP 清单
├── src/
│   ├── application/                       # 用例编排、任务调度
│   │   ├── services/                      #   run-button, job-scheduler, 等
│   │   └── usecases/                      #   capture-image, submit-job, 等
│   ├── controllers/                       # Workspace / Settings / Tools 控制器
│   │   ├── workspace/                     #   工作台子控制器
│   │   └── settings/                      #   设置页子控制器
│   ├── services/                          # 核心业务逻辑
│   │   ├── comfyui.js                     #   ComfyUI 主门面
│   │   ├── comfyui-runner.js              #   工作流提交与图片上传
│   │   ├── comfyui-parser.js              #   JSON 工作流解析
│   │   ├── comfyui-polling.js             #   任务状态轮询
│   │   ├── store.js                       #   本地数据持久化
│   │   └── ps/                            #   Photoshop 交互层
│   │       ├── capture.js                 #     画布/选区/图层捕获
│   │       ├── place.js                   #     结果回贴与对齐
│   │       └── tools.js                   #     PS 辅助工具
│   ├── infrastructure/gateways/           # 依赖注入适配
│   ├── domain/policies/                   # 领域规则策略
│   └── diagnostics/                       # 环境诊断
└── icons/                                 # 插件图标
```

## FAQ

### 这和 PixelRunner 有什么区别？

PixelRunner 是一个面向 RunningHub 云 API 的 Photoshop 插件。本项目将后端替换为 **本地 ComfyUI**，同时增加了**单图层捕获**功能。

### 支持哪些 ComfyUI 节点类型？

插件能自动识别以下节点并渲染对应的输入控件：

| 节点类型 | 输入控件 |
|---|---|
| CLIPTextEncode | 文本输入（提示词） |
| SDXL CLIPTextEncode | 双文本输入（G/CLIP） |
| KSampler / KSamplerAdvanced | 数字输入（seed, steps, cfg, denoise） |
| EmptyLatentImage | 数字输入（width, height, batch） |
| CheckpointLoaderSimple / UNETLoader | 下拉选择（模型名） |
| LoadImage | 图片捕获（从 PS 选区/图层） |
| LoraLoader | 文本+数字（Lora名+强度） |
| ControlNetLoader | 文本输入 |

### 图层捕获模式怎么用？

1. 在 Photoshop 图层面板中点击选中你要处理的图层
2. 在插件图片输入区点击 "图层" 按钮
3. 点击图片区域 → 插件会**仅捕获该图层的内容**（其他图层隐藏），以 PNG 格式保留透明通道
4. 处理完成后结果自动回贴到**图层原始位置**

### 插件报错 "Server unreachable"？

- 确认 ComfyUI 已启动
- 检查设置页的服务器地址是否正确
- 在设置页点击 "检测连接" 测试可达性
- 如果 ComfyUI 在其他机器上，确保防火墙允许访问 8188 端口

## 兼容性

- **Photoshop**：23.0+
- **ComfyUI**：所有版本（使用标准 API）
- **操作系统**：macOS / Windows（通过 WSL2 运行 ComfyUI）

## License

Apache-2.0
