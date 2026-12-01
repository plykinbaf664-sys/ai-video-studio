# ExecPlan 0020 — Semantic motion, kinetic text and real 3D

## Goal
Premium meaning-driven talking-head montage. The speaker and spoken thought remain primary. Visual decisions should map to actual source words, gestures, story beats and safe screen geometry, not an arbitrary effect every second. Reference directions supplied by the user: cinematic abstract data motion; talking-head/split/circle presenter; clean diagrams, original metaphor objects, proof interfaces, personal b-roll and genuinely dynamic subtitles. Do not copy third-party footage or brand assets.

## Evidence (main audited on 2026-12-01)
- Remotion 4 / React 19; source/output mapping and existing source-word integrity are in src/director/timeline.ts and editorial-job.ts.
- Existing explanatory components are native 2D process/comparison/system and SignalInfographics, not freeform semantic 3D.
- DirectorResponse is compiled from Qwen/editor into EditorialJob with source-word evidence. Cloud transmission needs separate consent.
- Three actual runtime styles: Signal Dynamic, Editorial Focus, Dry Irony.
- Current renderer has basic speech captions and retrospective quotations; hardcoded phrases cannot describe arbitrary source videos.

## Stages and acceptance
### M1 — kinetic captions (implemented as optional feature on this branch)
- [x] Add source-bound `speechAccents` to DirectorResponse schema and EditorialJob.
- [x] Compile exact retained words to new output-frame timing after cuts; reject gaps/cross-clips, partial, duplicated, overly long and overlapping spans.
- [x] Remotion renders `hero` and `emphasis` through one current speech layer, leaving historic jobs unchanged without accents.
- [x] Dedicated no-dependency Node tests, and CI commands.
- [x] Run npm ci + TypeScript/ESLint on clean checkout (passed in CI 46555953164).
- [ ] Run full `npm test` on a provisioned workstation: clean checkout lacks untracked `public/generated/*` and `.venv-transcribe`.
- [ ] Re-run clean-checkout focused CI after workflow split.
- [ ] Render and review an actual accent-enabled 1080x1920 MP4 with face/safe/caption/audio verification.

### M2 — semantic intent / shot planning (not implemented)
- [ ] Produce a source/evidence-bound beat plan: `explain`, `metaphor`, `proof`, `punchline`, `atmosphere`.
- [ ] Choose layout and implementation (hold presenter, accent text, sketch, b-roll, full-screen/circle/split or genuine 3D); require a fallback when a tool is unavailable.
- [ ] Enforce editorial reasoning, provenance, correct figures, protected presenter zones and visual-rest time.

### M3 — real semantic 3D runtime (not implemented)
- [ ] Evaluate actual GPU/CPU-capable Three.js/R3F or separate renderer compatible with Remotion, hardware and CI.
- [ ] Design versioned safe JSON scene graph: geometry, objects, text meshes, materials, lights, camera, animation/physics trajectories; no arbitrary AI-executed code.
- [ ] Validate objects from at least 3 **different** speech meanings; review multiple captured frames from each final MP4.
- [ ] Keep stylized 2D fallback if an unsupported render machine cannot produce honest 3D.

### M4 — footage intelligence (not implemented)
- [ ] Opt-in access to a Yandex Disk/personal archive; never mirror 1.5TB locally by default.
- [ ] Index clips by proxy, rights, rough visual description, dimensions and provenance. Choose only grounded inserts on the output clock.

### M5 — release gate (not implemented)
- [ ] Test 3+ fresh source videos end-to-end including no-asset fallback.
- [ ] Check Windows setup, Node 24, FFmpeg and actual output MP4 speech+sound+visual integrity.
- [ ] Obtain explicit human visual approval. Green tests are not aesthetic validation.

## Rollback and current restrictions
M1 is opt-in. Remove the `speechAccents` field and the old renderer path remains unchanged; no old jobs, source footage or private assets are touched. This branch is **not** a production claim of autonomous 3D, generated B-roll, face tracking or final artistic quality.

## Verification
`node --experimental-strip-types --test tests/speech-accents.test.mjs` (Node 22 local isolation); Node 24 clean-checkout CI `npm ci && npm run lint && node --test tests/speech-accents.test.mjs` plus new documentation path checks. Full `npm test` and `npm run context:check` need local-only generated media, Python and archives. The current container cannot resolve github.com/npm, so no claimed complete local repo test or MP4 render. Require CI evidence before a stable merge.
