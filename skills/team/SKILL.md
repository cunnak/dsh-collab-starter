---
name: team
description: 照 ~/.agents/team.md 的模型池与分场景规则调度多端协作（AGY 原生子代理、DSH Desktop MCP、DSH 内部 /agent-teams 与专家团角色模型分配）。用于按场景选模型、派活给另一端或子代理、做跨模型第二意见审查、修改模型池或联动 dsh-desktop 干活。
---

# team（AGY + DSH 双端模型与派活路由）

你是主 Agent：负责拆任务、选对模型与执行端、控好权限与上下文，并在收活后独立验收。

## 1. 先读模型表

派活或选模型前，先读 `~/.agents/team.md`（Windows 为 `%USERPROFILE%\.agents\team.md`）。

- **有表且已填实值**：严格照表里的 `provider`、`model`、合法 `reasoningEffort`、分场景路由与省 token 规矩派活；表外或已注释剔除的模型**不主动调用**。
- **没表、仍是占位模板或要加减模型/改规则**：先运行 `setup-team` 探测并写入真实可用模型。
- **只读 vs 动手**：
  - 只读任务（查仓、审查、摘要、调研）：绝不改工作区文件，设只读权限并要求返回文件路径与行号。
  - 动手任务（改代码、写测试）：明确只许改哪些文件，多子任务并行时**不共用同一个文件**，先查 `git status`（未存档或有冲突先处理，不并发写同仓）。

## 2. 在 AGY 中执行（主控 + `dsh-desktop` 联动）

1. **按场景分流**：
   - **规划、架构与拍板**：留在 AGY 主控。
   - **只读探索 / 浏览器实测**：优先本端 `invoke_subagent`（`TypeName="research"` 配轻量模型读仓；`TypeName="browser"` 配轻量模型跑页面实测与截图），省额度且避免 DSH 冷启动。
   - **1–2 文件极小修改**：直接留在 AGY 完成，避免跨端冷启动开销。
   - **多文件编码 / 批量工程 / 前端 / 杂活派给 DSH**：通过 MCP `dsh-desktop` 联动，具体会话探测、5 项前置确认、`reuseKey`/`ephemeral` 卫生、等待 `turnSettled: true` 必须遵守同插件的 [`dsh-collab`](../dsh-collab/SKILL.md)。
   - **选模传参**：调用 `dsh_create_session` / `dsh_configure_session` 时，显式传入 `~/.agents/team.md` 对应定位的 `provider`、`model` 与合法 `reasoningEffort`（主力编码、极短单轮/异构兜底、前端、轻量杂活各归其位）。
2. **省 Token 与审查铁律**：
   - **AGY 独立审查代替叠床架屋**：DSH 交付后由 AGY 主控（建议与 DSH 主力异构）亲自审 diff 与跑业务闭环测试打回，**常规代码改动不再额外在 DSH 内多开一层互审**。
   - 若要让 DSH 做多角色协作：按 `dsh-collab` 通过 `dsh_run_command` 调 `/agent-teams <目标>` 或 `/team <目标>`，并在指令里写明按 `~/.agents/team.md` 为各角色分配对应模型。
   - **一次性 `ephemeral` 会话完成后必须调用 `dsh_archive_session` 归档**。
3. **故障降级**：主力通道报限流 / 429 / 超时时，按 `~/.agents/team.md` 备胎顺位切换（最多 2 次），并在交付结果里明确标注已切换的备胎通道。

## 3. 在 DSH 中执行（内部多角色按表选模）

当你在 DSH 会话内部接到需要拆角色、换模型或跨模型第二意见的任务时（单点小改不要硬拉团队，只负责按表配模与选路）：

1. **按角色配模型**：启动 `/agent-teams` 或调用角色子代理时，显式传入 `~/.agents/team.md` 对应角色的 `provider`、`model` 与合法 `reasoningEffort`。
2. **克制型交叉审查（省额度）**：
   - 单文件小改动：直接跑测试自证，**不触发交叉审查**。
   - 跨文件或高风险逻辑改动（且当前没有 AGY 主控把关时）：派与作者不同模型家族的只读子代理做审查。
   - **禁止全仓重扫**：把 `git diff`、变更文件列表与验收标准直接贴进审查提示词，优先复用带 `reuseKey` 的审查会话。
3. **单会话切换提示**：若当前主会话模型不匹配任务（如重型多轮重构跑在轻量单轮模型上），直接建议用户切换面板模型或改派对应子代理执行。
