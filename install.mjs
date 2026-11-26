#!/usr/bin/env node
import { spawnSync } from 'node:child_process';
import { constants } from 'node:fs';
import { access, copyFile, lstat, mkdir, mkdtemp, readFile, readdir, realpath, rm, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { basename, dirname, join, resolve } from 'node:path';
import { createInterface } from 'node:readline/promises';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import { detectAgents, installSkills } from 'skills';
import { select } from './select.mjs';

const source = dirname(fileURLToPath(import.meta.url));
const name = 'subagent-driven';
const piPackage = 'npm:pi-subagents@0.80.0';
const harnesses = [
  { id: 'claude-code', label: 'Claude Code', command: 'claude', config: '.claude' },
  { id: 'codex', label: 'Codex', command: 'codex', config: '.codex' },
  { id: 'pi', label: 'Pi', command: 'pi', config: '.pi' },
];
const { values } = parseArgs({ options: {
  agent: { type: 'string', multiple: true }, scope: { type: 'string' },
  'dry-run': { type: 'boolean' }, 'install-pi-extension': { type: 'boolean' }, help: { type: 'boolean' },
} });

async function exists(path) {
  try { return await lstat(path); }
  catch (error) { if (error.code !== 'ENOENT') throw error; }
}

async function onPath(command) {
  const separator = process.platform === 'win32' ? ';' : ':';
  const suffixes = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', '.ps1'] : [''];
  for (const directory of (process.env.PATH ?? '').split(separator).filter(Boolean)) {
    for (const suffix of suffixes) {
      try {
        await access(join(directory.replace(/^"|"$/g, ''), command + suffix), constants.X_OK);
        return true;
      } catch (error) {
        if (!['ENOENT', 'ENOTDIR', 'EACCES', 'EPERM'].includes(error.code)) throw error;
      }
    }
  }
  return false;
}

function configRoot(host, cwd, home, scope) {
  if (scope === 'project') return join(cwd, host.config);
  if (host.id === 'pi') return resolve(process.env.PI_CODING_AGENT_DIR || join(home, '.pi', 'agent'));
  if (host.id === 'codex') return resolve(process.env.CODEX_HOME || join(home, '.codex'));
  return resolve(process.env.CLAUDE_CONFIG_DIR || join(home, '.claude'));
}

async function piConfigured(roots) {
  for (const root of roots) {
    const file = join(root, 'settings.json');
    if (!await exists(file)) continue;
    const config = JSON.parse((await readFile(file, 'utf8')).replace(/^\uFEFF/, ''));
    if ((config.packages ?? []).some((pkg) => /^npm:pi-subagents(?:@[^\s]+)?$/.test(typeof pkg === 'string' ? pkg : pkg?.source))) return true;
  }
  return false;
}

function installPiPackage(scope, cwd) {
  const args = ['install', piPackage, ...(scope === 'project' ? ['--local'] : [])];
  // Windows npm shims are .cmd files. All arguments here are fixed literals.
  const result = process.platform === 'win32'
    ? spawnSync('cmd.exe', ['/d', '/c', ['pi', ...args].join(' ')], { cwd, stdio: 'inherit' })
    : spawnSync('pi', args, { cwd, stdio: 'inherit' });
  if (result.error || result.status !== 0) throw new Error(`Pi could not install ${piPackage}`);
}

async function filesUnder(directory, relative = '') {
  const result = [];
  for (const entry of await readdir(join(directory, relative), { withFileTypes: true })) {
    const name = join(relative, entry.name);
    if (entry.isDirectory()) result.push(...await filesUnder(directory, name));
    else if (entry.isFile()) result.push(name);
    else throw new Error(`Unexpected file type in skill: ${name}`);
  }
  return result;
}

function makeProfile(markdown, host, escalated) {
  if (host === 'claude-code') return markdown;
  const [, frontmatter, body] = markdown.split(/^---\r?\n/m);
  const properties = Object.fromEntries(frontmatter.trim().split(/\r?\n/).map((line) => {
    const i = line.indexOf(':');
    return [line.slice(0, i), line.slice(i + 1).trim()];
  }));
  const id = escalated ? `${name}-escalated-worker` : properties.name;
  const effort = escalated ? 'high' : properties.effort;
  const worker = /-worker$/.test(id);
  const prompt = body.trim().replaceAll('CLAUDE.md', 'AGENTS.md')
    .replace('including when the orchestrator assigns it with an Opus override', 'including when assigned to an escalation')
    .replace('or another Claude session to delegate', 'or another session to delegate');
  if (host === 'codex') {
    return `name = ${JSON.stringify(id)}\ndescription = ${JSON.stringify(properties.description)}\nmodel_reasoning_effort = ${JSON.stringify(effort)}\ndeveloper_instructions = ${JSON.stringify(prompt)}\n`;
  }
  const tools = worker ? 'read, grep, find, ls, bash, edit, write' : 'read, grep, find, ls';
  return `---\nname: ${id}\ndescription: ${JSON.stringify(properties.description)}\nthinking: ${effort}\ntools: ${tools}\nextensions: []\n---\n\n${prompt}\n`;
}

async function installFile(target, content, copySource) {
  const current = await exists(target);
  if (current) {
    if (current.isFile() && (await readFile(target)).equals(content)) return 'current';
    console.log(`Kept existing file: ${target}`);
    return 'kept';
  }
  await mkdir(dirname(target), { recursive: true });
  if (copySource) await copyFile(copySource, target, constants.COPYFILE_EXCL);
  else await writeFile(target, content, { flag: 'wx' });
  return 'installed';
}

async function main() {
  if (values.help) {
    console.log('subagent-driven-install [--agent claude-code|codex|pi ...] [--scope project|global] [--install-pi-extension] [--dry-run]');
    return;
  }
  const cwd = process.cwd();
  const home = homedir();
  const interactive = process.stdin.isTTY && process.stdout.isTTY;
  const detection = await detectAgents({ cwd, config: { agents: { include: harnesses.map((host) => host.id) } } });
  const detected = new Set(detection.agents.map((agent) => typeof agent === 'string' ? agent : agent.id));
  const installed = await Promise.all(harnesses.map(async (host) => detected.has(host.id) || await onPath(host.command)));
  let selected;
  if (values.agent) {
    const ids = new Set(values.agent.flatMap((item) => item.split(',')));
    if ([...ids].some((id) => !harnesses.some((host) => host.id === id))) throw new Error('Unknown harness. Choose claude-code, codex or pi.');
    selected = harnesses.filter((host) => ids.has(host.id));
  } else if (interactive) {
    const indexes = installed.flatMap((present, i) => present ? [i] : []);
    const choices = await select('Coding harnesses', harnesses.map((host, i) => `${host.label}${installed[i] ? ' (detected)' : ''}`), indexes, true);
    if (!choices) return console.log('Cancelled.');
    selected = choices.map((i) => harnesses[i]);
  } else {
    throw new Error('Choose harnesses with --agent in a non-interactive terminal.');
  }
  if (!selected.length) return console.log('No harnesses selected.');
  let scope = values.scope;
  if (!scope && interactive) {
    const choice = await select('Install scope', ['This project', 'Global (all projects)'], [0]);
    if (!choice) return console.log('Cancelled.');
    scope = choice[0] === 0 ? 'project' : 'global';
  }
  scope ??= 'project';
  if (!['project', 'global'].includes(scope)) throw new Error('Scope must be project or global.');
  const base = scope === 'project' ? cwd : home;
  const skillRoot = (host) => host.id === 'claude-code'
    ? join(configRoot(host, cwd, home, scope), 'skills', name) : join(base, '.agents', 'skills', name);
  const profiles = (host) => join(configRoot(host, cwd, home, scope), 'agents');
  const pi = selected.find((host) => host.id === 'pi');
  const needPi = pi && !await piConfigured([configRoot(pi, cwd, home, scope), configRoot(pi, cwd, home, 'global')]);
  for (const host of selected) console.log(`${host.label}: ${skillRoot(host)} · ${profiles(host)}`);
  if (values['dry-run']) {
    if (needPi) console.log(`Pi requires ${piPackage}.`);
    return;
  }
  if (needPi && !values['install-pi-extension']) {
    if (!interactive) throw new Error('Pi requires pi-subagents; pass --install-pi-extension to allow installing it.');
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    const answer = await prompt.question(`Install ${piPackage} for Pi in ${scope} scope? [y/N] `);
    prompt.close();
    if (!/^y(?:es)?$/i.test(answer.trim())) {
      selected = selected.filter((host) => host.id !== 'pi');
      console.log('Pi skipped.');
    }
  }
  if (!selected.length) return;
  if (needPi && selected.includes(pi)) installPiPackage(scope, cwd);

  const temporaryRoot = await realpath(tmpdir());
  const staging = await mkdtemp(join(temporaryRoot, `${name}-`));
  try {
    const result = await installSkills(source, {
      cwd: staging, skills: [name], agents: ['universal'], mode: 'copy',
      lockfile: false, telemetry: false, duplicates: 'error', symlinks: 'reject',
    });
    if (result.failed.length) throw new Error(result.failed.map((failure) => failure.message).join('\n'));
    const staged = join(staging, '.agents', 'skills', name);
    const skillFiles = await filesUnder(staged);
    if (!skillFiles.includes('SKILL.md')) throw new Error('The skill staging directory is empty.');
    const bundledAgents = join(staged, 'agents');
    const agentFiles = (await readdir(bundledAgents)).filter((file) => /^subagent-driven-\w+\.md$/.test(file));
    if (agentFiles.length !== 5) throw new Error('Expected five bundled agent definitions.');
    let kept = 0;
    for (const directory of new Set(selected.map(skillRoot))) {
      const existing = await exists(directory);
      if (existing) {
        const installed = await readFile(join(directory, 'SKILL.md')).catch((error) => {
          if (error.code !== 'ENOENT') throw error;
        });
        const reference = await readFile(join(staged, 'SKILL.md'));
        if (!installed?.equals(reference)) {
          console.log(`Kept existing skill: ${directory}`);
          kept++;
          continue;
        }
        if (existing.isSymbolicLink()) continue;
      }
      for (const file of skillFiles) {
        const origin = join(staged, file);
        kept += Number(await installFile(join(directory, file), await readFile(origin), origin) === 'kept');
      }
    }
    for (const host of selected) {
      const destination = profiles(host);
      for (const file of agentFiles) {
        const content = await readFile(join(bundledAgents, file), 'utf8');
        const ext = host.id === 'codex' ? '.toml' : '.md';
        kept += Number(await installFile(join(destination, file.replace(/\.md$/, ext)),
          Buffer.from(makeProfile(content, host.id, false))) === 'kept');
        if (host.id !== 'claude-code' && file.endsWith('-worker.md')) {
          kept += Number(await installFile(join(destination, `${name}-escalated-worker${ext}`),
            Buffer.from(makeProfile(content, host.id, true))) === 'kept');
        }
      }
    }
    console.log(`Setup complete for ${selected.map((host) => host.label).join(', ')}.${kept ? ` Preserved ${kept} existing entries.` : ''}`);
  } finally {
    const resolved = await realpath(staging);
    if (resolved !== staging || dirname(resolved) !== temporaryRoot || !basename(resolved).startsWith(`${name}-`)) {
      throw new Error('Temporary-directory cleanup target changed.');
    }
    await rm(resolved, { recursive: true, force: true });
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
