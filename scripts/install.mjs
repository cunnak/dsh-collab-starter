#!/usr/bin/env node
/**
 * dsh-collab-starter 跨平台一键安装脚本（Windows / macOS / Linux，零外部依赖，要求 Node >= 20）
 *
 * 行为：
 * 1. 将本插件包复制到 <home>/.gemini/config/plugins/dsh-collab-starter/
 * 2. 安全备份并合并 <home>/.gemini/config/mcp_config.json 中的 dsh-desktop 条目（保留其他 MCP）
 * 3. 若 <home>/.agents/team.md 不存在，则复制 team.template.md 初始化（绝不覆盖已有配置）
 * 4. 扫描全局同名技能/代理冲突并给出清晰提示（绝不修改 ~/.dsh/，绝不手改 AGY config.json）
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const PLUGIN_NAME = 'dsh-collab-starter';
const BUNDLE_ITEMS = [
  'plugin.json',
  'README.md',
  'INSTALL.md',
  'team.template.md',
  'rules',
  'agents',
  'skills',
];
const OWN_SKILLS = ['dsh-collab', 'team', 'setup-team'];
const OWN_AGENTS = ['dsh-watcher'];

function printHelp() {
  console.log(`用法: node scripts/install.mjs [选项]

选项:
  --dry-run             预演模式，只输出将要执行的操作，不改动磁盘
  --home <dir>          覆盖用户主目录（用于沙盒测试，默认 os.homedir()）
  --bridge-path <file>  手动指定 dsh-mcp-stdio.mjs 的绝对路径
  --node-cmd <cmd>      MCP 启动命令（默认当前 Node 绝对路径；可传 "node"）
  --skip-mcp            跳过合并 mcp_config.json
  --skip-team           跳过初始化 ~/.agents/team.md
  -h, --help            显示帮助
`);
}

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    home: os.homedir(),
    bridgePath: '',
    nodeCmd: process.execPath,
    skipMcp: false,
    skipTeam: false,
    help: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--skip-mcp') opts.skipMcp = true;
    else if (a === '--skip-team') opts.skipTeam = true;
    else if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--home' && argv[i + 1]) opts.home = path.resolve(argv[++i]);
    else if (a === '--bridge-path' && argv[i + 1]) opts.bridgePath = path.resolve(argv[++i]);
    else if (a === '--node-cmd' && argv[i + 1]) opts.nodeCmd = argv[++i];
    else throw new Error(`未知或缺少值的参数: ${a}`);
  }
  return opts;
}

function ensureNodeVersion() {
  const major = Number(process.versions.node.split('.')[0]);
  if (!Number.isFinite(major) || major < 20) {
    throw new Error(`需要 Node.js >= 20，当前版本为 v${process.versions.node}`);
  }
}

function copyRecursive(src, dst) {
  const stat = fs.statSync(src);
  if (stat.isDirectory()) {
    fs.mkdirSync(dst, { recursive: true });
    for (const entry of fs.readdirSync(src)) {
      copyRecursive(path.join(src, entry), path.join(dst, entry));
    }
  } else {
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    fs.copyFileSync(src, dst);
  }
}

function findConflicts(homeDir) {
  const conflicts = [];
  const pluginsRoot = path.join(homeDir, '.gemini', 'config', 'plugins');
  if (fs.existsSync(pluginsRoot)) {
    for (const dir of fs.readdirSync(pluginsRoot)) {
      if (dir === PLUGIN_NAME) continue;
      const pdir = path.join(pluginsRoot, dir);
      try {
        if (!fs.statSync(pdir).isDirectory()) continue;
      } catch {
        continue;
      }
      for (const sk of OWN_SKILLS) {
        const cand = path.join(pdir, 'skills', sk, 'SKILL.md');
        if (fs.existsSync(cand)) {
          conflicts.push(`Skill "${sk}" 已存在于其他插件目录: ${cand}`);
        }
      }
      for (const ag of OWN_AGENTS) {
        const cand = path.join(pdir, 'agents', `${ag}.md`);
        if (fs.existsSync(cand)) {
          conflicts.push(`Agent "${ag}" 已存在于其他插件目录: ${cand}`);
        }
      }
    }
  }
  const agentsSkillsRoot = path.join(homeDir, '.agents', 'skills');
  if (fs.existsSync(agentsSkillsRoot)) {
    for (const sk of OWN_SKILLS) {
      const cand = path.join(agentsSkillsRoot, sk, 'SKILL.md');
      if (fs.existsSync(cand)) {
        conflicts.push(`Skill "${sk}" 已存在于 ~/.agents/skills: ${cand}`);
      }
    }
  }
  return conflicts;
}

function stamp() {
  return new Date().toISOString().replace(/[:.]/g, '-');
}

function main() {
  ensureNodeVersion();
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    printHelp();
    return;
  }

  const tag = opts.dryRun ? '[DRY-RUN]' : '[APPLY]';
  const defaultBridge = path.join(
    opts.home,
    '.dsh',
    'profiles',
    'desktop',
    'node_modules',
    'dsh-mcp-bridge-server',
    'bin',
    'dsh-mcp-stdio.mjs',
  );
  const bridgePath = opts.bridgePath || defaultBridge;
  const targetPluginDir = path.join(opts.home, '.gemini', 'config', 'plugins', PLUGIN_NAME);
  const mcpConfigPath = path.join(opts.home, '.gemini', 'config', 'mcp_config.json');
  const teamMdPath = path.join(opts.home, '.agents', 'team.md');

  console.log(`${tag} 目标主目录: ${opts.home}`);

  // 1. Copy plugin files
  if (opts.dryRun) {
    console.log(`${tag} 将同步插件目录: ${targetPluginDir}`);
    console.log(`          包含资产: ${BUNDLE_ITEMS.join(', ')}`);
  } else {
    fs.mkdirSync(targetPluginDir, { recursive: true });
    for (const item of BUNDLE_ITEMS) {
      const src = path.join(REPO_ROOT, item);
      const dst = path.join(targetPluginDir, item);
      if (!fs.existsSync(src)) {
        throw new Error(`源包缺少必要文件/目录: ${src}`);
      }
      if (fs.existsSync(dst)) {
        fs.rmSync(dst, { recursive: true, force: true });
      }
      copyRecursive(src, dst);
    }
    console.log(`[OK] 已安装插件到: ${targetPluginDir}`);
  }

  // 2. Merge mcp_config.json safely
  if (opts.skipMcp) {
    console.log('[SKIP] 已按 --skip-mcp 跳过 mcp_config.json 配置');
  } else {
    let existing = {};
    const existed = fs.existsSync(mcpConfigPath);
    if (existed) {
      const raw = fs.readFileSync(mcpConfigPath, 'utf8').trim();
      if (raw.length > 0) {
        try {
          existing = JSON.parse(raw);
        } catch (err) {
          throw new Error(`现有 ${mcpConfigPath} 不是合法 JSON，已中止以防破坏原配置: ${err.message}`);
        }
      }
    }
    if (typeof existing !== 'object' || existing === null || Array.isArray(existing)) {
      throw new Error(`现有 ${mcpConfigPath} 顶层必须是 JSON 对象`);
    }
    if (!existing.mcpServers || typeof existing.mcpServers !== 'object' || Array.isArray(existing.mcpServers)) {
      existing.mcpServers = {};
    }

    const desiredEntry = {
      command: opts.nodeCmd,
      args: [bridgePath],
    };
    const prevSerialized = JSON.stringify(existing.mcpServers['dsh-desktop'] ?? null);
    const nextSerialized = JSON.stringify(desiredEntry);

    if (prevSerialized === nextSerialized && existed) {
      console.log(`[OK] mcp_config.json 中的 dsh-desktop 已是最新，无需修改`);
    } else if (opts.dryRun) {
      console.log(`${tag} 将${existed ? '备份并合并' : '新建'} ${mcpConfigPath}`);
      console.log(`          dsh-desktop = ${nextSerialized}`);
    } else {
      fs.mkdirSync(path.dirname(mcpConfigPath), { recursive: true });
      if (existed) {
        const bakPath = `${mcpConfigPath}.bak.${stamp()}`;
        fs.copyFileSync(mcpConfigPath, bakPath);
        console.log(`[BACKUP] 已备份原 MCP 配置到: ${bakPath}`);
      }
      existing.mcpServers['dsh-desktop'] = desiredEntry;
      fs.writeFileSync(mcpConfigPath, `${JSON.stringify(existing, null, 2)}\n`, 'utf8');
      console.log(`[OK] 已写入 dsh-desktop 到: ${mcpConfigPath}`);
    }

    if (!fs.existsSync(bridgePath)) {
      console.log(`[WARN] 未检测到桥接脚本: ${bridgePath}`);
      console.log('       请先在 DSH 桌面端安装并启用 dsh-mcp-bridge-server，或用 --bridge-path 指定实际路径。');
    }
  }

  // 3. Initialize ~/.agents/team.md if missing
  if (opts.skipTeam) {
    console.log('[SKIP] 已按 --skip-team 跳过 ~/.agents/team.md 初始化');
  } else if (fs.existsSync(teamMdPath)) {
    console.log(`[SKIP] 已保留现有模型表（未覆盖）: ${teamMdPath}`);
  } else if (opts.dryRun) {
    console.log(`${tag} 将复制模板到: ${teamMdPath}`);
  } else {
    fs.mkdirSync(path.dirname(teamMdPath), { recursive: true });
    fs.copyFileSync(path.join(REPO_ROOT, 'team.template.md'), teamMdPath);
    console.log(`[OK] 已初始化空白模型表: ${teamMdPath}`);
  }

  // 4. Warn about naming conflicts
  const conflicts = findConflicts(opts.home);
  if (conflicts.length > 0) {
    console.log('\n[WARN] 检测到全局命名空间同名冲突（AGY 中同名项可能发生静默覆盖，建议停用重复的一侧）：');
    for (const c of conflicts) console.log(`  - ${c}`);
  }

  console.log('\n下一步：');
  console.log(`  1. 运行自检: node scripts/doctor.mjs${opts.home !== os.homedir() ? ` --home "${opts.home}"` : ''}`);
  console.log('  2. 刷新或重启 Antigravity，在 Customizations / Plugins 中确认 dsh-collab-starter 已启用');
  console.log('  3. 保持 DSH 桌面端打开，在 AGY 中运行 setup-team 探测并写入你的可用模型');
}

try {
  main();
} catch (err) {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}
