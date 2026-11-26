# pi-side-agents

[GitHub repository](https://github.com/pasky/pi-side-agents) · [npm package](https://www.npmjs.com/package/pi-side-agents)

**Code in sprints** (using agents *asynchronously*), **not in a marathon** (*sequential* task-by-task flow).

Instead of waiting for one backlog item to finish before starting the next, spin tasks out into single-use child agents as soon as they occur to you. Each child runs in its own **tmux window** and **git worktree**, so you can keep shipping in parallel while maintaining isolation and control (asynchronous does not mean autonomous). Each child is a one-off and lives and dies with its short topic branch and tmux window—no "teams of long-running agents messaging each other" or "role-based subagents" complexity. The workflow is unified, simple, and deterministic.

The most advanced users of AI coding agents have worked like this for a while, but the setup has been a bit daunting. This extension automates the full tmux/worktree/merge lifecycle for you and takes just a few seconds to set up. Plus, side agents can also be spawned and controlled by another agent to orchestrate its own flock of subagents.

**Warning:** You will build a lot more, which means you may run out of context windows and need to take better care of your wellbeing between sprints. Also, for the community's sake, please don't max out Claude subscriptions with Pi—use a Codex model (or APIs) by default.

---

<img width="1512" height="882" alt="image" src="https://github.com/user-attachments/assets/9010be2e-755e-41cc-9b98-312ba3fdd53e" />
(A main Pi agent console: the status line shows the currently operating side-agents. Once an agent entry turns blue, you can switch to the shown tmux window and unblock it. Fire off new ideas with a single /agent command. A new side-agent opens a tmux window in the background and automatically gets its short-lived topic branch, a separate worktree with properly replicated build setup, and merges back to main once you type "LGTM".)

## What it does

- New command `/agent [-model ...] [-mode ...] <task>` to spawn a background child Pi agent.
- Shows active-agent summary with tmux window numbers in the statusline, color-coded by status — a quick-travel map for hopping across side agents one by one (nested agents also see their parent and siblings there).
- New command `/agents` to inspect current agents and clean up stale state.
- New command `/agent-resume` to pick a previously `/quit` side-agent session and reopen it (conversation + branch) in a worktree/tmux window.
- New command `/agent-resume-crashed [all]` to bring back, after a reboot, every crashed side agent of this session in one go. Nested agents are resumed under their resumed parents.
- New skill `agent-setup` to scaffold project-specific lifecycle scripts (flexible worktree initialization and merge process).
- Exposes orchestration _tools_ for parent agents: `agent-start`, `agent-check`, `agent-wait-any`, `agent-send`
- Side agents can delegate further: a side agent may spawn its own side agents (one extra level). They branch off the parent agent's branch, merge back into it, and report to the parent agent only — the main session's notices and statusline stay limited to its direct children.

## Install

```bash
pi install npm:pi-side-agents
```

This registers the extension and skill with Pi. Restart Pi after installing.

## Quick start

<p align="center">
<img width="1003" height="865" alt="image" src="https://github.com/user-attachments/assets/4bad3c72-3672-49a5-acc5-0688ba3cc78f" />
</p>

1. **Run setup once** in your project: `/skill:agent-setup`
   - If you want to change the setup later, or are upgrading this skill and want to get new setup goodies, just re-run the skill with a short prompt.
2. **Spawn asynchronous work items at any point** during your work:
   - `/agent wait, why is weirdMethod doing something-weird?`
   - `/agent -model gpt-5.3-codex add regression tests for auth`
   - `/agent -mode rush fix the typo in the README` (with [pi-amplike](https://github.com/pasky/pi-amplike) modes; the `agent-start` tool takes `mode` too)
   - Keep firing new items as they appear. As a rule of thumb, start all new work via `/agent`, but you can also use it only for ad hoc side questions.
3. **Check progress and attend** to the baby agents:
   - Check the statusline for which agents (by branch and tmux window) are waiting for you.
   - Use `/agents` to get a detailed overview of what's being done right now.
   - Steer the waiting children and work with them as normal Pi instances—just switch tmux windows.
4. If an agent is done, review its work and once happy, confirm by **LGTM, merge**.
   - Recommended: Write `commit your work when done` in your `AGENTS.md`. (You can always tell the agent to amend.)
   - Quickest way to review: ctrl+z, `git show`, `fg` to go back to the baby agent's Pi.
   - Your main worktree should be clean at this point; avoid editing in the main tree while side agents are active.
   - You can also tell your Pi to open GitHub PRs instead of merging locally, if that's what you prefer.
5. The agent will merge its work into your main repo. **Just type `/quit` and move on.**
   - The tmux window closes by itself on a clean exit (it pauses with a press-any-key prompt on failure). Set `PI_SIDE_AGENT_NOCLOSE=1` before starting pi to always get the prompt.
   - Old worktrees are kept around and reused and updated by new agents.
   - Old branches are auto-pruned during reuse by a new agent.
   - You can pause your work on a topic—if you `/quit` before work is merged, the branch will stay around.
   - Pick up a paused topic later with `/agent-resume`: it lists past child sessions from this project's worktrees, then reopens the chosen session with its branch (in place if the worktree is untouched, else preferring the session's original slot, else any free slot; a pruned no-commits branch is recreated from HEAD, unless the session's own slot still holds an unmerged branch the session switched to, which is then resumed in place). Failed/crashed agents (e.g. tmux killed by a reboot) are listed too; resuming one replaces its stale registry record. When the session ends up in a different directory than it originally ran in, a prominent directory-change notice is appended to the child's conversation so it stops targeting the old paths.

<p align="center">
<img width="706" height="364" alt="image" src="https://github.com/user-attachments/assets/212a0fc3-7f84-4889-9eaa-80007280df01" />
</p>

## Requirements

- `tmux`
- Git repository (worktrees enabled)
- Pi configured/authenticated

## Extras

- [`contrib/tmux-switch/`](contrib/tmux-switch/): a tmux window-switcher popup that groups windows by project and shows which agents are working, done (not yet looked at), or idle. It makes it quick to jump between many side agents. Opt-in; see its README for setup.

## Development

Run tests:

```bash
npm run test:unit
npm run test:integration
```

## Docs

- Architecture: `docs/architecture.md`
- Recovery/runbooks: `docs/recovery.md`
- Implementation notes: `docs/todo.md`
