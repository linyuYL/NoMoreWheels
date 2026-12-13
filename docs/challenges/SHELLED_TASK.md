# SHELLED TASK

Copy the following task into Shelled.

Build an enhanced Interactive Requirements Comparison Matrix for NoMoreWheels, a bilingual software discovery app using Next.js, TypeScript, React, CSS and Vitest. Only create src/app/InteractiveMatrix.tsx, src/app/InteractiveMatrix.module.css and tests/matrix.test.tsx. The maintainer will connect it in Results.tsx.

Export InteractiveMatrix accepting {report: Report, t: (english: string, chinese: string) => string}. Import type Report from ./api/search/route. Read src/lib/decision.ts for Candidate, Need and Status. Each report.rows entry contains cells aligned to report.needs by index, source, url, excerpt, date and optional license, updated, stars and official. Never invent facts or mutate the report.

Implement keyboard-accessible sorting by confirmed mandatory coverage, hide/show conflicting candidates, sticky feature names, an evidence drawer with excerpt, date and safe source link, and clear unknowns. Preserve all four statuses, original order on reset and bilingual labels. Match cream paper, amber highlights and ink borders. No new dependencies, network calls or secrets.

Test sorting, filter reset, missing fields and unknowns. Run npm test and npm run typecheck. Check keyboard operation and 390/768/1440 layouts. Deliver a diff, verification notes and real run evidence.
