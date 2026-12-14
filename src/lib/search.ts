import { z } from "zod";
import { check, type Candidate } from "./decision";
export function link(raw: unknown) {
  if (typeof raw !== "string") return;
  try {
    const u = new URL(raw);
    if (
      u.protocol === "https:" &&
      !u.username &&
      !u.password &&
      /^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname) &&
      !u.hostname.endsWith(".local")
    )
      return u.href;
  } catch {}
}
const date = () => new Date().toISOString().slice(0, 10);
function reference(
  name: string,
  url: string,
  excerpt: string,
  date = "2026-12-14",
  source = "Official",
): Candidate {
  return { name, url, excerpt, source, date };
}
const library = [
  reference(
    "Vikunja",
    "https://vikunja.io/",
    "Vikunja is open-source task management with lists, Kanban, Gantt, and more. … completely free to self-host.",
  ),
  reference(
    "Bitwarden",
    "https://bitwarden.com/",
    "Bitwarden gives you the password manager you need to securely log in to your applications and accounts.",
  ),
  reference(
    "Shotcut",
    "https://www.shotcut.org/",
    "Shotcut is a free, open source, cross-platform video editor for Windows, Mac and Linux.",
  ),
  reference(
    "OpenShot",
    "https://www.openshot.org/",
    "A free, open-source video editor that’s easy to use, quick to learn, and surprisingly powerful. … Edit without subscriptions, watermarks, or project limits.",
  ),
  reference(
    "OBS Studio",
    "https://obsproject.com/",
    "Free and open source software for video recording and live streaming. … Windows, Mac or Linux. … window captures",
  ),
  reference(
    "GIMP",
    "https://www.gimp.org/",
    "The Free & Open Source Image Editor … GIMP is a cross-platform image editor available for GNU/Linux, macOS, Windows and more operating systems.",
  ),
  reference(
    "Audacity",
    "https://www.audacityteam.org/",
    "Free, Open Source Audio Editor and Recorder … Runs on all major operating systems – Windows, MacOS and Linux.",
  ),
  reference(
    "Joplin",
    "https://joplinapp.org/",
    "Joplin is an open source note-taking app. … The app is available on Windows, macOS, Linux, Android and iOS.",
  ),
  reference(
    "PDFgear",
    "https://www.pdfgear.com/",
    "Free PDF Editor Software & Online tools · Get more done in less time with PDFgear for Windows. Educational and business features are all available for free.",
    "2026-12-13",
  ),
  reference(
    "Tesseract",
    "https://github.com/tesseract-ocr/tesseract",
    "Tesseract Open Source OCR Engine (main repository)",
    "2026-12-13",
  ),
  reference(
    "Lively",
    "https://github.com/lively-community/lively",
    "Free and open-source software that allows users to set animated desktop wallpapers and screensavers · windows-10 · windows-11",
    "2026-12-13",
  ),
  reference(
    "CopyQ",
    "https://github.com/hluk/CopyQ",
    "Clipboard manager with advanced features",
    "2026-12-13",
  ),
  reference(
    "DevDetective",
    "https://github.com/dadaleo/DevDetective",
    "Search GitHub before you build. Find similar open-source projects and generate Codex-ready reuse advice.",
    "2026-12-13",
  ),
  reference(
    "idea-reality-mcp",
    "https://github.com/mnemox-ai/idea-reality-mcp",
    "Pre-build reality check for AI coding agents. Scans GitHub, HN, npm, PyPI, Product Hunt.",
    "2026-12-13",
  ),
  reference(
    "Prexist",
    "https://prexist.pages.dev/",
    "Validate a startup idea before you write the first line of code. Instantly check if your startup idea already exists.",
    "2026-12-13",
  ),
  reference(
    "NoMoreWheels",
    "/",
    "Check whether your software idea already exists. Compare software requirements with source excerpts.",
    "2026-12-13",
    "Local",
  ),
];
const repo = z.object({
  full_name: z.string(),
  topics: z.array(z.string()).optional(),
  description: z.string().nullable(),
  html_url: z.string(),
  homepage: z.string().nullable(),
  license: z.object({ spdx_id: z.string().nullable() }).nullable(),
  stargazers_count: z.number(),
  pushed_at: z.string(),
});
type Provider = (query: string, signal: AbortSignal) => Promise<Candidate[]>;
async function request(
  url: string,
  signal: AbortSignal,
  headers: Record<string, string> = {},
) {
  const r = await fetch(url, { signal, headers, cache: "no-store" });
  if (!r.ok)
    throw Error([403, 429].includes(r.status) ? "Limited" : "Unavailable");
  return r.json();
}
const providers: Record<string, Provider> = {
  GitHub: async (q, s) => {
    const data = await request(
      "https://api.github.com/search/repositories?sort=stars&per_page=15&q=" +
        encodeURIComponent(q + " archived:false"),
      s,
      process.env.GITHUB_TOKEN
        ? { Authorization: "Bearer " + process.env.GITHUB_TOKEN }
        : {},
    );
    return z
      .array(repo)
      .parse(data.items)
      .map((x) => ({
        name: x.full_name,
        url: x.html_url,
        excerpt: [
          x.description,
          ...(x.topics ?? []).filter((t) =>
            /^(windows(-10|-11)?|linux|macos|android|offline)$/.test(t),
          ),
        ]
          .filter(Boolean)
          .join(" · "),
        official: link(x.homepage),
        stars: x.stargazers_count,
        license: x.license?.spdx_id ?? undefined,
        updated: x.pushed_at.slice(0, 10),
        source: "GitHub",
        date: date(),
      }));
  },
  "Hacker News": async (q, s) => {
    const data = await request(
      "https://hn.algolia.com/api/v1/search?tags=show_hn&hitsPerPage=10&query=" +
        encodeURIComponent(q),
      s,
    );
    return z
      .array(
        z.object({
          title: z.string(),
          url: z.string().nullable(),
          objectID: z.string(),
        }),
      )
      .parse(data.hits)
      .map((x) => ({
        name: x.title.replace(/^Show HN: /, "").split(/ – | - /)[0],
        excerpt: x.title,
        url: "https://news.ycombinator.com/item?id=" + x.objectID,
        official: link(x.url),
        source: "Hacker News",
        date: date(),
      }));
  },
  Wikipedia: async (q, s) => {
    const data = await request(
      "https://en.wikipedia.org/w/api.php?action=query&format=json&list=search&srsearch=" +
        encodeURIComponent(q + " software"),
      s,
      { "User-Agent": "NoMoreWheels/0.1 (software discovery)" },
    );
    return z
      .array(
        z.object({
          title: z.string(),
          snippet: z.string(),
          pageid: z.number(),
        }),
      )
      .parse(data.query.search)
      .filter(
        (x) =>
          !/^list of|comparison of/i.test(x.title) &&
          /software|application|program|utility|tool/i.test(x.snippet),
      )
      .map((x) => ({
        name: x.title,
        excerpt: x.snippet.replace(/<[^>]*>/g, ""),
        url: "https://en.wikipedia.org/?curid=" + x.pageid,
        source: "Wikipedia",
        date: date(),
      }));
  },
};
if (process.env.BRAVE_API_KEY)
  providers["Brave Web"] = async (q, s) => {
    const data = await request(
      "https://api.search.brave.com/res/v1/web/search?count=8&q=" +
        encodeURIComponent(q + " software"),
      s,
      { "X-Subscription-Token": process.env.BRAVE_API_KEY! },
    );
    return z
      .array(
        z.object({
          url: z.string(),
          title: z.string(),
          description: z.string(),
        }),
      )
      .parse(data.web.results)
      .map((x) => ({
        name: x.title,
        url: x.url,
        excerpt: x.description.replace(/<[^>]*>/g, ""),
        source: "Brave Web",
        date: date(),
      }));
  };
export async function search(query: string, signal: AbortSignal, core = query) {
  const status: Record<string, string> = {};
  const alternate: Record<string, string> = {
    "video editor": "video editing",
    "screen recorder": "screen recording",
    "image editor": "photo editor",
    "task manager": "todo list",
    "PDF editor": "edit PDF",
    "note taking": "notes app",
  };
  const fallback =
    query !== core
      ? core
      : core.trim().split(/\s+/).length > 2
        ? core.split(/\s+/).slice(0, 2).join(" ")
        : Object.hasOwn(alternate, core)
          ? alternate[core]
          : "";
  let retried = false;
  const groups = await Promise.all(
    Object.entries(providers).map(async ([name, load]) => {
      try {
        const deadline = AbortSignal.any([signal, AbortSignal.timeout(5500)]);
        const rows = await load(query, deadline);
        if (
          fallback &&
          !deadline.aborted &&
          !rows.some((row) => check(row, core) === "Supported")
        ) {
          retried = true;
          try {
            const seen = new Set(rows.map((row) => row.url));
            rows.push(
              ...(await load(fallback, deadline)).filter(
                (row) => !seen.has(row.url),
              ),
            );
          } catch {
            // Keep the first response even if the broader lookup fails.
          }
        }
        status[name] = String(rows.length);
        return rows
          .filter((x) => link(x.url))
          .map((x) => ({
            ...x,
            excerpt: x.excerpt.slice(0, 480),
            name: x.name.slice(0, 100),
          }));
      } catch (e) {
        status[name] =
          e instanceof Error && e.name === "TimeoutError"
            ? "Timeout"
            : e instanceof Error && e.message === "Limited"
              ? "Limited"
              : "Unavailable";
        return [];
      }
    }),
  );
  const seen = new Set<string>();
  const items = [
    ...groups.flat(),
    ...library.filter(
      (x) =>
        (core === "idea validation" || x.source !== "Local") &&
        check(x, core) === "Supported",
    ),
  ].filter((x) => {
    const key =
      x.url.toLowerCase().split(/[?#]/)[0].replace(/\/$/, "") +
      (x.url.includes("?") ? x.name : "");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { items, status, fallback: retried ? fallback : undefined };
}
