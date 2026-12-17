# AgentCoord

[![Latest release](https://img.shields.io/github/v/release/kongdazhong/AgentCoord)](https://github.com/kongdazhong/AgentCoord/releases/latest)
[![License](https://img.shields.io/badge/license-Apache--2.0-blue.svg)](LICENSE)

**AgentCoord is a multi-role team orchestration plugin for DeepSeek Harness (DSH).** It turns a goal and acceptance criteria into a team of independently managed DSH sessions, runs dependency-aware work → review pipelines, validates real Git delivery evidence, and recovers safely from interrupted turns.

> 当前版本 **3.2.0** · 面向 DSH Desktop，默认英文界面，支持中英切换。本文档为中文说明。

## 功能

- **多角色团队**：内置 11 个职位预设（Developer、Reviewer、QA、Product Owner、Tech Lead、UX Designer、QA Engineer、Security Engineer、DevOps / SRE、Technical Writer、Delivery Manager），可新增、改名、改职责或删除自定义岗位。
- **一次组队，自动建会话**：在 Team builder 里填写目标、验收标准、各岗位人数，即可创建团队专属 DSH 会话并启动任务；不占用历史会话。
- **工作流编排**：支持多阶段 `work` / `review`、任务依赖 DAG、优先级、资源锁与按写域并发。
- **真实交付校验**：READY 时采集 Git 工作区变更、内容 hash、写域与测试结果；审查前若交付内容被改动（漂移）则作废并重新取证。
- **可靠恢复**：回合结束由 DSH 事件驱动；失败可重试、熔断、重入队；结果未知的任务不会被盲目重发，交给人工确认。
- **任务台**：输入框 dock 显示版本与进行/完成摘要；右侧抽屉提供岗位、组队、任务、交付/审核、事件、归档与清理。
- **本地优先**：无遥测、无外部服务；任务状态保存在本机用户目录。

## 要求

- DSH Desktop，当前实测版本 `0.3.0-rc.2`（插件使用 DSH 宿主 API，其他版本可能需要适配）。
- Node.js 22+（DSH 自带运行环境；仅运行测试时需要本机 Node）。
- Git 在 PATH 中，用于交付取证与测试。

## 安装

### 通过 DSH 插件界面

1. 将本仓库克隆或下载到本机目录，例如 `git clone https://github.com/kongdazhong/AgentCoord.git`。
2. 在 DSH 中打开 **Plugins / 插件 → Add plugin**，选择该目录。
3. 确认 AgentCoord 已启用，然后刷新页面或重启 DSH Desktop。
4. 无需 `npm install` 或构建步骤；插件没有第三方运行时依赖。

### 手动启用（桌面 profile）

在 DSH profile 的 `package.json` 中添加依赖：

```json
"agentcoord": "link:/absolute/path/to/AgentCoord"
```

并将 `"agentcoord"` 加入 `dsh.profile.bundles`。重新加载/重启 DSH 生效。
在 DSH 的 `plugin_manager` 中也可以先禁用再启用 `agentcoord` 来重新加载插件。

## 使用

1. 在普通会话里发送 `/agentcoord` 一次，可将入口固定到该会话的输入框 dock；团队会话会自动显示入口。
2. 点击 **AgentCoord** 在右侧打开任务台。dock 只显示版本号，例如 `● v3.2  Active 0 · Done 0  AgentCoord`。
3. 在 **Role presets** 中维护岗位职责（岗位只是职责描述，不绑定人数或会话）。
4. 在 **Team builder** 中选择每个岗位的人数，填写目标与验收标准，点击 **Build & start**。AgentCoord 会创建团队专属会话并调度任务。
5. 执行会话调用 `agentcoord_submit` 提交 `READY` 或 `HOLD` / `BLOCKED`；审核会话提交 `PASS` / `FIX` / `HOLD` / `BLOCKED`。
6. 任务卡片保留暂停、继续、重试、取消、归档及交付/事件明细。在 **Archived** 筛选页可清除已归档的终态任务（需再次确认，不可恢复）。
7. 抽屉右上角有 **中文 / English** 按钮，点击即可切换整套界面并记住选择；默认英文。输入框 dock 不显示语言按钮。

## 工具与接口

### `agentcoord_submit`

由被派发的执行或审核会话调用：

```json
{
  "taskId": "任务 ID（派发消息中给出的 UUID）",
  "kind": "READY | HOLD | BLOCKED | PASS | FIX",
  "summary": "结论摘要（必填）",
  "findings": "审核依据或整改要求（FIX 及有依据的 PASS 建议填写）"
}
```

提交必须匹配当前租约、阶段与回合；迟到、重复或越权提交会被拒绝。接受后宿主结束当前回合并在真实 `turn/end` 之后推进任务。

### `agentcoord_team`

供主控 Agent 自主组队使用：

- `{ "action": "status" }`：查看岗位、团队、任务摘要与设置。
- `{ "action": "plan", "plan": { ... } }`：只做校验与规范化，返回 `planDigest`，无副作用。
- `{ "action": "apply", "plan": { ... }, "planDigest": "..." }`：校验后创建团队与托管会话，默认立即入队执行。

团队计划结构：

```json
{
  "requestId": "feature-42-v1",
  "name": "订单查询",
  "mode": "provision",
  "controller": { "responsibility": "产品经理" },
  "team": [
    { "key": "dev", "name": "Developer", "target": 2 },
    { "key": "qa", "name": "QA", "target": 1 }
  ],
  "limits": { "maxWorkers": 3, "maxInFlight": 3 },
  "brief": { "goal": "完成订单查询", "acceptance": "有可验证的测试与交付证据" },
  "tasks": [
    {
      "key": "api",
      "title": "查询接口",
      "goal": "实现并测试查询接口",
      "scopes": ["src/api/orders"],
      "stages": [
        { "role": "dev", "mode": "work", "output": "git" },
        { "role": "qa", "mode": "review" }
      ]
    }
  ]
}
```

`mode: "lazy"` 可按需创建会话；`provision` 会预建目标人数。阶段 `output` 支持 `git` 与 `report`。完整字段以运行中的校验结果为准。

### 面板与本地接口

- 面板通过本机回环 HTTP 路由 `POST /api/agentcoord2` 与 DSH 宿主通信，JSON body 为 `{ "sessionId", "query" }`。
- 接口会校验 Host/Origin 与调用该接口的会话确实是当前工作区存活的顶层会话；面板轮询不会写入会话转录。
- 任务的完整状态（包括目标、交付证据等）只保存在本机：`~/.agentcoord/v2/<profile>/board-<workspace-hash>.json`。不要把这些文件提交到公开仓库。

## 模型、权限与安全

- AgentCoord 创建的托管团队会话固定使用 DSH 的 `oai/deepseek-v4.1-flash`（通过 DSH 的 provider/model 配置解析）；不可用时任务会明确阻塞，不会静默换模型。其他模型/provider 需自行修改宿主配置并验证。
- 托管会话使用 `danger-full-access` 与 `approval: never`，以便无人值守地完成工作。提示词会约束写域和验收流程，但**不是操作系统级沙箱**；只应在受信任的工作区使用，并自行审阅交付。
- 本插件不发起外部网络请求、不收集遥测。DSH 自身的模型调用、插件市场及其他扩展的行为不在本插件范围内。

## 本地开发与测试

```bash
node --test test/*.test.js
# 或
npm test
```

当前结果：**55 / 55 通过**（2026-12-17）。测试在临时 Git 仓库与 mock DSH 上运行，不修改真实项目或桌面 profile 数据。

### 目录结构

| 路径 | 作用 |
| --- | --- |
| `index.js` | DSH 宿主适配：命令、工具注册、事件监听、本地面板 RPC、会话创建/恢复、交付校验与调度定时器 |
| `client.js` | DSH Web/Desktop 输入框 dock 与右侧任务台（无额外构建，直接注入界面） |
| `lib/engine.js` | 纯 Node 编排状态机：队列、依赖、多阶段流程、重试、熔断与恢复 |
| `lib/team-plan.js` | 团队计划校验、摘要与报告结构校验 |
| `lib/evidence.js` | Git 工作区变更、hash、写域与交付漂移取证 |
| `lib/store.js` | 按工作区原子写入 JSON 状态 |
| `test/` | 55 个自动化测试（状态机、团队计划、真实临时 Git 取证、mock 宿主集成） |

## 3.2.0 更新摘要

- 界面默认英文；在任务台抽屉右上角用语言按钮切换中英并记住选择，服务端事件文案同步翻译。
- 输入框 dock 精简为版本号 + 状态摘要 + `AgentCoord` 按钮；主按钮与次按钮使用 DSH 主题语义色，修正暗色主题对比度。
- 支持清理已归档的终态任务（`Archived → Purge archived`，需确认）。
- 岗位只保留职责描述；团队可编辑、暂停、删除；团队专属会话自动创建与恢复。
- 多角色/多阶段/依赖 DAG 编排、写域并发、交付证据、漂移检测与安全恢复。
- 55 个自动化测试通过。

## 已知限制

- 依赖 DSH 插件的内部宿主 API，DSH 升级后可能需要适配。
- 不包含模型路由/自动换模型、费用统计、自然语言计划生成、Git worktree 隔离/自动合并、独立守护进程或外部服务。
- 团队最终业务验收仍由人负责；`HOLD`、`BLOCKED`、`delivery_unknown` 需要人工处理。
- 当前编排状态为单进程 Host 的本地 JSON；不适合多用户/多主机共享写入。

## 许可证

[Apache License 2.0](LICENSE)。
