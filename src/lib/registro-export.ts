// ─────────────────────────────────────────────────────────────
// Exportar el registro de números (quién tiene cada número).
//
// Se genera Markdown: es texto plano, legible en cualquier editor y
// también se abre como .txt. Incluye la tabla de asignados y la lista de
// los números que faltan por asignar.
// ─────────────────────────────────────────────────────────────

export type Registro = Record<string, { nombre?: string; premio?: string }>

/** Construye el contenido Markdown del registro (función pura) */
export function construirRegistroMd(
  registro: Registro,
  total: number,
  cuando: Date = new Date(),
): string {
  const asignados = Object.entries(registro)
    .filter(([, v]) => Boolean(v.nombre))
    .sort((a, b) => Number(a[0]) - Number(b[0]))

  const todos = Array.from({ length: total }, (_, i) => String(i + 1))
  const puestos = new Set(asignados.map(([n]) => n))
  const sinAsignar = todos.filter((n) => !puestos.has(n))

  const lineas: string[] = [
    '# Registro de números — Posada Stratega Consultores 2026',
    '',
    `Generado: ${cuando.toLocaleString('es-MX')}`,
    '',
    `Registrados: **${asignados.length}** de ${total}`,
    '',
  ]

  if (asignados.length > 0) {
    lineas.push('| Número | Persona |', '| ---: | --- |')
    for (const [n, v] of asignados) {
      const nombre = (v.nombre ?? '').replace(/\|/g, '\\|')
      lineas.push(`| ${n} | ${nombre} |`)
    }
    lineas.push('')
  } else {
    lineas.push('_Todavía no hay números registrados._', '')
  }

  if (sinAsignar.length > 0 && sinAsignar.length < total) {
    lineas.push(`Sin asignar (${sinAsignar.length}): ${sinAsignar.join(', ')}`, '')
  }

  return lineas.join('\n')
}

/** Dispara la descarga de un archivo de texto en el navegador */
export function descargarArchivo(
  nombre: string,
  contenido: string,
  tipo = 'text/markdown;charset=utf-8',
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
