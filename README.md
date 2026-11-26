# Subagent-driven for Claude Code

The main conversation plans, delegates, and reviews. Specialized subagents explore, research, implement, and verify without delegating again. The skill coordinates changes to shared files, preserves existing edits, and checks results before reporting completion.

## Install

```text
npx skills add AleixRocal/subagent-driven
```

Select Claude Code when the installer asks for an agent. Choose a global installation to use the skill in every project, or a project installation to use it only in the current directory.

The skill works with Claude Code’s built-in `general-purpose` agent. For the five named roles and their tool restrictions, also copy the Markdown files from [`agents/`](agents/) to `~/.claude/agents/` for a global installation or `.claude/agents/` for a project installation. Start a new Claude Code conversation after installing.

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

The skill reads the current conversation’s permissions and uses the models available to that session. Caveman, Ponytail, RTK, and Graphify are optional. The packaged roles do not require custom MCP servers. See the [Claude Code subagent documentation](https://code.claude.com/docs/en/sub-agents) for supported models and effort controls.
