#!/usr/bin/env node
// Claim one dsh version for this fork: node scripts/claim-dsh.mjs [version]
//
// Defaults to the installed `dsh --version`. Appends that exact prerelease to
// every dsh peer range, to the CLAIMED list in tests/peers.test.mjs, and to
// the README claim, then bumps the fork patch version and runs the peers test.
// Idempotent: a version every peer already names changes nothing.
//
// The harness boots a bundle only when every dsh peer range satisfies the
// running version, so an unclaimed upgrade silently skips this plugin.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const DSH_PEERS = [
	"@deepseek-ai/dsh-agent",
	"@deepseek-ai/dsh-invariants",
	"@deepseek-ai/dsh-shell",
	"@deepseek-ai/dsh-system-prompt",
	"@deepseek-ai/dsh-tools"
];
const read = (path) => readFileSync(join(root, path), "utf8");
const write = (path, text) => writeFileSync(join(root, path), text);

function installedVersion() {
	try {
		return execFileSync("dsh", ["--version"], { encoding: "utf8" }).trim();
	} catch {
		console.error("could not run `dsh --version`; pass the version explicitly");
		process.exit(2);
	}
}

const version = (process.argv[2] ?? installedVersion()).trim();
if (!/^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/.test(version)) {
	console.error(`not a dsh version: ${JSON.stringify(version)}`);
	process.exit(2);
}

const manifest = JSON.parse(read("package.json"));
const previousVersion = manifest.version;
const unclaimed = DSH_PEERS.filter(
	(name) => !manifest.peerDependencies[name]?.split(" || ").includes(version)
);

const testPath = "tests/peers.test.mjs";
const testText = read(testPath);
const claimedMatch = /const CLAIMED = \[([^\]]*)\];/.exec(testText);
if (!claimedMatch) {
	console.error(`${testPath}: CLAIMED array not found`);
	process.exit(1);
}
const claimed = [...claimedMatch[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
const lastClaimed = claimed[claimed.length - 1];

if (unclaimed.length === 0 && claimed.includes(version)) {
	console.log(`already claimed: ${version}`);
	process.exit(0);
}

if (unclaimed.length) {
	for (const name of unclaimed) {
		manifest.peerDependencies[name] += ` || ${version}`;
	}
	manifest.version = bumpPatch(previousVersion);
	write("package.json", `${JSON.stringify(manifest, null, 2)}\n`);
	write(
		testPath,
		testText.replace(
			`assert.equal(manifest.version, "${previousVersion}")`,
			`assert.equal(manifest.version, "${manifest.version}")`
		)
	);
}

if (!claimed.includes(version)) {
	const next = [...claimed, version];
	write(
		testPath,
		read(testPath).replace(
			claimedMatch[0],
			`const CLAIMED = [${next.map((v) => `"${v}"`).join(", ")}];`
		)
	);
	const readme = read("README.md");
	if (readme.includes(`\`${lastClaimed}\``)) {
		write("README.md", readme.replace(`\`${lastClaimed}\``, `\`${version}\``));
	} else {
		console.error(`README.md does not claim ${lastClaimed}; left unchanged`);
	}
}

console.log(
	`${version}: peers ${unclaimed.length ? "updated" : "already named it"}, ` +
		`CLAIMED ${claimed.includes(version) ? "already named it" : "updated"}, ` +
		`version ${manifest.version}`
);

try {
	execFileSync(process.execPath, ["--test", "tests/peers.test.mjs"], {
		cwd: root,
		stdio: "inherit"
	});
} catch {
	process.exit(1);
}
console.log(`\nrestart the harness (dsh web) so the bundle is composed again`);

function bumpPatch(text) {
	const [major, minor, patch] = text.split(".").map(Number);
	return `${major}.${minor}.${patch + 1}`;
}
