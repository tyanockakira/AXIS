type Cell = string | number | { minor: number }

function encode(cell: Cell, decimal: string) {
  if (typeof cell === 'string') {
    const unsafe = /^(?:[\t\r\n]|[\s\u200B-\u200F\uFEFF]*[=+@\-\uFF1D\uFF0B\uFF0D\uFF20])/u.test(cell)
    const text = unsafe ? "'" + cell : cell
    return '"' + text.replaceAll('"', '""') + '"'
  }
  if (typeof cell === 'number') return String(cell).replace('.', decimal)
  const absolute = Math.abs(cell.minor)
  const units = Math.floor(absolute / 100)
  const fraction = String(absolute % 100).padStart(2, '0')
  return `${cell.minor < 0 ? '-' : ''}${units}${decimal}${fraction}`
}

export function encodeCsv(rows: readonly (readonly Cell[])[], language: string) {
  const ukrainian = language.startsWith('uk')
  const separator = ukrainian ? ';' : ','
  const decimal = ukrainian ? ',' : '.'
  return '\uFEFF' + rows.map((row) => row.map((cell) => encode(cell, decimal)).join(separator)).join('\r\n') + '\r\n'
}
