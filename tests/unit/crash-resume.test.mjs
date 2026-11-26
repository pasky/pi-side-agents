/**
 * Reboot recovery:
 * - tmux window ids restart from @0 with a new tmux server, so a registry record's
 *   stale window id may point at an unrelated window; liveness must not trust it.
 * - /agent-resume-crashed picks the current session's crashed agent tree, parents first.
 */

import test from "node:test";
import assert from "node:assert/strict";
import { resolve } from "node:path";

const { __testing } = await import(resolve("extensions/side-agents.ts"));
const { isAgentWindowMatch, selectCrashedTree } = __testing;

const agentStart = "2026-11-18T15:59:41.491Z";
const before = String(Date.parse(agentStart) / 1000 - 3600); // server started an hour before the agent
const after = String(Date.parse(agentStart) / 1000 + 86400); // server (re)started a day later

test("window liveness: a matching (or missing) tag, on a server not younger than the agent", () => {
	assert.equal(isAgentWindowMatch({ id: "@28", serverStart: before, tag: "a1" }, "@28", "a1", agentStart), true);
	// same id and tag after a reboot: another project's agent with the same slug, not this one
	assert.equal(isAgentWindowMatch({ id: "@28", serverStart: after, tag: "a1" }, "@28", "a1", agentStart), false);
	assert.equal(isAgentWindowMatch({ id: "@28", serverStart: before, tag: "other" }, "@28", "a1", agentStart), false);
	// untagged (older version): same server lifetime is fine, a newer server is a reused id
	assert.equal(isAgentWindowMatch({ id: "@28", serverStart: before, tag: "" }, "@28", "a1", agentStart), true);
	assert.equal(isAgentWindowMatch({ id: "@28", serverStart: after, tag: "" }, "@28", "a1", agentStart), false);
	assert.equal(isAgentWindowMatch({ id: "@29", serverStart: before, tag: "a1" }, "@28", "a1", agentStart), false);
	// existence-only check without an agent id
	assert.equal(isAgentWindowMatch({ id: "@28", serverStart: after, tag: "" }, "@28"), true);
});

const MAIN = { depth: 0 };
const S1 = "/s/main-1.jsonl";
const S2 = "/s/main-2.jsonl";
const rec = (id, status, parentAgentId, parentSessionId) => ({ id, status, parentAgentId, parentSessionId });
const agents = [
	rec("a", "crashed", undefined, S1),
	rec("a-kid", "crashed", "a", "/s/a.jsonl"),
	rec("a-grandkid", "crashed", "a-kid", "/s/a-kid.jsonl"),
	rec("a-live-kid", "waiting_user", "a", "/s/a.jsonl"),
	rec("b", "crashed", undefined, S2),
	rec("c", "running", undefined, S1),
	rec("orphan", "crashed", "gone", "/s/gone.jsonl"),
	rec("live-kid-crashed", "crashed", "a-live-kid", "/s/a-live-kid.jsonl"),
];
const ids = (list) => list.map((r) => r.id);

test("crashed tree of a main session: own crashed children and their crashed descendants, parents first", () => {
	assert.deepEqual(ids(selectCrashedTree(agents, MAIN, S1)), ["a", "a-kid", "a-grandkid"]);
	assert.deepEqual(ids(selectCrashedTree(agents, MAIN, S2)), ["b"]);
	assert.deepEqual(ids(selectCrashedTree(agents, MAIN, "/s/other.jsonl")), []);
});

test("crashed tree with `all`: every main session's crashed children, crashed orphans, crashed children of running agents", () => {
	assert.deepEqual(ids(selectCrashedTree(agents, MAIN, S1, { all: true })), ["a", "b", "orphan", "live-kid-crashed", "a-kid", "a-grandkid"]);
});

test("crashed tree of a side agent: its own crashed children, whatever session file", () => {
	assert.deepEqual(ids(selectCrashedTree(agents, { selfId: "a-kid", depth: 2 }, "/s/whatever.jsonl")), ["a-grandkid"]);
});

test("explicit ids: only those that are crashed, parents first", () => {
	assert.deepEqual(ids(selectCrashedTree(agents, MAIN, undefined, { ids: ["a-grandkid", "c", "a", "nope"] })), [
		"a",
		"a-grandkid",
	]);
});
