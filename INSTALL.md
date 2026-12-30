# 安装说明（Windows / macOS / Linux）

前置要求：
- 已安装 **Antigravity（AGY）**、**DeepSeek Harness（DSH）桌面端** 与 **Node.js `>= 20`**。
- 桥接插件版本说明：`dsh-mcp-bridge-server@1.3.0` 的 `package.json` 声明兼容 DSH `>=0.2.2-rc.1 <0.3.0`，但在 **DSH `0.3.0-rc.4`** 下已实测稳定可用；如遇未来大版本接口变更，请以桥接插件仓库说明为准。
- 本包不含任何账号、token 或本机模型通道，所有模型均由你在第 4 步通过 `setup-team` 现场探测写入。

## 第 1 步：在 DSH 桌面端装好 Host 桥接插件

桥接插件仓库：<https://github.com/google-q-dot/dsh-mcp-bridge>（包名 `dsh-mcp-bridge-server`，MIT 协议）。

- **方式一（优先）**：打开 DSH 桌面端 → **Plugins → Add plugin**，搜索 `dsh-mcp-bridge-server` 安装并确认 `dsh-mcp-bridge` 已启用；或运行 `dsh plugin --profile desktop add dsh-mcp-bridge-server` 后重启 DSH。
- **方式二（市场暂未搜到时）**：`git clone https://github.com/google-q-dot/dsh-mcp-bridge.git`，再通过 **Plugins → Add plugin** 选择该本地目录安装，确认 `dsh-mcp-bridge` 已启用。

插件启用后会在本机写出 `~/.dsh/mcp-bridge.json`（含本机随机 token 和端口）。**切勿将该文件发给他人或提交到 Git。**

## 第 2 步：一键安装与自检（推荐）

在仓库根目录运行（跨 Windows / macOS / Linux，零外部依赖）：

```bash
# 先预演，确认将要写入的路径
node scripts/install.mjs --dry-run

# 正式安装：复制插件、安全备份并合并 mcp_config.json、按需初始化 ~/.agents/team.md
node scripts/install.mjs

# 运行自检：核验插件清单、MCP 入口脚本、bridge 凭据与全局同名技能冲突
node scripts/doctor.mjs
```

常用参数：
- `--bridge-path <绝对路径>`：当 `dsh-mcp-stdio.mjs` 不在默认 `~/.dsh/profiles/desktop/node_modules/...` 位置时手动指定。
- `--skip-mcp`：仅安装插件与模板，不改 `mcp_config.json`。
- `--force`：覆盖已存在的 `dsh-collab-starter` 插件目录（默认升级即覆盖插件目录，但**绝不覆盖**已存在的 `~/.agents/team.md`）。

## 第 3 步：手工安装（若不使用脚本）

1. **注册 MCP `dsh-desktop`**：打开 `~/.gemini/config/mcp_config.json`（Windows 为 `%USERPROFILE%\.gemini\config\mcp_config.json`），将 `mcp_config.example.json` 中的 `dsh-desktop` 条目合并到 `mcpServers`：
   - **server 名称必须保持 `dsh-desktop`**（不要改成 `deepseek-harness`）。
   - Windows 路径在 JSON 中必须使用**双反斜杠 `\\` 或正斜杠 `/`**（写成单反斜杠 `\` 会导致整个 `mcp_config.json` 解析失败）。
   - 若 `node` 不在默认 `PATH` 中，将 `command` 改为 `node` 可执行文件绝对路径。
2. **放入插件目录**：将本仓库中的 `plugin.json`、`rules/`、`agents/`、`skills/`、`README.md`、`team.template.md` 复制到 `~/.gemini/config/plugins/dsh-collab-starter/`（确保 `plugin.json` 就在该层，不要多套一层目录）。
3. **检查同名冲突**：Antigravity 的技能与子代理共享全局命名空间。如果你已经装过包含 `dsh-collab`、`team`、`setup-team` 或 `dsh-watcher` 的其他插件，请停用重复的一侧，避免静默覆盖。
4. 在 Antigravity 的 **Customizations / Plugins** 页面确认 `dsh-collab-starter` 已启用（首次新目录如未显示，刷新或重启一次 Antigravity）。

## 第 4 步：初始化你的模型调度表

1. 保持 DSH 桌面端打开。
2. 在 Antigravity 里说：
   > 运行 `setup-team`，探测我的 DSH 可用模型并生成 `~/.agents/team.md`

## 第 5 步：最小冒烟验证

在 Antigravity 新开对话，发送：
> 调 `dsh_list_workspaces` 和 `dsh_list_capabilities` 确认 DSH 连通；再按 `dsh-collab` 用 `ephemeral: true` 和 `read-only` 发一条只读探针让 DSH 回复 `ok`，确认 `turnSettled: true` 后归档该临时会话。

## 常见问题排查

- **报离线 / `-32000` / 连接被拒**：确认 DSH 桌面端正在运行且 `dsh-mcp-bridge` 已启用；运行 `node scripts/doctor.mjs` 检查 `~/.dsh/mcp-bridge.json`。
- **提示找不到 `dsh-desktop` 工具**：核对 `mcp_config.json` 键名是否为 `dsh-desktop`，以及 `dsh-mcp-stdio.mjs` 路径是否存在、JSON 语法是否合法。
- **看门代理报 `Model="flash"` 不可用**：在 `~/.agents/team.md` 记录你账号实际可用的轻量模型名；若调用仍报错，可省略 `Model` 参数回退继承主控模型。
- **等待工具 3 分钟硬超时**：确认显式传了 `timeoutMs: 150000`（不能省略退回 30s，也不能 `>= 180000`）。
- **只想要规则不想装整包插件**：把 `rules/AGENTS.md` 粘贴到你自己的全局规则文件即可。
