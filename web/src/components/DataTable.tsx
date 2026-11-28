"use client";

import type { CSSProperties, ReactNode } from "react";
import { useState } from "react";

export type Column<T> = {
  key: string;
  label: string;
  sortable?: boolean;
  render: (row: T) => ReactNode;
  sortValue?: (row: T) => string | number | null;
  style?: CSSProperties;
};

export function DataTable<T extends { id: string }>({
  columns,
  rows,
  onRowClick,
  sortKey: externalSortKey,
  onSortChange,
  emptyMessage = "No data",
  loading,
}: {
  columns: Column<T>[];
  rows: T[];
  onRowClick?: (row: T) => void;
  sortKey?: string;
  onSortChange?: (key: string) => void;
  emptyMessage?: string;
  loading?: boolean;
}) {
  const [internalSort, setInternalSort] = useState<{ key: string; dir: "asc" | "desc" } | null>(null);
  const sortKey = externalSortKey ?? internalSort?.key;
  const direction = internalSort?.dir ?? "asc";
  const sortColumn = columns.find((column) => column.key === sortKey);

  function handleSort(key: string) {
    if (onSortChange) {
      onSortChange(key);
      return;
    }
    setInternalSort((previous) => ({
      key,
      dir: previous?.key === key && previous.dir === "asc" ? "desc" : "asc",
    }));
  }

  if (loading) {
    return (
      <div className="workbench-table-loading" role="status" aria-label="Loading records">
        {Array.from({ length: 5 }, (_, index) => <span key={index} aria-hidden />)}
      </div>
    );
  }

  if (rows.length === 0) {
    return <div className="workbench-table-empty">{emptyMessage}</div>;
  }

  let visible = rows;
  if (sortColumn) {
    const value = sortColumn.sortValue ?? ((row: T) => (row as Record<string, unknown>)[sortColumn.key]);
    visible = rows.map((row) => ({ row, value: value(row) })).sort((left, right) => {
      const a = left.value;
      const b = right.value;
      const order = typeof a === "number" && typeof b === "number"
        ? a - b
        : String(a ?? "").localeCompare(String(b ?? ""));
      return direction === "asc" ? order : -order;
    }).map(({ row }) => row);
  }

  return (
    <div className="workbench-table-scroll" role="region" aria-label="Records" tabIndex={0}>
      <table className="workbench-table">
        <thead>
          <tr>
            {columns.map((column) => (
              <th
                key={column.key}
                scope="col"
                style={column.style}
                aria-label={column.label || "Actions"}
                aria-sort={sortKey === column.key ? direction === "asc" ? "ascending" : "descending" : undefined}
              >
                {column.sortable ? (
                  <button type="button" onClick={() => handleSort(column.key)}>
                    {column.label}
                    <span aria-hidden>{sortKey === column.key ? direction === "asc" ? "↑" : "↓" : "↕"}</span>
                  </button>
                ) : column.label}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {visible.map((row) => (
            <tr key={row.id} data-clickable={Boolean(onRowClick)} onClick={onRowClick ? (event) => {
              if (event.target instanceof Element && event.target.closest("a, button, input, select, textarea, [role='menu']")) return;
              onRowClick(row);
            } : undefined}>
              {columns.map((column) => (
                <td key={column.key} style={column.style}>{column.render(row)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
