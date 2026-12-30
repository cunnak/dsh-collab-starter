---
name: dsh-collab
description: 调用本机 DSH（DeepSeek Harness）桌面端（MCP dsh-desktop）协作干活的标准启动与交付协议。用于通过 dsh-desktop 创建/复用会话、分配写代码或复杂研究任务、配置工作区/模型/权限/审批归属与智能体团队协作，以及交付后的独立审查与打回。
---

# DSH Desktop 协作启动协议

通过 MCP `dsh-desktop` 驱动本机运行中的 DSH 桌面端前，按本协议完成分流、探测、前置确认与交付验收。

## 1. 触发分流

- **轻量只读快路径**（同时满足：单次只读查询/读代码、不改文件、不新建长期会话）：
  - 自动匹配当前工作区或已有只读会话，沿用 `~/.agents/team.md` 默认模型（无表时从 `dsh_list_capabilities` 实时选）、默认主预设、`permissionPreset: "read-only"`、`interactionMode: "auto"`。
  - 一句话报备所用工作区与模型后直接执行，**不弹前置表单**。
- **完整前置问答路径**（满足任一：新建会话、写代码/改文件、跨工作区、多步复杂任务、或用户明确要求配置 DSH）：
  - 必须先执行「第 2 步自动探测」，再执行「第 3 步一轮必问确认」，未确认前不派发写任务。

## 2. 启动前自动探测（只读，不让用户背 ID）

并发调用以下只读工具（若报离线/不可达，立即提醒用户先打开 DSH 桌面端并确认 `dsh-mcp-bridge` 插件已启用，然后停止）：
1. `dsh_list_workspaces` — 拉取已注册工作区列表。
2. `dsh_list_sessions` — 拉取最近活跃会话（关注当前工作区与带 `reuseKey` 的会话）。
3. `dsh_list_capabilities` — 拉取实时可用模型、推理档位与预设（用于核验 ID 有效性与兜底另选）。
4. 若涉及写任务，检查目标仓库 `git status`（只读）。

**探测结果降噪与异常兜底**：
- **工作区**：优先置顶与当前 AGY 工作目录匹配的项 + 按 `updatedAt` 排序的最近活跃 Top 5；其余收折为「其他目录 / 新建目录」。
- **会话**：目标工作区仅列出最近 3 条活跃或有 `reuseKey` 的会话，绝不全量倾倒历史列表。
- **Agent 预设**：平时沿用默认主预设不反复问；仅在用户主动点名切换时展示主预设，过滤 `*-child-*`、`expert-team-*` 等内部子预设。
- **`dsh_list_capabilities` 异常兜底**：若因 DSH / `dsh-mcp-bridge-server` 版本差异导致 `dsh_list_capabilities` 报错或返回空模型列表，不强行盲猜模型 ID；优先读取 `~/.agents/team.md` 已验证配置，无表时提示用户检查 `dsh-mcp-bridge-server` 版本或手动提供 `provider`、`model` 与 `reasoningEffort`。

## 3. 必问前置确认（合并为 1 轮提问，优先用 `ask_question`）

向用户一次确认以下 **5 项必问内容**：

1. **工作区 & 会话归属**（`workspaceId` / `cwd` + `reuseKey` / `ephemeral` / `resetOnReuse`）
   - 在哪个工作区/目录工作？
   - **复用已有项目会话**（稳定 `reuseKey`）/ **重置同 key 旧会话**（`resetOnReuse: true`）/ **新建一次性临时会话**（`ephemeral: true`，完事即归档）。
2. **权限 & 起手动作**（`permissionPreset` + `planMode`）
   - `read-only`（只读分析/审计）
   - `workspace-write` + `planMode: true`（先出方案拍板再改文件）
   - `workspace-write` + `planMode: false`（直接改代码）
   - `danger-full-access`（高危全权限，默认不推荐，需显式选择）
3. **模型 & 推理档位**
   - 若 `~/.agents/team.md` 已配置且非空，优先把表中的主力编码、极短单轮/异构兜底、前端备选、轻量杂活列为选项，并严格使用表中校验过的 `provider`、`model` 与合法 `reasoningEffort`。
   - 若 `~/.agents/team.md` 不存在或仍为占位模板，直接从本次实时 `dsh_list_capabilities` 返回的模型列表里给出候选，并建议任务后运行 `setup-team` 固化。
4. **审批归属**（`interactionMode`）
   - `ui`：在 DSH 桌面端弹窗由用户亲自批（最安全，切走时会等待点击）
   - `mcp`：由 AGY 拦截审核或转达给用户
   - `auto-approve`：工具审批自动放行，开放问题仍走 `auto`
   - `auto`：默认自动策略
5. **是否启用智能体团队协作**
   - **否**（默认单智能体执行）
   - **是**（启用 DSH 智能体团队协作）：
     - 会话创建/配置后，使用 `dsh_run_command` 发送 `/agent-teams <任务目标>`（若用户指定角色化专家团则走 `/team <任务目标>`），并用 `dsh_get_session` 核查 `projections.agentTeam.enabled`。
     - **MCP 边界兜底**：若 `dsh-mcp-bridge-server` 未暴露直接切换 `agentTeam.enabled` 开关的参数且实测未置为 `true`，明确提醒用户在 DSH 桌面端模型面板手动打开「启用智能体团队协作」滑块，绝不静默假装已开启。

### 条件触发附加项（不满足则跳过）

- **Git 隔离**（仅写任务且目标仓库存在未提交改动或处于主分支时触发）：确认先存档、切新分支/worktree，还是退回只读。
- **自治粒度与验收门禁**（仅跨多文件或高风险改动时触发）：确认拆阶段停下审查还是一次做完统一审，以及验收必跑命令。

## 4. 创建、派活与等待铁律

1. **显式传参**：调用 `dsh_create_session` 时显式传入确认后的 `workspaceId`/`cwd`、`agentPreset`（如有确认）、`model`（含 `provider`/`model`/`reasoningEffort`）、`permissionPreset`、`planMode`、`interactionMode`，以及 `reuseKey` 或 `ephemeral: true`。
2. **首条消息自包含**：新会话没有 AGY 上下文，首条消息必须写清任务背景、绝对路径、禁碰边界与可核验的验收标准。
3. **等待落定（分流 + 防轮询税铁律）**：
   - **参数硬底线**：任何 `dsh_send_message`（`wait: true`）或 `dsh_wait_session` 调用**必须显式传入 `timeoutMs: 150000`（2.5 分钟）与 `maxMessages: 20`**；严禁省略 `timeoutMs`（会退回 30s 默认值），也严禁传 `>= 180000`（AGY MCP 硬超时为 3 分钟）。
   - **短任务（预估 ≤ 2 分钟：只读查询、单次盲审、极小修补）**：主控直接 `dsh_send_message(wait: true, timeoutMs: 150000, maxMessages: 20)` 一次拿回结果；若首片仍 `turnSettled: false`，立刻切给 `dsh-watcher` 接管。
   - **长任务（预估 > 2 分钟：跨文件编码、全量测试、多步改造）**：主控 `dsh_send_message(..., wait: false)` 派单后，**禁止在主控大上下文里循环调 `dsh_wait_session`**，立即派常驻轻量代理 `invoke_subagent(TypeName="dsh-watcher", Model="flash", Role="DSH Watcher", Prompt="盯住 sessionId=...，起始 afterSeq=...，强制 timeoutMs=150000、maxMessages=20，直至 turnSettled=true、input-required 或 rate-limited 后回传精简摘要")`（优先按 `~/.agents/team.md` 中的轻量模型传 `Model`；若 `Model="flash"` 报模型不可用，省略 `Model` 回退默认继承；若当前会话尚未加载 `dsh-watcher`，可按需 `define_subagent` 一个 `EnableMCPTools: true` 的只读看门代理兜底）。
   - **429 / 限流自动降级闭环**：若短任务直等或 `dsh-watcher` 返回 `status: "rate-limited"`（匹配 `429`、`access_rejected`、`code 4011`、`U002`、`usage exceeds frequency limit`、`quota`），AGY 主控按 `~/.agents/team.md` 中的备胎顺位调用 `dsh_configure_session(sessionId, model=...)` 切换（优先同家族备胎 → 再跨家族备胎）并重发/续跑上一条指令（**单任务最多自动切换 2 次**）。切换时保持合法 `reasoningEffort`，并在交付结果里注明「原通道限流，已自动切至 `<newModel>`」；若 2 次切换后仍失败，停下并附原始报错与 reset 时间。
   - **交互与落定闭环**：若看门代理回报 `input-required`，主控处理或转达用户并调用 `dsh_respond_interaction`，再用 `send_message` 让同一 `dsh-watcher` 继续守，直到 `reason: "idle"` 且 `turnSettled: true` 才算本轮结束；仅在无子代理环境下改用 `schedule(DurationSeconds=180~300)` 休眠后复查。
4. **卫生与安全禁区**：
   - 严禁同仓并发写；**严禁对 `~/.dsh/` 执行任何写或清理操作**。
   - 一次性 `ephemeral` 会话完成后调用 `dsh_archive_session` 归档。
5. **阶段独立审查与打回铁律（AGY 强制）**：
   - DSH 完成每阶段任务后，AGY 必须独立审查代码改动、实测验证门禁并排查边界缺陷；发现任何缺陷必须打回 DSH 重修，未独立审查严禁直接向用户交差。
