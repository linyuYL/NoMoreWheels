"use client";
import { useEffect, useRef, useState } from "react";
import {
  Search,
  ArrowUpRight,
  History,
  Globe,
  FileText,
  Monitor,
  ScanText,
  Lightbulb,
  LockKeyhole,
  LoaderCircle,
  X,
  ArrowRight,
  Bookmark,
} from "lucide-react";
import { Wheel } from "./Wheel";
import type { Report } from "./api/search/route";
import type { Need } from "../lib/decision";
import { Results } from "./Results";
const examples = [
  [
    "Open-source PDF editor",
    "开源 PDF 编辑器",
    "I need an open-source PDF editor",
    "我需要开源 PDF 编辑器",
  ],
  [
    "Live wallpapers",
    "动态壁纸",
    "Find a free live wallpaper tool for Windows",
    "找一款免费的 Windows 动态壁纸工具",
  ],
  [
    "Offline OCR",
    "离线文字识别",
    "I want an offline OCR tool",
    "我想找本地运行的 OCR 工具",
  ],
  [
    "Does my idea exist?",
    "创意查重",
    "I want to build a website that tells me whether my software idea already exists.",
    "我想开发一个网站，查看我的软件创意是否已经存在。",
  ],
];
const icons = [FileText, Monitor, ScanText, Lightbulb];
function read<T>(key: string, initial: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? "null") ?? initial;
  } catch {
    return initial;
  }
}
export default function Home() {
  const [zh, language] = useState(false),
    [q, setQ] = useState(""),
    [report, show] = useState<Report>(),
    [busy, loading] = useState(false),
    [error, alert] = useState(""),
    [panel, open] = useState(""),
    [ai, toggle] = useState(process.env.NEXT_PUBLIC_AI_AVAILABLE === "yes");
  const [history, save] = useState<string[]>([]),
    [bookmarks, mark] = useState<Record<string, Report>>({});
  const controller = useRef<AbortController | null>(null),
    example = useRef(false);
  const t = (en: string, cn: string) => (zh ? cn : en);
  function event(name: string, feedback?: string, source?: string) {
    const traffic =
      location.hostname === "localhost" || location.hostname === "127.0.0.1"
        ? "development"
        : new URLSearchParams(location.search).has("peer")
          ? "peer"
          : example.current
            ? "example"
            : "unverified";
    return fetch("/api/events", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: name, traffic, feedback, source }),
      keepalive: true,
    })
      .then((r) => r.ok)
      .catch(() => false);
  }
  useEffect(() => {
    const records = read<string[]>("history", []);
    queueMicrotask(() => {
      save(records);
      mark(read("saved", {}));
      language(read("zh", false));
    });
    event("page_view");
    if (records.length) event("returning_user");
  }, []);
  useEffect(() => {
    document.documentElement.lang = zh ? "zh-CN" : "en";
  }, [zh]);
  function store(key: string, value: unknown) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
    } catch {
      alert(t("Could not save on this device.", "本机存储失败。"));
    }
  }
  function reset() {
    controller.current?.abort();
    controller.current = null;
    loading(false);
    setQ("");
    show(undefined);
    alert("");
    open("");
    window.scrollTo(0, 0);
  }
  async function run(
    text: string,
    sample = false,
    needs?: Need[],
    refresh = false,
  ) {
    if (text.trim().length < 2) {
      alert(t("Add a specific feature or task.", "请补充具体功能或任务。"));
      return;
    }
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    example.current = sample;
    setQ(text);
    open("");
    show(undefined);
    loading(true);
    alert("");
    event("search_started");
    try {
      const r = await fetch("/api/search", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          q: text,
          needs,
          ai,
          refresh,
          subject:
            needs && needs[0]?.term === report?.needs[0]?.term
              ? report?.title
              : undefined,
        }),
        signal: request.signal,
      });
      if (!r.ok) throw Error(String(r.status));
      const data: Report = await r.json();
      if (request.signal.aborted) return;
      show(data);
      event("search_completed");
      if (data.rows.length) event("comparison_viewed");
      const list = [text, ...history.filter((x) => x !== text)].slice(0, 15);
      save(list);
      store("history", list);
      window.scrollTo(0, 0);
    } catch (e) {
      if (!request.signal.aborted)
        alert(
          e instanceof Error && e.message === "429"
            ? t(
                "Rate limit reached. Try again in a minute.",
                "请求频繁，请一分钟后再试。",
              )
            : t("Search failed. Please try again.", "搜索失败，请重试。"),
        );
    } finally {
      if (controller.current === request) loading(false);
    }
  }
  const repo = process.env.NEXT_PUBLIC_REPO_URL;
  return (
    <>
      <header>
        <nav>
          <button className="brand" onClick={reset}>
            <Wheel mini />
            NoMoreWheels
          </button>
          <button className="active" onClick={reset}>
            {t("Discover", "发现")}
          </button>
          <button onClick={() => open("how")}>
            {t("How it works", "使用说明")}
          </button>
          <button onClick={() => open("history")}>
            <History />
            {t("History", "历史")}
          </button>
          <button
            onClick={() => {
              language(!zh);
              store("zh", !zh);
            }}
          >
            <Globe />
            {t("中文", "EN")}
          </button>
          {repo && <a href={repo}>GitHub ↗</a>}
        </nav>
      </header>
      <main className={report ? "compact" : ""}>
        {!report && (
          <section className="hero">
            <div>
              <h1>
                {t("Stop reinventing", "别再重复")}
                <br />
                <em>{t("the wheel.", "造轮子。")}</em>
              </h1>
              <p>
                {t(
                  "Describe your problem. Discover what already solves it.",
                  "说出你的需求，找到现成的解决方案。",
                )}
              </p>
            </div>
            <Wheel />
          </section>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (busy) controller.current?.abort();
            else run(q);
          }}
        >
          <textarea
            aria-label={t("Your problem", "你的需求")}
            disabled={busy}
            maxLength={500}
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              show(undefined);
            }}
            placeholder={t(
              "What are you trying to build or solve?",
              "你想开发什么，或解决什么问题？",
            )}
            onKeyDown={(e) => {
              if (
                e.key === "Enter" &&
                !e.shiftKey &&
                !e.nativeEvent.isComposing
              ) {
                e.preventDefault();
                run(q);
              }
            }}
          />
          <div className="controls">
            {process.env.NEXT_PUBLIC_AI_AVAILABLE === "yes" ? (
              <label>
                <input
                  type="checkbox"
                  checked={ai}
                  disabled={busy}
                  onChange={(e) => toggle(e.target.checked)}
                />{" "}
                {t("AI via Vercel", "AI 解析 · Vercel")}
              </label>
            ) : (
              <small style={{ marginRight: "auto" }}>
                {t("Keyword search", "关键词搜索")}
              </small>
            )}
            <small>{q.length}/500</small>
            <button className="primary">
              {busy ? (
                <>
                  <LoaderCircle className="spin" />
                  {t("Cancel", "取消")}
                </>
              ) : (
                <>
                  <Search />
                  {t("Find Solutions", "寻找方案")}
                </>
              )}
            </button>
          </div>
        </form>
        {busy && (
          <p role="status">
            {t("Searching available sources…", "正在检索可用来源…")}
          </p>
        )}
        {error && <p role="alert">{error}</p>}
        {!report && !busy && (
          <div className="examples">
            <b>{t("Try an example", "试试示例")}</b>
            {examples.map((x, i) => {
              const Icon = icons[i];
              return (
                <button key={i} onClick={() => run(x[zh ? 3 : 2], true)}>
                  <Icon />
                  {x[zh ? 1 : 0]}
                  <ArrowUpRight />
                </button>
              );
            })}
          </div>
        )}
        {report && (
          <>
            <button
              className="save"
              onClick={() => {
                const next = { ...bookmarks };
                if (next[q]) delete next[q];
                else next[q] = report;
                mark(next);
                store("saved", next);
              }}
            >
              <Bookmark />
              {bookmarks[q]
                ? t("Unsave report", "取消收藏报告")
                : t("Save report", "收藏报告")}
            </button>
            <Results
              key={JSON.stringify([
                q,
                report.needs,
                report.rows.map((row) => row.url),
              ])}
              report={report}
              t={t}
              event={event}
              refine={(needs) => run(q, example.current, needs, true)}
              editQuery={() => {
                const field = document.querySelector("textarea");
                field?.focus();
                field?.select();
              }}
            />
          </>
        )}
        <footer>
          <button onClick={() => open("privacy")}>
            <LockKeyhole />
            {t("Privacy & sources", "隐私与来源")}
          </button>
          <span>
            {t(
              "Use it. Combine it. Modify it. Or build it.",
              "直接用、组合用、二次开发，或从头构建。",
            )}
          </span>
        </footer>
      </main>
      {panel && (
        <dialog
          open
          onKeyDown={(e) => {
            if (e.key === "Escape") open("");
          }}
        >
          <button
            autoFocus
            aria-label="Close"
            className="close"
            onClick={() => open("")}
          >
            <X />
          </button>
          {panel === "how" ? (
            <>
              <h2>{t("How it works", "使用说明")}</h2>
              <p>
                {t(
                  "Describe a task and constraints. We extract keywords and search GitHub, Hacker News, Wikipedia and selected official pages.",
                  "描述任务和限制。系统提取关键词，检索 GitHub、Hacker News、维基百科和精选官方资料。",
                )}
              </p>
              <p>
                {t(
                  "Edit the requirements. Open a cell to inspect the source. A match means the source mentions a feature. Verify it before adopting.",
                  "调整需求，点开矩阵单元格核对原文。匹配表示来源提及该功能，采用前请实测。",
                )}
              </p>
            </>
          ) : panel === "privacy" ? (
            <>
              <h2>{t("Privacy & sources", "隐私与来源")}</h2>
              <p>
                {t(
                  "Search terms go to public search APIs. With AI enabled, your question and selected public excerpts go to models via Vercel AI Gateway. Omit secrets.",
                  "检索词会发送到公开搜索接口。开启 AI 时，问题和部分公开来源摘录会通过 Vercel AI Gateway 发送给模型。请勿输入机密。",
                )}
              </p>
              <p>
                {t(
                  "History and saved reports stay in this browser. Clear them in History. Anonymous event logs exclude your text. Results may be cached for five minutes.",
                  "历史与报告保存在本机，可在历史中清空。匿名事件不含输入。结果可能缓存五分钟。",
                )}
              </p>
            </>
          ) : (
            <>
              <h2>{t("History & saved reports", "历史与收藏")}</h2>
              {[...new Set([...Object.keys(bookmarks), ...history])].map(
                (x) => (
                  <button
                    className="record"
                    key={x}
                    onClick={() => {
                      if (bookmarks[x]) {
                        reset();
                        setQ(x);
                        show({ ...bookmarks[x], cached: true });
                      } else run(x);
                    }}
                  >
                    {bookmarks[x] ? <Bookmark /> : <History />}
                    {x}
                    <ArrowRight />
                  </button>
                ),
              )}
              {history.length || Object.keys(bookmarks).length ? (
                <button
                  onClick={() => {
                    save([]);
                    mark({});
                    store("saved", {});
                    store("history", []);
                  }}
                >
                  {t("Clear all", "全部清空")}
                </button>
              ) : (
                t("No searches yet.", "暂无搜索。")
              )}
            </>
          )}
        </dialog>
      )}
    </>
  );
}
