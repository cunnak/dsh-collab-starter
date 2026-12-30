#!/usr/bin/env node
/**
 * dsh-collab-starter 安装与环境自检脚本（纯只读，零外部依赖，要求 Node >= 20）
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const PLUGIN_NAME = 'dsh-collab-starter';
const REQUIRED_PLUGIN_FILES = [
  'plugin.json',
  path.join('rules', 'AGENTS.md'),
  path.join('agents', 'dsh-watcher.md'),
  path.join('skills', 'dsh-collab', 'SKILL.md'),
  path.join('skills', 'team', 'SKILL.md'),
  path.join('skills', 'setup-team', 'SKILL.md'),
];
const OWN_SKILLS = ['dsh-collab', 'team', 'setup-team'];
const OWN_AGENTS = ['dsh-watcher'];

function parseArgs(argv) {
  const opts = { home: os.homedir(), json: false, help: false };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--json') opts.json = true;
    else if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--home' && argv[i + 1]) opts.home = path.resolve(argv[++i]);
    else throw new Error(`未知或缺少值的参数: ${a}`);
  }
  return opts;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('用法: node scripts/doctor.mjs [--home <dir>] [--json]');
    return;
  }

  const checks = [];
  const add = (id, status, detail, hint = '') => checks.push({ id, status, detail, hint });

  // 1. Node version
  const major = Number(process.versions.node.split('.')[0]);
  if (major >= 20) {
    add('node-version', 'PASS', `Node.js v${process.versions.node} (>= 20)`);
  } else {
    add('node-version', 'FAIL', `Node.js v${process.versions.node} 低于 20`, '请升级到 Node.js >= 20');
  }

  // 2. Plugin files & manifest
  const pluginDir = path.join(opts.home, '.gemini', 'config', 'plugins', PLUGIN_NAME);
  if (!fs.existsSync(pluginDir)) {
    add('plugin-installed', 'FAIL', `未找到插件目录: ${pluginDir}`, '运行 node scripts/install.mjs 安装');
  } else {
    const missing = REQUIRED_PLUGIN_FILES.filter((rel) => !fs.existsSync(path.join(pluginDir, rel)));
    if (missing.length > 0) {
      add('plugin-installed', 'FAIL', `插件缺少关键文件: ${missing.join(', ')}`, '重新运行 node scripts/install.mjs');
    } else {
      try {
        const manifest = JSON.parse(fs.readFileSync(path.join(pluginDir, 'plugin.json'), 'utf8'));
        if (manifest.name !== PLUGIN_NAME) {
          add('plugin-installed', 'WARN', `plugin.json name="${manifest.name}" 与目录名不一致`);
        } else {
          add('plugin-installed', 'PASS', `插件目录与 6 项核心文件完整 (${pluginDir})`);
        }
      } catch (err) {
        add('plugin-installed', 'FAIL', `plugin.json 解析失败: ${err.message}`);
      }
    }
  }

  // 3. Global naming conflicts
  const conflicts = [];
  const pluginsRoot = path.join(opts.home, '.gemini', 'config', 'plugins');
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
        if (fs.existsSync(cand)) conflicts.push(`skill:${sk} @ ${dir}`);
      }
      for (const ag of OWN_AGENTS) {
        const cand = path.join(pdir, 'agents', `${ag}.md`);
        if (fs.existsSync(cand)) conflicts.push(`agent:${ag} @ ${dir}`);
      }
    }
  }
  const agentsSkillsRoot = path.join(opts.home, '.agents', 'skills');
  if (fs.existsSync(agentsSkillsRoot)) {
    for (const sk of OWN_SKILLS) {
      const cand = path.join(agentsSkillsRoot, sk, 'SKILL.md');
      if (fs.existsSync(cand)) conflicts.push(`skill:${sk} @ ~/.agents/skills`);
    }
  }
  if (conflicts.length === 0) {
    add('name-conflicts', 'PASS', '未发现全局同名技能/子代理冲突');
  } else {
    add(
      'name-conflicts',
      'WARN',
      `发现 ${conflicts.length} 处同名冲突: ${conflicts.join('; ')}`,
      '在 AGY 中停用重复插件，避免静默覆盖',
    );
  }

  // 4. mcp_config.json
  const mcpPath = path.join(opts.home, '.gemini', 'config', 'mcp_config.json');
  if (!fs.existsSync(mcpPath)) {
    add('mcp-config', 'FAIL', `未找到 ${mcpPath}`, '运行 node scripts/install.mjs 注册 dsh-desktop');
  } else {
    try {
      const mcp = JSON.parse(fs.readFileSync(mcpPath, 'utf8'));
      const entry = mcp?.mcpServers?.['dsh-desktop'];
      if (!entry) {
        add('mcp-config', 'FAIL', 'mcp_config.json 缺少 mcpServers["dsh-desktop"]', '确认键名必须为 dsh-desktop');
      } else {
        const scriptArg = Array.isArray(entry.args) ? entry.args[0] : '';
        if (!scriptArg || !fs.existsSync(scriptArg)) {
          add(
            'mcp-config',
            'FAIL',
            `dsh-desktop 指向的桥接脚本不存在: ${scriptArg || '<空>'}`,
            '先在 DSH 安装启用 dsh-mcp-bridge-server，或重跑 install.mjs --bridge-path',
          );
        } else {
          add('mcp-config', 'PASS', `dsh-desktop 已注册且脚本存在 (${scriptArg})`);
        }
      }
    } catch (err) {
      add('mcp-config', 'FAIL', `mcp_config.json JSON 语法错误: ${err.message}`, 'Windows 路径请用 \\\\ 或 /');
    }
  }

  // 5. DSH bridge runtime file (never print secret values)
  const bridgeRuntime = path.join(opts.home, '.dsh', 'mcp-bridge.json');
  if (!fs.existsSync(bridgeRuntime)) {
    add(
      'dsh-bridge-runtime',
      'WARN',
      `未检测到 ${bridgeRuntime}`,
      '打开 DSH 桌面端并确认插件 dsh-mcp-bridge 已启用',
    );
  } else {
    try {
      const rt = JSON.parse(fs.readFileSync(bridgeRuntime, 'utf8'));
      const hasKeys = typeof rt === 'object' && rt !== null && Object.keys(rt).length > 0;
      if (hasKeys) {
        add('dsh-bridge-runtime', 'PASS', '已检测到 ~/.dsh/mcp-bridge.json（格式有效，敏感字段已隐藏）');
      } else {
        add('dsh-bridge-runtime', 'WARN', '~/.dsh/mcp-bridge.json 内容为空', '重启 DSH 桌面端重新生成');
      }
    } catch (err) {
      add('dsh-bridge-runtime', 'FAIL', `~/.dsh/mcp-bridge.json 解析失败: ${err.message}`);
    }
  }

  // 6. ~/.agents/team.md
  const teamPath = path.join(opts.home, '.agents', 'team.md');
  if (!fs.existsSync(teamPath)) {
    add('team-table', 'WARN', `未找到 ${teamPath}`, '运行 node scripts/install.mjs 或在 AGY 运行 setup-team');
  } else {
    const content = fs.readFileSync(teamPath, 'utf8');
    if (content.includes('<填写>')) {
      add('team-table', 'WARN', '~/.agents/team.md 仍包含 <填写> 占位符', '在 AGY 中运行 setup-team 探测并填入真实模型');
    } else {
      add('team-table', 'PASS', '~/.agents/team.md 已就绪且无未填占位符');
    }
  }

  // 7. Secret hygiene inside installed plugin dir
  const leaked = fs.existsSync(path.join(pluginDir, 'mcp-bridge.json'));
  if (leaked) {
    add('secret-hygiene', 'FAIL', '插件目录中混入了 mcp-bridge.json', '立即从插件目录移除该凭据文件');
  } else {
    add('secret-hygiene', 'PASS', '插件目录无本机凭据文件混入');
  }

  const fails = checks.filter((c) => c.status === 'FAIL').length;
  const warns = checks.filter((c) => c.status === 'WARN').length;

  if (opts.json) {
    console.log(JSON.stringify({ home: opts.home, fails, warns, checks }, null, 2));
  } else {
    console.log(`dsh-collab-starter 自检报告 (home: ${opts.home})`);
    console.log('------------------------------------------------------------');
    for (const c of checks) {
      console.log(`[${c.status.padEnd(4)}] ${c.id}: ${c.detail}`);
      if (c.hint) console.log(`       -> ${c.hint}`);
    }
    console.log('------------------------------------------------------------');
    console.log(`汇总: PASS=${checks.length - fails - warns} | WARN=${warns} | FAIL=${fails}`);
  }

  if (fails > 0) process.exit(1);
}

try {
  main();
} catch (err) {
  console.error(`[ERROR] ${err.message}`);
  process.exit(1);
}
