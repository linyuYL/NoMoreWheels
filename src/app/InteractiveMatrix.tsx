"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Report as MatrixReport } from "./api/search/route";
import type { Status as CellStatus } from "../lib/decision";
import "./matrix.css";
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
  const [sortByCoverage, setSortByCoverage] = useState(false);
  const [hideConflicts, setHideConflicts] = useState(false);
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
  const orderedRows = report.rows.map((row) => ({ row, count: coverage(row) }));
  if (sortByCoverage) orderedRows.sort((a, b) => b.count - a.count);
  const visibleRows = orderedRows.filter(
    ({ row }) =>
      !hiddenColumns.has(row.url) &&
      (!hideConflicts ||
        requiredIndexes.every((index) => row.cells[index] !== "Unsupported")),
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
        window.setTimeout(() => returnFocusRef.current?.focus(), 0);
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
  const reset = () => {
    setSelection(null);
    setSortByCoverage(false);
    setHideConflicts(false);
    setHiddenColumns(new Set());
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
        className="toolbar"
        role="group"
        aria-label={t("Matrix controls", "矩阵控制")}
      >
        <button
          disabled={!requiredIndexes.length}
          aria-pressed={sortByCoverage}
          className={sortByCoverage ? "control is-sorted" : "control"}
          onClick={() => setSortByCoverage((value) => !value)}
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
        <span className="toolbar-spacer" />
        <button className="reset" onClick={reset}>
          {t("Reset", "重置")}
        </button>
      </div>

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
              {visibleRows.map(({ row, count }) => (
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
          <button className="control" onClick={reset}>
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
                window.setTimeout(() => returnFocusRef.current?.focus(), 0);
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
