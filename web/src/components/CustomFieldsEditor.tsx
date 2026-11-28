"use client";

import { useEffect, useRef, useState } from "react";

type Props = {
  value: Record<string, string>;
  onChange: (next: Record<string, string>) => void;
};

type FieldRow = {
  id: string;
  key: string;
  value: string;
};

let nextRowId = 0;

function rowId() {
  nextRowId += 1;
  return `custom-field-${nextRowId}`;
}

function rowsFrom(value: Record<string, string>): FieldRow[] {
  return Object.entries(value).map(([key, fieldValue]) => ({ id: rowId(), key, value: fieldValue }));
}

function recordFrom(rows: FieldRow[]): Record<string, string> | null {
  const keys = rows.map((row) => row.key);
  if (keys.some((key) => !key.trim())) return null;
  if (new Set(keys).size !== keys.length) return null;
  return Object.fromEntries(rows.map((row) => [row.key, row.value]));
}

export function CustomFieldsEditor({ value, onChange }: Props) {
  const [rows, setRows] = useState<FieldRow[]>(() => rowsFrom(value));
  const lastEmitted = useRef(value);

  useEffect(() => {
    if (JSON.stringify(lastEmitted.current) === JSON.stringify(value)) return;
    setRows(rowsFrom(value));
    lastEmitted.current = value;
  }, [value]);

  function publish(next: FieldRow[]) {
    const record = recordFrom(next);
    if (!record) return;
    lastEmitted.current = record;
    onChange(record);
  }

  function updateRow(id: string, key: string, fieldValue: string) {
    const next = rows.map((row) => (row.id === id ? { ...row, key, value: fieldValue } : row));
    setRows(next);
    publish(next);
  }

  function remove(id: string) {
    const next = rows.filter((row) => row.id !== id);
    setRows(next);
    publish(next);
  }

  function add() {
    const used = new Set(rows.map((row) => row.key));
    let suffix = rows.length + 1;
    while (used.has(`field_${suffix}`)) suffix += 1;
    const next = [...rows, { id: rowId(), key: `field_${suffix}`, value: "" }];
    setRows(next);
    publish(next);
  }

  const seen = new Map<string, string>();
  const duplicateIds = new Set<string>();
  for (const row of rows) {
    if (!row.key) continue;
    const prior = seen.get(row.key);
    if (prior) {
      duplicateIds.add(prior);
      duplicateIds.add(row.id);
    } else {
      seen.set(row.key, row.id);
    }
  }

  return (
    <div className="stack" style={{ gap: "0.4rem" }}>
      <span className="label">Custom fields</span>
      {rows.map((row, index) => {
        const duplicate = duplicateIds.has(row.id);
        const errorId = duplicate ? `${row.id}-error` : undefined;
        return (
          <div key={row.id} style={{ display: "grid", gridTemplateColumns: "1fr 1fr auto", gap: "0.4rem" }}>
            <div>
              <input
                className="input"
                value={row.key}
                aria-label={`Field ${index + 1} name`}
                aria-invalid={duplicate || undefined}
                aria-describedby={errorId}
                placeholder="contract_type"
                onChange={(event) => updateRow(row.id, event.target.value.toLowerCase().replace(/[^a-z0-9_]/g, ""), row.value)}
              />
              {duplicate ? <p id={errorId} className="err text-sm" role="alert">That field name is already used.</p> : null}
            </div>
            <input
              className="input"
              value={row.value}
              aria-label={`Field ${index + 1} value`}
              placeholder="Value"
              onChange={(event) => updateRow(row.id, row.key, event.target.value)}
            />
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => remove(row.id)}>
              Remove
            </button>
          </div>
        );
      })}
      <button
        type="button"
        className="btn btn-ghost btn-sm"
        onClick={add}
      >
        Add field
      </button>
    </div>
  );
}
