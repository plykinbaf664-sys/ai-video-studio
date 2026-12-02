# Incoming film workflow

Keep original recordings, references, word-timed transcripts, local drafts, review artifacts, and output renders in the ignored workspace folders. Follow [media safety](SAFETY_AND_MEDIA.md) and [intake](../inbox/README.md).

1. Inspect the original and preserve its fingerprint. Use the source normalization script only when a stable runtime format is required. Keep the original and measure normalized frame and audio alignment.
2. Author the edit in a local job manifest. Supply its transcript, style preset, source binding, and any asset rights records locally. Set the manifest's compositionId to EditorialJob for a new local job. To preview in Studio, save a local JSON props file with the prepared job ID, such as {"jobId":"example"} in .cache/editorial-props.json. Start Studio with the props file, then select EditorialJob. With an empty jobId the composition shows setup instructions and makes no request for generated metadata. A nonempty ID requires a prepared local job.
3. Run an editorial preview with the explicit job ID and inspect the relevant frames before rendering. Check title and caption clearance at reveals, cuts, and layout changes.
4. Render, then verify the actual encoded file. Check source-frame alignment, known music and effects, pacing, speech evidence, and visible frames independently. Record unresolved ASR or artistic review separately.

With the inputs supplied locally:

```sh
npm run prepare:editorial -- --job example
npm run preview:editorial -- --job example
npx remotion studio src/index.ts --props=.cache/editorial-props.json
node scripts/render-editorial-job.mjs --job example
npm run verify:incoming -- --job example
node scripts/serve-visual-review.mjs --job example
```

## Optional comparison for a live-story revision

The baseReuseJobId field reuses the prepared footage cache. Delivery can run with cache reuse alone.

To request a comparison with separately reviewed source and PCM, supply approved-story-comparison.json in the local artifacts/jobs/<job-id>/ directory. The object identifies the revision with jobId and jobSha256, the comparison parent with parentJobId, and the retained frames and words counts. Set status to passed-identical-source-and-approved-pcm after verifying the local evidence. In hashes, record the matching SHA256 values of continuous.mix.wav and footage.mp4. The delivery step checks the current render against those values, verifies both parent files and the parent speech timeline, and requires passing native-render.json and native-preflight.json evidence for the revision. Keep the comparison manifest and media in the local workspace.
