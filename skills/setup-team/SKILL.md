---
name: setup-team
description: 建或改 ~/.agents/team.md 模型与场景调度表：探测 AGY、DSH Desktop（dsh_list_capabilities）及可选 CLI 工具，确认可用通道与模型长短、试跑探针并写回共享配置。用于 setup-team、建模型表、改模型表、增删 team 模型。
---

# 建或改 team 模型表（AGY + DSH 共用）

配置唯一真源：`~/.agents/team.md`（Windows 为 `%USERPROFILE%\.agents\team.md`）。AGY 与 DSH 端 `team` 技能共用此表。

## 步骤

先检查 `~/.agents/team.md` 是否已存在；存在则先读入，只围绕变更点确认。一次只推进一轮清晰问题（每步标出「第 N 步，共 5 步」）：

1. **探测可用端与模型**：
   - **DSH Desktop**：在 AGY 中调用 MCP `dsh_list_capabilities` 拉取实时可用模型列表、`reasoning.efforts` 与预设（若报离线，提醒先打开 DSH 桌面端并确认 `dsh-mcp-bridge` 已启用；若 `dsh_list_capabilities` 因桥接版本报错，请用户提供可用的 `provider`、`model` 与 `reasoningEffort`）。
   - **AGY 本端**：核对当前主控模型与 `invoke_subagent` 实际可用的轻量 `Model`（供 `research`、`browser`、`dsh-watcher` 使用；若账号不支持 `flash`，记明改用值或留空回退默认继承）。
   - **可选外部 CLI**（仅用户明确需要时）：检查本机是否安装对应 CLI。
2. **筛通道与排除项**：
   - 核实哪些 `provider` / 通道真有额度或订阅可用，明确排除不用的模型家族或限流严重通道。
3. **定场景分工与备胎**：
   - 为每个入池模型写清：`provider`、`model`、**实测合法 `reasoningEffort` 枚举**、最擅长场景、不适合场景、同家族/跨家族备胎。
   - 尽量让「主力编码模型」与「AGY 主控 / 审查备选模型」分属不同模型家族，形成异构审校。
4. **定省 Token 与团队规矩**：
   - 确认 AGY → DSH 的独立审查边界、DSH 内部 `/agent-teams` / 专家团角色映射、交叉互审触发阈值与限流降级上限（默认最多自动切 2 次）。
5. **试跑验证并写回 `~/.agents/team.md`**：
   - 对新增或改动过的 DSH 模型，在 AGY 侧用 `dsh_create_session(ephemeral: true, permissionPreset: "read-only", interactionMode: "auto")` 发一条 1 行只读探针，显式传 `timeoutMs: 150000`、`maxMessages: 20`，确认 `turnSettled: true` 且正常回字后立即 `dsh_archive_session` 归档（严禁留下僵尸会话）。
   - 试跑通过且用户确认后，更新 `~/.agents/team.md`（若尚无文件，参考同插件根目录的 `team.template.md` 结构写入），告知生效范围（AGY 与 DSH 即时读表生效）。
