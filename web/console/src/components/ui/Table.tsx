export interface Column<T = any> {
  key: keyof T | string;
  header: string;
  render?: (row: any) => React.ReactNode;
  className?: string;
}

export interface TableProps<T = any> {
  columns: Column<any>[];
  data: any[];
  keyField: keyof any;
  emptyMessage?: string;
  loading?: boolean;
}

export function Table<T = any>({
  columns,
  data,
  keyField,
  emptyMessage = "No data",
  loading = false,
}: TableProps<T>) {
  return (
    <div className="overflow-x-auto rounded-xl shadow-sm border border-slate-200 bg-white">
      <table className="min-w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 bg-slate-50/50">
            {columns.map((col) => (
              <th
                key={String(col.key)}
                className={`px-6 py-3.5 text-left text-xs font-semibold text-slate-500 uppercase tracking-wider ${col.className ?? ""}`}
              >
                {col.header}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {loading ? (
            <tr>
              <td colSpan={columns.length} className="px-6 py-12 text-center text-slate-500">
                <div className="flex justify-center items-center gap-2">
                  <div className="w-4 h-4 rounded-full border-2 border-blue-600 border-t-transparent animate-spin"></div>
                  <span>Loading data...</span>
                </div>
              </td>
            </tr>
          ) : data.length === 0 ? (
            <tr>
              <td colSpan={columns.length} className="px-6 py-16 text-center">
                <p className="text-slate-500 text-sm">{emptyMessage}</p>
              </td>
            </tr>
          ) : (
            data.map((row) => (
              <tr key={String(row[keyField])} className="hover:bg-slate-50 transition-colors">
                {columns.map((col) => (
                  <td key={String(col.key)} className={`px-6 py-4 text-slate-900 ${col.className ?? ""}`}>
                    {col.render
                      ? col.render(row)
                      : String(row[col.key as keyof T] ?? "—")}
                  </td>
                ))}
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
}
