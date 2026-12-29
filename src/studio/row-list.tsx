import type { ReactNode } from "react"

export type RowItem = { id: string; name: string; picture?: ReactNode; values?: readonly ReactNode[]; actions?: ReactNode }
export type RowListProps = { label: string; columns?: readonly string[]; rows: readonly RowItem[]; onOpen?: (id: string, inNewTab: boolean) => void }

export function RowList({ label, columns, rows, onOpen }: RowListProps) {
  const width = Math.max(columns ? columns.length - 1 : 0, ...rows.map((row) => row.values?.length ?? 0))
  const cells = { "--cells": width } as object
  return (
    <div className="cr-rows body" role="table" aria-label={label} style={cells}>
      {columns && (
        <div className="cr-row cr-row-head small" role="row">
          {columns.map((name) => <span key={name} role="columnheader">{name}</span>)}
        </div>
      )}
      {rows.map((row) => (
        <div key={row.id} className="cr-row" role="row" data-opens={!!onOpen || undefined}>
          <span role="cell" className="cr-row-name">
            {row.picture}
            {onOpen ? <button type="button" onClick={(event) => onOpen(row.id, event.metaKey || event.ctrlKey)}>{row.name}</button> : <span>{row.name}</span>}
          </span>
          {Array.from({ length: width }, (_, i) => <span key={i} role="cell" className="cr-row-value">{row.values?.[i]}</span>)}
          {row.actions && <span className="cr-row-actions" role="cell">{row.actions}</span>}
        </div>
      ))}
    </div>
  )
}
