#!/usr/bin/env node
/**
 * retarget-update.mjs — fan out the newest update on each platform to every
 * runtime version that EXISTING builds already run.
 *
 * Why: `eas update` publishes on the fingerprint of the machine it runs on.
 * Devices run the fingerprints of the binaries they installed — which differ.
 * Instead of creating new builds to match the update (the official action's
 * behavior — wasteful), this copies the freshly published update group to
 * each runtime found among recent production builds. No builds are ever
 * created; every build in the wild receives the update on its own runtime.
 *
 * Requires: EXPO_TOKEN env, `eas` CLI on PATH (for build:list).
 * Idempotent: runtimes already matching the update are skipped.
 */
import { execSync } from 'node:child_process';

const APP_ID = '43c06f5d-8c86-447c-ba6e-d2f30a5a387e';
const BRANCH_NAME = 'production';
const BUILD_PROFILE = 'production';
const TOKEN = process.env.EXPO_TOKEN;

if (!TOKEN) {
  console.error('EXPO_TOKEN not set');
  process.exit(1);
}

async function gql(query, variables = {}) {
  const res = await fetch('https://api.expo.dev/graphql', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${TOKEN}` },
    body: JSON.stringify({ query, variables }),
  });
  const body = await res.json();
  if (body.errors?.length) throw new Error(JSON.stringify(body.errors).slice(0, 300));
  return body.data;
}

const toAsset = (a) => ({
  fileSHA256: a.fileSHA256,
  bundleKey: a.bundleKey,
  contentType: a.contentType,
  fileExtension: a.fileExtension ?? undefined,
  storageKey: a.storageKey,
});

const PUBLISH_MUTATION = `
mutation PublishAndroid($branchId: String!, $rv: String!, $manifest: PartialManifest!, $msg: String, $commit: String) {
  updateBranch {
    publishUpdateGroups(publishUpdateGroupsInput: [{
      branchId: $branchId
      runtimeVersion: $rv
      updateInfoGroup: { android: $manifest }
      message: $msg
      gitCommitHash: $commit
    }]) { id platform runtimeVersion }
  }
}`;

const PUBLISH_MUTATION_IOS = `
mutation PublishIos($branchId: String!, $rv: String!, $manifest: PartialManifest!, $msg: String, $commit: String) {
  updateBranch {
    publishUpdateGroups(publishUpdateGroupsInput: [{
      branchId: $branchId
      runtimeVersion: $rv
      updateInfoGroup: { ios: $manifest }
      message: $msg
      gitCommitHash: $commit
    }]) { id platform runtimeVersion }
  }
}`;

async function main() {
  // 1. Resolve the production branch id.
  const branchData = await gql(
    `query { app { byId(appId: "${APP_ID}") { updateBranchByName(name: "${BRANCH_NAME}") { id } } } }`
  );
  const branchId = branchData.app.byId.updateBranchByName?.id;
  if (!branchId) throw new Error(`branch ${BRANCH_NAME} not found`);
  console.log(`branch ${BRANCH_NAME}: ${branchId}`);

  // 2. Latest updates per platform (newest first) + ALL runtimes ever seen on
  // updates. Devices can run runtimes whose builds were deleted/expired —
  // those runtimes survive only in update history (e.g. ios 27323d0: no live
  // build carries it, but real devices run it). Union both sources.
  const updatesData = await gql(
    `query { app { byId(appId: "${APP_ID}") {
      updates(offset: 0, limit: 60) { id platform runtime { version } group manifestFragment message gitCommitHash }
    } } }`
  );
  const updates = updatesData.app.byId.updates;
  const runtimesFromUpdates = (platform) => [
    ...new Set(updates.filter((u) => u.platform === platform).map((u) => u.runtime.version)),
  ];

  for (const platform of ['android', 'ios']) {
    const platformUpdates = updates.filter((u) => u.platform === platform);
    // Prefer the newest update that CARRIES a message+commit (the real
    // source published by `eas update`). Message-less retarget copies can
    // end up newest — copying from them would strip provenance forever.
    const mine = platformUpdates.find((u) => u.message && u.gitCommitHash)
      ?? platformUpdates[0];
    if (!mine) {
      console.log(`\n[${platform}] no update on branch — skipping`);
      continue;
    }
    const sourceRuntime = mine.runtime.version;
    console.log(`\n[${platform}] newest update ${mine.group.slice(0, 8)} (runtime ${sourceRuntime.slice(0, 8)})`);

    // 3. Distinct runtimes among recent production builds (what devices run).
    let builds = [];
    try {
      const raw = execSync(
        `eas build:list --platform ${platform} --buildProfile ${BUILD_PROFILE} --limit 50 --json --non-interactive`,
        { encoding: 'utf8', stdio: ['pipe', 'pipe', 'ignore'] }
      ).trim();
      builds = JSON.parse(raw.slice(raw.indexOf('[')));
    } catch (err) {
      console.error(`  build:list failed (${err.message.slice(0, 80)}) — no runtimes to target`);
      continue;
    }
    const buildRuntimes = builds
      .map((b) => b.fingerprint?.hash ?? b.runtime?.version ?? b.runtimeVersion)
      .filter(Boolean);
    const runtimes = [...new Set([...buildRuntimes, ...runtimesFromUpdates(platform)])];
    console.log(`  build runtimes in the wild: ${runtimes.map((r) => r.slice(0, 8)).join(', ') || '(none)'}`);

    // manifestFragment arrives double-JSON-encoded.
    let frag = mine.manifestFragment;
    if (typeof frag === 'string') frag = JSON.parse(frag);
    const manifest = {
      launchAsset: toAsset(frag.launchAsset),
      assets: frag.assets.map(toAsset),
      extra: frag.extra,
    };

    // 4. Publish to every runtime the update isn't already on.
    for (const rv of runtimes) {
      if (rv === sourceRuntime) {
        console.log(`  → ${rv.slice(0, 8)}: already the update's runtime, skip`);
        continue;
      }
      try {
        const mutation = platform === 'ios' ? PUBLISH_MUTATION_IOS : PUBLISH_MUTATION;
        const out = await gql(mutation, {
          branchId, rv, manifest,
          msg: mine.message ?? undefined,
          commit: mine.gitCommitHash ?? undefined,
        });
        const created = out.updateBranch.publishUpdateGroups[0];
        console.log(`  → ${rv.slice(0, 8)}: PUBLISHED (update ${String(created.id).slice(0, 8)})`);
      } catch (err) {
        console.error(`  → ${rv.slice(0, 8)}: FAILED — ${err.message.slice(0, 120)}`);
      }
    }
  }

  console.log('\nretarget complete — no builds were created.');
}

main().catch((err) => {
  console.error('fatal:', err.message);
  process.exit(1);
});
