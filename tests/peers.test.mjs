// Guards the two ways this fork silently stops loading on a newer harness:
// an engines.dsh range that does not cover the running prerelease, and a shell
// call written against the pre-0.2.1 API.
//
// Run: node --test tests/peers.test.mjs
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (name) => readFileSync(join(root, name), "utf8");
const manifest = JSON.parse(read("package.json"));

// The whole compatibility contract. A plugin that declares engines.dsh is
// judged by that range alone; its peerDependencies are ignored
// (evaluatePluginCompatibility in @deepseek-ai/dsh-app-boot). dsh matches
// ranges with includePrerelease: true, so this one range admits every 0.2.x
// release and prerelease without a per-release edit. The 0.3.x and 0.4.x lines
// kept the 0.2.1 plugin API (defineTool, ctx.tools.register,
// ctx.systemPrompt.section, ctx.shell.resolve/execute), so they are included;
// 0.5.0 is the next minor and is excluded on purpose until re-checked.
const DSH_RANGE = ">=0.2.1-rc.1 <0.5.0-0";

test("engines.dsh is the open 0.2.x-0.4.x range", () => {
	assert.equal(manifest.engines?.dsh, DSH_RANGE);
});

test("every dsh peer uses the same range, not an exact-prerelease allowlist", () => {
	for (const [name, range] of Object.entries(manifest.peerDependencies ?? {})) {
		if (name !== "@deepseek-ai/dsh" && !name.startsWith("@deepseek-ai/dsh-")) continue;
		assert.equal(range, DSH_RANGE, `${name} drifted from the harness contract`);
	}
});

test("runtime imports are declared as peers", () => {
	for (const name of ["@deepseek-ai/dsh-tools", "@deepseek-ai/schemastery"]) {
		assert.ok(manifest.peerDependencies?.[name], `${name} missing from peerDependencies`);
	}
});

test("the fork version moved past the upstream base", () => {
	assert.equal(manifest.name, "@ducvu/dsh-tool-codegraph");
	assert.equal(manifest.version, "1.0.11");
});

test("the shell call uses the 0.2.1 API", () => {
	const entry = read("lib/index.js");
	assert.ok(
		!entry.includes("ctx.shell.run("),
		"lib/index.js still calls ctx.shell.run(), removed in @deepseek-ai/dsh-shell 0.2.1"
	);
	assert.ok(
		entry.includes("ctx.shell.execute("),
		"lib/index.js does not call ctx.shell.execute()"
	);
});

test("the README claims the same compatibility contract as the manifest", () => {
	const readme = read("README.md");
	assert.ok(readme.includes(DSH_RANGE), "README does not name the engines.dsh range");
	assert.ok(readme.includes("execute()"), "README does not tell a reader which shell API the code targets");
});
