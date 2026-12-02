# Meaning motion

Author each motion scene around a concrete subject, an action, and a viewer takeaway. A scene can preserve an artifact through a sequence of actions, compare distinct alternatives, show a handoff, or wait for the spoken criterion before selecting an outcome.

Keep each reveal tied to an exact retained source word or phrase. Record whether a cue begins at the word onset or follows the end of its evidence. Keep scene boundaries and captions readable. Reserve diagrams for actions the viewer needs to understand and keep the presenter visible where motion adds no information.

The validator in src/director/meaning-motion.ts checks cue identities, supporting speech bounds, ordering, minimum readable time, and the delayed decision beat. The scene in src/design/scenes/MeaningMotion.tsx renders those cues. The synthetic regression test uses independently timed words and checks rejection paths without a recording.

Use the short motion preview and inspect each cue, cut, and the nearest caption frame. A review of that preview is separate from verification of the final encoded video.

```sh
npm run test:portable
npm run preview:motion -- --job example
npm run review:pages -- --job example
```
