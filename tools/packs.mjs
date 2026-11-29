/**
 * tools/packs.mjs
 *
 * Converts between compiled Foundry VTT compendium packs (LevelDB, at the
 * "path" each pack declares in module.json) and their plaintext JSON source
 * in packs/_source/<pack name>/.
 *
 * Pack names and paths are read from module.json, so this file is identical
 * in every module repo.
 *
 * Usage:
 *   npm run unpack   # LevelDB -> JSON  (after editing packs in Foundry)
 *   npm run pack     # JSON -> LevelDB  (before loading in Foundry / at release)
 *
 * Version stamping: any string in the JSON source (macro command text,
 * journal HTML, etc.) containing "{{MODULE_VERSION}}" has it replaced with
 * module.json's "version" when packing. The release workflow writes the real
 * version into module.json before running `npm run pack`.
 *
 * Note: Foundry must not have the world/module open while you pack or unpack,
 * since it holds a lock on the LevelDB files.
 */

import { compilePack, extractPack } from "@foundryvtt/foundryvtt-cli";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, "..");
const SOURCE_ROOT = path.join(ROOT, "packs", "_source");
const VERSION_PLACEHOLDER = "{{MODULE_VERSION}}";

async function loadModuleJson() {
    return JSON.parse(await fs.readFile(path.join(ROOT, "module.json"), "utf8"));
}

async function loadPacks() {
    const moduleJson = await loadModuleJson();
    const packs = Array.isArray(moduleJson.packs) ? moduleJson.packs : [];
    return {
        version: moduleJson.version,
        packs: packs.map((p) => ({
            name: p.name,
            type: p.type,
            compiledDir: path.join(ROOT, p.path),
            sourceDir: path.join(SOURCE_ROOT, p.name),
        })),
    };
}

async function pathExists(p) {
    try {
        await fs.access(p);
        return true;
    } catch {
        return false;
    }
}

async function tryClean(dir) {
    try {
        await fs.rm(dir, { recursive: true, force: true });
    } catch (err) {
        console.warn(`Could not clean ${path.basename(dir)} (${err.code ?? err.message}); updating in place instead.`);
    }
    await fs.mkdir(dir, { recursive: true });
}

function stampVersion(node, version) {
    if (!node || typeof node !== "object") return;
    for (const key of Object.keys(node)) {
        const val = node[key];
        if (typeof val === "string") {
            if (val.includes(VERSION_PLACEHOLDER)) node[key] = val.split(VERSION_PLACEHOLDER).join(version);
        } else if (val && typeof val === "object") {
            stampVersion(val, version);
        }
    }
}

async function unpack() {
    const { packs } = await loadPacks();
    if (packs.length === 0) return console.log("module.json declares no packs; nothing to unpack.");

    for (const pack of packs) {
        if (!(await pathExists(pack.compiledDir))) {
            console.warn(`Skipping "${pack.name}": no compiled pack at ${path.relative(ROOT, pack.compiledDir)}`);
            continue;
        }
        await tryClean(pack.sourceDir);

        const expandAdventures = pack.type === "Adventure";
        console.log(`Unpacking "${pack.name}" (${pack.type}) -> ${path.relative(ROOT, pack.sourceDir)}${expandAdventures ? " [expanding adventure]" : ""}`);
        await extractPack(pack.compiledDir, pack.sourceDir, {
            log: true,
            folders: true,
            expandAdventures,
        });
    }
}

async function pack() {
    const { version, packs } = await loadPacks();
    if (packs.length === 0) return console.log("module.json declares no packs; nothing to pack.");

    for (const pack of packs) {
        if (!(await pathExists(pack.sourceDir))) {
            console.warn(`Skipping "${pack.name}": no JSON source at ${path.relative(ROOT, pack.sourceDir)}`);
            continue;
        }
        await tryClean(pack.compiledDir);

        console.log(`Packing "${pack.name}" -> ${path.relative(ROOT, pack.compiledDir)} (version ${version})`);
        await compilePack(pack.sourceDir, pack.compiledDir, {
            log: true,
            recursive: true,
            transformEntry: (entry) => {
                stampVersion(entry, version);
            },
        });
    }
}

const mode = process.argv[2];
const run = { pack, unpack }[mode];
if (!run) {
    console.error("Usage: node tools/packs.mjs <pack|unpack>");
    process.exit(1);
}
run().catch((err) => {
    console.error(err);
    process.exit(1);
});
