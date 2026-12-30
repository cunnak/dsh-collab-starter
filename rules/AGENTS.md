# AGY → DSH 协作与工程闸门（随插件启用）

## 一、调用本机 DSH（MCP `dsh-desktop`）

- 仅通过 MCP `dsh-desktop` 驱动本机运行中的 DSH 桌面端（离线时提醒先打开 DSH 并确认 `dsh-mcp-bridge` 插件已启用）；派活前先读 `dsh-collab` 协议（新建会话、写代码、跨工作区或复杂多步任务必走只读探测 + 5 项前置确认）。
- 运行铁律：长期项目用稳定 `reuseKey`，一次性任务设 `ephemeral: true` 并在完成后 `dsh_archive_session`；短活直等与 `dsh_wait_session` **必须显式传 `timeoutMs: 150000` 与 `maxMessages: 20`**（禁省略退回 30s，禁 `>= 180000`）；长活（> 2 分钟）用 `wait: false` 派单后交 `dsh-watcher` 盯至落定（默认 `Model="flash"`，若账号不支持则按 `~/.agents/team.md` 替换或省略 `Model` 继承）；遇 429/限流按 `~/.agents/team.md` 备胎自动切换重试（最多 2 次并报备）；写前必查 `git status`，禁同仓并发写，禁对 `~/.dsh/` 执行写或清理；首条消息须自包含背景、绝对路径、禁碰边界与验收标准。

## 二、三条工程验收闸门

1. **动手前先读决策记录**：设计、选型或派写任务前，先读目标仓库的 `docs/decisions-*.md` 与 `AGENTS.md` / `GEMINI.md` / `DESIGN.md`（若存在）；有冲突先澄清。
2. **DSH 交付必独立审查与打回**：DSH 完成每阶段任务后，AGY 主控必须独立审查 diff、实测门禁并排查边界缺陷；发现缺陷必须打回重修，未独立审过严禁交差。
3. **测试必跑业务闭环**：禁凭编译通过、截图、`typecheck` 或 0 报错交差；验收须覆盖「操作触发 → 真实后端/状态变更 → 结果回显与落盘」端到端闭环。
