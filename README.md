# Subagent-driven

The main conversation plans, delegates, and reviews. Specialized subagents explore, research, implement, and verify without delegating again. The skill coordinates changes to shared files, preserves existing edits, and checks results before reporting completion.

## Install

```text
npx skills add AleixRocal/subagent-driven
```

Select Claude Code when the installer asks for an agent. Choose a global installation to use the skill in every project, or a project installation to use it only in the current directory.

For a global Claude Code installation without selecting a target in the menu:

```text
npx skills add AleixRocal/subagent-driven --skill subagent-driven --agent claude-code --global
```

On Claude Code versions that support skills-directory plugins, the same command also installs the five [bundled agents](skills/subagent-driven/agents/). Open a new session and run `/subagent-driven`. Claude Code loads the profiles from the skill directory as `subagent-driven:<role>`, so the `skills` CLI can report one installed skill. For project installations, accept Claude Code's workspace trust prompt. The skill can use `general-purpose` when plugins are unavailable.

To configure multiple harnesses or install standalone role files into the harness's native agent directory, use the interactive installer with Node.js 22.20 or later:

```text
npx --yes --package=git+https://github.com/AleixRocal/subagent-driven.git subagent-driven-install
```

Use **↑/↓** to move, **Space** to select or deselect each harness, and **Enter** to continue. The installer preselects the harnesses it detects and asks whether to install in the project or for your user. It preserves existing files. Start a new session in your selected harness after installing.

| Harness | Configuration generated |
| --- | --- |
| Claude Code | Five Markdown agent profiles with Haiku, Sonnet, and Opus routing |
| Codex | Native TOML agent profiles with reasoning effort and the configured model |
| Pi | Markdown profiles with thinking levels and the configured provider model. If `pi-subagents` is absent, the installer asks before installing it |

For scripts, pass `--agent claude-code --agent codex --agent pi --scope project`. Add `--dry-run` to see the target paths without writing. Pass `--install-pi-extension` to authorize the Pi dependency in a non-interactive terminal. The installer uses the [skills library](https://www.skills.sh/docs/cli) for the skill contents and writes the harness profiles separately.

## Update

Update the global installation using the installed skill name.

```sh
npx skills update subagent-driven --global
```

## Use

| Command | Effect |
| --- | --- |
| `/subagent-driven` | Enable strict orchestration for the conversation |
| `/subagent-driven task <request>` | Apply orchestration to one task and its follow-ups |
| `/subagent-driven off` | Turn off orchestration and suppress automatic reactivation in this conversation |

| Role | Model | Default effort |
| --- | --- | --- |
| Explorer | Haiku | `low` |
| Researcher | Haiku | `low`. Use `medium` for reconciling multiple sources |
| Worker | Sonnet | `medium` |
| Reviewer | Sonnet | `high` |
| Advisor | Opus | `high` |
| Escalated worker | Opus | `high` |

The model column applies to Claude Code. Codex and Pi use their configured models and providers. Caveman, Ponytail, RTK, and Graphify are optional. The packaged roles rely on each harness's existing permissions. See the [host routing guide](skills/subagent-driven/references/hosts.md) for Codex and Pi controls.
