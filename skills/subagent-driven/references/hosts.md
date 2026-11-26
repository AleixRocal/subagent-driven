# Codex and Pi routing

For non-Claude hosts, accept a direct `subagent-driven on`, `subagent-driven off` or `subagent-driven task <request>` in conversation. Also accept the host's native skill invocation and its arguments when they are available. An explicit stop applies for the rest of that conversation. In any host, a delegated executor follows its brief directly.

Both hosts use the installed profiles named `subagent-driven-explorer`, `subagent-driven-researcher`, `subagent-driven-worker`, `subagent-driven-reviewer`, and `subagent-driven-advisor`. Use `subagent-driven-escalated-worker` for a fresh escalation. It sets high reasoning with the host's configured provider. Use a stronger model when the operator has selected one and the host accepts a per-run model override. Keep the scope and retry budget from the main skill.

## Codex

Use Codex's native subagent tool, commonly `spawn_agent`, and its available messaging, wait and close or interrupt controls. Pass the installed profile as `agent_type` and a self-contained brief. If the profiles are missing but delegation is available, use `explorer`, `worker` or `default` with the appropriate role and an explicit reasoning effort if the invocation supports it. Use a fresh run for escalation and independent review. Agent profiles set reasoning effort and inherit the configured model and provider. They also inherit the parent permissions. If subagent tooling is unavailable, report the affected assignment as blocked.

Installed Codex profiles set low effort for exploration and research, medium for implementation, and high for advice, review and escalation. For multi-source research, ask for a careful comparison and use a different effort only when the host allows overriding the effective profile settings.

## Pi

Use the `subagent` tool provided by `pi-subagents`. Run a scoped assignment with `agent` set to the profile name and `task` set to the brief. Use foreground assignments (`async: false`) when the next step depends immediately on the output. For background runs, retain each owned run ID and use `action: "status"` and `action: "stop"`; use `action: "resume"` with a focused handoff when appropriate. Use a fresh child context for escalation and independent review. The available model comes from the operator's Pi configuration. Set `thinking` to `medium` for a multi-source research run when the tool supports that override. If the extension or role profiles are missing, report the affected assignment as blocked. Install role profiles through the repository installer.

References. [Codex custom agents](https://developers.openai.com/codex/subagents) · [Pi profiles](https://github.com/nicobailon/pi-subagents/blob/main/docs/agents.md) · [Pi tool reference](https://github.com/nicobailon/pi-subagents/blob/main/docs/tool-reference.md).
