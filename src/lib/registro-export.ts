// ─────────────────────────────────────────────────────────────
// Exportar los ganadores guardados de una tómbola.
//
// Se genera CSV (se abre en Excel/Sheets y también como texto). Una fila
// por entrada guardada, en el orden en que salió, con la persona y el
// premio. Las entradas sin guardar NO se exportan.
// ─────────────────────────────────────────────────────────────

export type Registro = Record<string, { nombre?: string; premio?: string }>

function celda(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v
}

/** CSV de ganadores guardados, en el orden en que salieron */
export function construirGanadoresCsv(registro: Registro, orden: string[]): string {
  const filas = ['entrada,persona,premio']
  for (const e of orden) {
    const r = registro[e]
    if (!r?.nombre) continue
    filas.push([e, r.nombre, r.premio ?? ''].map(celda).join(','))
  }
  return filas.join('\n') + '\n'
}

/** Dispara la descarga de un archivo de texto en el navegador */
export function descargarArchivo(
  nombre: string,
  contenido: string,
  tipo = 'text/csv;charset=utf-8',
): void {
  const blob = new Blob([contenido], { type: tipo })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
