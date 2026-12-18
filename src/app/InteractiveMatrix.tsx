"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Report as MatrixReport } from "./api/search/route";
import type { Status as CellStatus } from "../lib/decision";
import "./matrix.css";
import { simulate } from "./simulator";
import { check } from "../lib/decision";
export type InteractiveMatrixProps = {
  report: MatrixReport;
  t: (en: string, zh: string) => string;
  translateTerm: (term: string) => string;
  onOpen: () => void;
  onFlag: (source: string) => void;
};

type Selection = { url: string; feature: number } | null;

const statusMeta: Record<
  CellStatus,
  { icon: string; tone: string; en: string; zh: string }
> = {
  Supported: { icon: "✓", tone: "good", en: "Supported", zh: "支持" },
  Partial: { icon: "~", tone: "partial", en: "Partial", zh: "部分匹配" },
  Unsupported: { icon: "×", tone: "bad", en: "Unsupported", zh: "不支持" },
  Unknown: { icon: "?", tone: "unknown", en: "Unknown", zh: "未知" },
};

export function InteractiveMatrix({
  report,
  t,
  translateTerm,
  onOpen,
  onFlag,
}: InteractiveMatrixProps) {
  const [weights, setWeights] = useState<number[] | null>(null);
  const [sortByCoverage, setSortByCoverage] = useState(false);
  const [hideConflicts, setHideConflicts] = useState(false);
  const [platform, setPlatform] = useState("");
  const [filters, setFilters] = useState<string[]>([]);
  const [strict, setStrict] = useState(true);
  const [hiddenColumns, setHiddenColumns] = useState<Set<string>>(new Set());
  const [selection, setSelection] = useState<Selection>(null);
  const [announcement, setAnnouncement] = useState("");
  const drawerRef = useRef<HTMLElement>(null);
  const returnFocusRef = useRef<HTMLButtonElement | null>(null);
  const requiredIndexes = useMemo(
    () => report.needs.flatMap((need, index) => (need.required ? [index] : [])),
    [report.needs],
  );
  const coverage = (row: MatrixReport["rows"][number]) =>
    requiredIndexes.filter((i) => row.cells[i] === "Supported").length;
  const active = platform ? [platform, ...filters] : filters;
  const candidates = report.rows
    .map((row) => {
      const checks = active.map((term) => {
        const index = report.needs.findIndex(
          (n) => n.term.toLowerCase() === term.toLowerCase(),
        );
        return { term, status: row.cells[index] ?? check(row, term) };
      });
      return { row, checks };
    })
    .filter(
      ({ row, checks }) =>
        !hiddenColumns.has(row.url) &&
        (!hideConflicts ||
          requiredIndexes.every((i) => row.cells[i] !== "Unsupported")) &&
        checks.every(({ status }) =>
          strict ? status === "Supported" : status !== "Unsupported",
        ),
    );
  const ranking =
    weights &&
    simulate(
      candidates.map(({ row }) => row),
      report.needs.map((n) => n.required),
      weights,
    );
  const visibleRows = candidates.map(({ row, checks }) => ({
    row,
    checks,
    count: coverage(row),
    fit: ranking?.find((x) => x.url === row.url),
  }));
  if (ranking)
    visibleRows.sort(
      (a, b) => ranking.indexOf(a.fit!) - ranking.indexOf(b.fit!),
    );
  else if (sortByCoverage) visibleRows.sort((a, b) => b.count - a.count);
  const best = visibleRows[0]?.fit;
  const leaders = visibleRows.filter(
    ({ fit }) => fit && !fit.conflict && fit.score === best?.score,
  );
  const selectedRow = selection
    ? report.rows.find((row) => row.url === selection.url)
    : undefined;
  const selectedFeature =
    selection && report.needs[selection.feature]
      ? report.needs[selection.feature]
      : undefined;

  useEffect(() => {
    if (!selection) return;
    drawerRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelection(null);
        returnFocusRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selection]);

  const statusLabel = (status: CellStatus) =>
    t(statusMeta[status].en, statusMeta[status].zh);
  const toggleColumn = (url: string) => {
    if (selection?.url === url) setSelection(null);
    setHiddenColumns((current) => {
      const next = new Set(current);
      if (next.has(url)) next.delete(url);
      else next.add(url);
      return next;
    });
  };
  const clearFilters = () => {
    setSortByCoverage(false);
    setSelection(null);
    setPlatform("");
    setFilters([]);
    setStrict(true);
    setHideConflicts(false);
    setHiddenColumns(new Set());
  };
  const reset = () => {
    clearFilters();
    setWeights(null);
    setAnnouncement(
      t("Original order and filters restored", "已恢复原始顺序和筛选"),
    );
  };
  const openCell = (
    url: string,
    feature: number,
    button: HTMLButtonElement,
  ) => {
    returnFocusRef.current = button;
    setSelection({ url, feature });
  };

  return (
    <section
      className="matrix"
      aria-label={t(
        "NoMoreWheels requirements matrix",
        "NoMoreWheels 需求矩阵",
      )}
    >
      <div
        className="quick"
        role="group"
        aria-label={t("Quick filters", "快捷筛选")}
        onChange={() => setSelection(null)}
      >
        <div>
          <strong>{t("Quick filters", "快捷筛选")}</strong>
          <span aria-live="polite">
            {visibleRows.length} / {report.rows.length} {t("shown", "个可见")}
          </span>
          <button onClick={clearFilters}>
            {t("Clear filters", "清除筛选")}
          </button>
        </div>
        <div>
          <label>
            {t("Platform", "运行平台")}
            <select
              value={platform}
              onChange={(e) => setPlatform(e.target.value)}
            >
              <option value="">{t("All platforms", "全部平台")}</option>
              {["Windows", "macOS", "Linux", "Android", "iOS", "Web based"].map(
                (os) => (
                  <option key={os} value={os}>
                    {os === "Web based" ? "Web" : os}
                  </option>
                ),
              )}
            </select>
          </label>
          {["Offline", "Free", "Open source"].map((term) => (
            <label key={term}>
              <input
                type="checkbox"
                checked={filters.includes(term)}
                onChange={(e) =>
                  setFilters(
                    e.target.checked
                      ? [...filters, term]
                      : filters.filter((x) => x !== term),
                  )
                }
              />
              {translateTerm(term)}
            </label>
          ))}
        </div>
        <div>
          <label>
            <input
              type="checkbox"
              checked={strict}
              onChange={(e) => setStrict(e.target.checked)}
            />
            {t("Confirmed only", "仅看已确认支持")}
          </label>
          <small>
            {t(
              "Uncheck to include partial and unknown matches. Weights apply to visible results.",
              "取消勾选可保留部分匹配和未知项。权重排名仅计算可见候选。",
            )}
          </small>
        </div>
      </div>
      <div
        className="toolbar"
        role="group"
        aria-label={t("Matrix controls", "矩阵控制")}
      >
        <button
          disabled={!requiredIndexes.length}
          aria-pressed={sortByCoverage}
          className={sortByCoverage ? "control is-sorted" : "control"}
          onClick={() => {
            setWeights(null);
            setSortByCoverage((value) => !value);
          }}
        >
          {t("Best required fit", "按必选项覆盖数排序")}{" "}
          <span aria-hidden="true">↕</span>
        </button>
        <label className="switch">
          <input
            type="checkbox"
            checked={hideConflicts}
            disabled={!requiredIndexes.length}
            onChange={(event) => {
              if (
                event.target.checked &&
                selectedRow &&
                requiredIndexes.some(
                  (i) => selectedRow.cells[i] === "Unsupported",
                )
              )
                setSelection(null);
              setHideConflicts(event.target.checked);
            }}
          />
          <span className="switch-track" />
          {t("Hide conflicts", "隐藏必选项冲突")}
        </label>
        <button
          className="control simulator"
          aria-pressed={!!weights}
          onClick={() => {
            setSortByCoverage(false);
            setWeights(
              weights ? null : report.needs.map((n) => (n.required ? 100 : 50)),
            );
          }}
        >
          {t("Simulate priorities", "权重模拟")}
        </button>
        <span className="toolbar-spacer" />
        <button className="reset" onClick={reset}>
          {t("Reset", "重置")}
        </button>
      </div>

      {weights && (
        <section className="priorities">
          <strong>{t("Decision simulator", "实时决策模拟器")}</strong>
          <p>
            {t(
              "Supported earns full weight, partial earns half, others earn zero. Required conflicts rank last. Only the visible comparison changes.",
              "支持得全分，部分匹配得一半，其余零分。必选项冲突排最后。仅模拟当前对比，不修改原报告。",
            )}
          </p>
          <div>
            {report.needs.map((n, i) => (
              <label key={n.term}>
                {translateTerm(n.term)}
                <b>{weights[i]}</b>
                <input
                  type="range"
                  aria-label={translateTerm(n.term)}
                  min={0}
                  max={100}
                  value={weights[i]}
                  onChange={(e) =>
                    setWeights(
                      weights.map((v, j) =>
                        j === i ? Number(e.target.value) : v,
                      ),
                    )
                  }
                />
              </label>
            ))}
          </div>
          <output>
            {!weights.some(Boolean)
              ? t("Raise a weight to compare", "请调高至少一项权重")
              : !best
                ? t("No visible candidates", "暂无可见候选")
                : best.conflict
                  ? t(
                      "All visible candidates conflict",
                      "可见候选均有必选项冲突",
                    )
                  : !best.score
                    ? t("No matching evidence", "没有匹配证据")
                    : (leaders.length > 1
                        ? t("Tied: ", "并列：")
                        : t("Top fit: ", "当前首选：")) +
                      leaders.map((x) => x.row.name).join(" / ") +
                      " · " +
                      best.score +
                      "%"}
          </output>
        </section>
      )}
      <div className="legend" aria-label={t("Status legend", "状态图例")}>
        {(Object.keys(statusMeta) as CellStatus[]).map((status) => (
          <span key={status}>
            <b className={`status-dot ${statusMeta[status].tone}`}>
              {statusMeta[status].icon}
            </b>
            {statusLabel(status)}
          </span>
        ))}
        <span className="legend-note">
          {requiredIndexes.length
            ? t(
                `${requiredIndexes.length} required`,
                `${requiredIndexes.length} 项必选`,
              )
            : t("No required needs", "没有必选项")}
        </span>
      </div>

      {requiredIndexes.length === 0 && (
        <div className="notice">
          {t(
            "No required needs: fit sorting and conflict hiding are inactive.",
            "没有必选项：匹配排序和冲突隐藏已停用。",
          )}
        </div>
      )}
      <div className="table-frame">
        <table style={{ minWidth: 110 + visibleRows.length * 180 }}>
          <thead>
            <tr>
              <th className="feature-col">
                {t("Needs", "需求")}
                <small>
                  {report.needs.length} {t("signals", "项")}
                </small>
              </th>
              {visibleRows.map(({ row, count, fit, checks }) => (
                <th key={row.url}>
                  <div className="candidate-head">
                    <a
                      onClick={onOpen}
                      href={row.url}
                      target={row.url.startsWith("http") ? "_blank" : undefined}
                      rel="noreferrer"
                    >
                      {row.name}
                    </a>
                    <button
                      className="hide-button"
                      aria-label={`${t("Hide", "隐藏")} ${row.name}`}
                      onClick={() => toggleColumn(row.url)}
                    >
                      ×
                    </button>
                  </div>
                  {checks.map(({ term, status }) => (
                    <small key={term}>
                      {translateTerm(term)} · {statusLabel(status)}
                    </small>
                  ))}
                  {fit && (
                    <strong>
                      {fit.conflict
                        ? t("Conflict", "必选冲突")
                        : fit.score === null
                          ? "—"
                          : fit.score + "%"}
                    </strong>
                  )}
                  {requiredIndexes.length > 0 && (
                    <div>
                      {t("Required", "必选项")} {count}/{requiredIndexes.length}
                    </div>
                  )}
                  <small>
                    {row.source} {row.stars !== undefined && "★ " + row.stars}{" "}
                    {row.license} {row.updated}
                  </small>
                  {row.official && (
                    <a
                      href={row.official}
                      target="_blank"
                      rel="noreferrer"
                      onClick={onOpen}
                    >
                      {t("Website", "网站")} ↗
                    </a>
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {report.needs.map((need, featureIndex) => (
              <tr key={need.term}>
                <th className="feature-col">
                  <span>{translateTerm(need.term)}</span>
                  {need.required && (
                    <span className="required">{t("required", "必选")}</span>
                  )}
                </th>
                {visibleRows.map(({ row }) => {
                  const status = row.cells[featureIndex] || "Unknown";
                  return (
                    <td key={row.url}>
                      <button
                        className="cell-button"
                        onClick={(event) =>
                          openCell(row.url, featureIndex, event.currentTarget)
                        }
                        aria-label={`${row.name}, ${translateTerm(need.term)}: ${statusLabel(status)}`}
                      >
                        <b className={`status-dot ${statusMeta[status].tone}`}>
                          {statusMeta[status].icon}
                        </b>
                        <span>{statusLabel(status)}</span>
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {report.rows.length === 0 && (
        <div className="empty">
          {t("No candidates in this report yet.", "此报告中还没有候选项。")}
        </div>
      )}
      {report.rows.length > 0 && visibleRows.length === 0 && (
        <div className="empty">
          <strong>{t("Nothing visible", "没有可见候选")}</strong>
          <span>
            {t(
              "Restore a hidden column or reset the filters to continue.",
              "恢复隐藏列或重置筛选以继续。",
            )}
          </span>
          <button className="control" onClick={clearFilters}>
            {t("Restore all candidates", "恢复所有候选")}
          </button>
        </div>
      )}
      {hiddenColumns.size > 0 && visibleRows.length > 0 && (
        <div className="hidden-list">
          {t("Hidden candidates", "已隐藏候选")}:{" "}
          {report.rows
            .filter((row) => hiddenColumns.has(row.url))
            .map((row) => (
              <button key={row.url} onClick={() => toggleColumn(row.url)}>
                {row.name} +
              </button>
            ))}
        </div>
      )}
      <p className="sr-only" aria-live="polite">
        {announcement}
      </p>

      {selection && selectedRow && selectedFeature && (
        <aside
          className="drawer"
          role="dialog"
          aria-labelledby="evidence-title"
          tabIndex={-1}
          ref={drawerRef}
        >
          <div className="drawer-top">
            <span className="eyebrow">
              {t("Evidence", "证据")} / {selectedRow.source}
            </span>
            <button
              className="close"
              onClick={() => {
                setSelection(null);
                returnFocusRef.current?.focus();
              }}
              aria-label={t("Close evidence", "关闭证据")}
            >
              ×
            </button>
          </div>
          <h2 id="evidence-title">
            {selectedRow.name} <span>×</span>{" "}
            {translateTerm(selectedFeature.term)}
          </h2>
          <div className="drawer-status">
            <b
              className={`status-dot ${statusMeta[selectedRow.cells[selection.feature] || "Unknown"].tone}`}
            >
              {
                statusMeta[selectedRow.cells[selection.feature] || "Unknown"]
                  .icon
              }
            </b>
            {statusLabel(selectedRow.cells[selection.feature] || "Unknown")}
          </div>
          {selectedRow.quotes?.[selection.feature] && (
            <p>
              <strong>{t("AI matched this passage", "AI 匹配的原文")}</strong>
              <br />“{selectedRow.quotes[selection.feature]}”
            </p>
          )}
          <p className="excerpt">
            {selectedRow.excerpt ||
              t("No evidence excerpt was supplied.", "未提供证据摘录。")}
          </p>
          <dl>
            <div>
              <dt>{t("Source", "来源")}</dt>
              <dd>{selectedRow.source}</dd>
            </div>
            <div>
              <dt>{t("Date", "日期")}</dt>
              <dd>{selectedRow.date}</dd>
            </div>
            {selectedRow.license && (
              <div>
                <dt>{t("License", "许可证")}</dt>
                <dd>{selectedRow.license}</dd>
              </div>
            )}
          </dl>
          <div className="drawer-actions">
            <a
              onClick={onOpen}
              href={selectedRow.url}
              target={selectedRow.url.startsWith("http") ? "_blank" : undefined}
              rel="noreferrer"
            >
              {t("Visit evidence", "查看证据")} ↗
            </a>
            <button onClick={() => onFlag(selectedRow.source)}>
              {t("Report mismatch", "标记误判")}
            </button>
          </div>
        </aside>
      )}
    </section>
  );
}
