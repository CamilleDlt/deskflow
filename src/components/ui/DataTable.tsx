// Tableau générique : on décrit les colonnes une fois, il affiche les lignes.
// Sur téléphone, le tableau défile horizontalement au lieu de déborder.
//
// Exemple :
//   <DataTable
//     rows={tickets}
//     rowKey={(t) => t.id}
//     columns={[{ key: "title", header: "Ticket", cell: (t) => t.title }]}
//   />
import type { ReactNode } from "react";

export type Column<T> = {
  key: string;
  header: string; // vide pour une colonne de boutons (lu « Actions » par un lecteur d'écran)
  cell: (row: T) => ReactNode;
  className?: string;
};

type DataTableProps<T> = {
  columns: Column<T>[];
  rows: T[];
  rowKey: (row: T) => string | number;
  // Classe supplémentaire par ligne (ex. fond rouge pour un ticket en retard).
  rowClassName?: (row: T) => string;
  emptyMessage?: string;
};

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  rowClassName,
  emptyMessage = "Aucun élément à afficher.",
}: DataTableProps<T>) {
  // Hors du tableau : sur téléphone, le message serait coupé par le défilement.
  if (rows.length === 0) {
    return <p className="border-t border-slate-200 px-5 py-10 text-center text-sm text-slate-500">{emptyMessage}</p>;
  }
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-y border-slate-200 bg-slate-50 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          <tr>
            {columns.map((column) => (
              <th key={column.key} scope="col" className={`px-5 py-3 ${column.className ?? ""}`}>
                {column.header || <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.map((row) => (
            <tr key={rowKey(row)} className={rowClassName?.(row) ?? ""}>
              {columns.map((column) => (
                <td key={column.key} className={`px-5 py-3.5 ${column.className ?? ""}`}>
                  {column.cell(row)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
