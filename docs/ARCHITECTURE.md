# ARCHITECTURE

Next.js App Router, React, TypeScript, CSS, Lucide and Zod. See src/app/api/search/route.ts for the request pipeline. One optional OpenAI SDK call precedes parallel fixed-host API adapters. GitHub descriptions and selected OS topics, Show HN titles, Wikipedia snippets and curated first-party excerpts have different authority. Only the curated set was checked manually. Brave is optional. Normalize URLs and deduplicate before scoring.

src/lib/decision.ts tests explicit negative wording, a license allowlist and feature aliases. Exact support adds 3, partial 1, required conflict subtracts 5. Core support sorts before partial. Keep five. Use requires all mandatory matches. Combine checks pairs and requires shared constraints on both. Modify flags an open candidate with an explicit gap. Build suggests a prototype after at least two conflicting candidates and no safe shortlist alternative. Otherwise abstain. These heuristics cannot validate compatibility or market demand.

Cache by SHA-256 of normalized request for five minutes, capped at 100 per process. React renders untrusted excerpts as text. The server only requests configured APIs, never candidate URLs. No provider content is passed as model instructions. Use a shared quota service before scaling paid inference.
