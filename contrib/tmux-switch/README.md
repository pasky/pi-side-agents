# tmux-switch — window switcher that shows which agents need you

With several side agents running, it's hard to know which tmux window to visit next. `tmux-switch` is a full-screen fzf popup that:

- groups windows by project, folding `<repo>-agent-worktree-N` side-agent worktrees into their repo (shown as `⎇N`)
- colors each pi window by agent state: `● working`, **`✔ done`** (finished, not yet looked at), `○ idle`, with time since the last change
- lays out side agents as a tree under the window that spawned them (the main pi session, or a parent agent). Agents spawned by another agent are dimmed and left out of the project counts. They report to their parent, not to you, so a finished grandchild doesn't look like it's waiting for you. The parent comes from the `@side_agent_parent_window`/`@side_agent_id`/`@side_agent_parent` window options that pi-side-agents sets on agent windows. Windows created before those options existed fall back to the project's `.pi/side-agents/registry.json`, or go under the project's main pi window when there is exactly one
- shows the pi session summary, a live pane preview, and per-project `✔`/`●` counts

Keys: `j/k` move, `J/K` next/prev project, `g/G` top/bottom, `C-d/C-u` half page, `l`/`Enter` switch, digits jump to a window number, `/` search, `C-/` toggle preview, `q`/`Esc` quit.

## Pieces

| File | Role |
|---|---|
| `tmux-agent-state.ts` | pi extension: publishes `@agent_state` (`working`/`done`/`idle`), `@agent_since` and `@pi_session` as tmux window options |
| `tmux-agent-seen` | tmux hook helper: turns `done` into `idle` once you've visited the window |
| `tmux-switch` | the popup (Python via `uv run --script`, driving `fzf`) |
| `tmux-switch-action` | fast per-keystroke helper for fzf; must be in the same directory as `tmux-switch` |
| `tmux-snapshot` | snapshots windows on every popup; `restore` brings them back after a reboot, `topics` lists in-flight work (below) |

Requires `tmux` ≥ 3.3 (`display-popup -B`), a recent `fzf` (tested with 0.74; uses `--gutter`), and `uv`.

## Setup

1. Put the scripts on your PATH, e.g. symlink them into `~/bin`:

   ```bash
   d=$(npm root -g)/pi-side-agents/contrib/tmux-switch   # or wherever your copy lives
   ln -s "$d"/tmux-switch "$d"/tmux-switch-action "$d"/tmux-snapshot "$d"/tmux-agent-seen ~/bin/
   ```

2. Load the extension in pi, e.g. by symlinking it into `~/.pi/agent/extensions/`:

   ```bash
   ln -s "$d"/tmux-agent-state.ts ~/.pi/agent/extensions/
   ```

   It does nothing outside tmux and outside the interactive TUI.

3. Add to `~/.tmux.conf`:

   ```tmux
   # window switcher popup (the default choose-window stays available on prefix-w)
   unbind '"'
   bind '"' display-popup -B -E -w 100% -h 100% "~/bin/tmux-switch '#{session_name}'"

   # "done" (finished, unseen) becomes "idle" once you visit the window
   set-hook -g session-window-changed 'run-shell -b "~/bin/tmux-agent-seen \"#{hook_session_name}\""'
   ```

   Then run `tmux source ~/.tmux.conf`.

## Reboot recovery and in-flight topics: `tmux-snapshot`

Every time the popup opens, `tmux-switch` runs `tmux-snapshot save` in the background. It records every window of every session: cwd, project, kind, and how to bring it back:

| kind | recorded | restored as |
|---|---|---|
| `pi` | session file (`@pi_session`, set by `tmux-agent-state.ts`) and summary | `pi --session <file>`. Without a recorded file: `pi --continue` if it was the only pi in that cwd, else `pi --resume` typed but not run |
| `side-agent` | agent id, parent, session file | not opened by restore itself. The main pi at the top of its tree is started with `PI_SIDE_AGENTS_RESUME_CRASHED=<ids>`, and pi-side-agents resumes the whole tree on startup: own windows, worktrees and branches, nested agents under their resumed parents. If that main pi had already exited (its window is a shell), a new main pi in that window adopts the tree. `--side-agents=skip` leaves it to a manual `/agent-resume-crashed`. `--side-agents=plain` starts an untracked `pi --session` in the worktree |
| `cmd` | foreground command line (from `/proc`) | typed into the shell. Run only with `--run-cmds` |
| `shell` | cwd | a shell in that cwd |

```bash
tmux-snapshot list                    # saved snapshots
tmux-snapshot topics                  # in-flight topics as markdown, grouped by project
tmux-snapshot restore -n              # after a reboot: what would be recreated
tmux-snapshot restore                 # ... and do it (asks first; -y to skip)
```

Snapshots go to `${XDG_STATE_HOME:-~/.local/state}/tmux-snapshot/`. There is one `server-<start time>.json` per tmux server lifetime, overwritten on each save. A new `history/<timestamp>.json` is written whenever the window layout changes, and the newest 200 are kept. By default `restore` uses the newest snapshot from an *earlier* tmux server, so opening the popup after a reboot doesn't make the pre-reboot snapshot unreachable. `restore` skips pi windows whose session is already open. Other windows are skipped while their tmux session already has as many windows in that cwd. You can therefore run `restore` again.

Restored pis come back idle. Each one rereads its session file, so nothing is lost except in-progress turns. Windows of pis started before `tmux-agent-state.ts` published `@pi_session` have no session file until you `/reload` them.

Caveat: a restored main pi marks the side agents whose windows are gone as `crashed`. Since tmux window ids restart from @0 with a new tmux server, it recognizes agent windows by their `@side_agent_id` tag, not by the window id alone. For the same reason, never test `restore` against a scratch tmux server while the real agents are running: the restored parents check the scratch server, don't find the live agents' windows there, and mark the live agents `crashed`.

The `cmd` detection reads `/proc`, so it works on Linux only.
