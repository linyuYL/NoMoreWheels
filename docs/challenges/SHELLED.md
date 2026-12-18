# SHELLED

[Shelled Cloud](https://app.shelled.ai/cloud) generated the interactive React matrix and the weighted scoring logic. The integrated [matrix](../../src/app/InteractiveMatrix.tsx) keeps the selected evidence tied to its candidate during sorting and supports filtering and restoring columns. The [simulator](../../src/app/simulator.ts) preserves tied rankings and flags mandatory conflicts even at zero weight.

The local integration connects the components to real search reports, bilingual controls and source metadata. See the [browser checks](../../tests/matrix.mjs) and [scoring tests](../../tests/simulator.test.ts).
