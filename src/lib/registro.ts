import type { GameState } from './tombola'

/**
 * Registro de ganadores por tómbola: entrada cantada → { nombre, premio }.
 *
 * `nombre` significa "guardado/entregado": el premio solo se descuenta
 * cuando el anfitrión lo guarda, para que si la persona no llegó no se
 * consuma el premio.
 */
export type RegistroAsignado = Record<string, { nombre?: string; premio?: string }>

/** El registro de una tómbola (por defecto, el de "Registrar números") */
export function registroDe(
  state: Pick<GameState, 'asignaciones'>,
  tombola = 'asignar',
): RegistroAsignado {
  return state.asignaciones[tombola] ?? {}
}

/** Nombre ligado a una entrada (null si no está registrada) */
export function nombreDe(
  state: Pick<GameState, 'asignaciones'>,
  entrada: string | null | undefined,
  tombola = 'asignar',
): string | null {
  if (!entrada) return null
  return registroDe(state, tombola)[entrada]?.nombre ?? null
}

/** Cuántos premios de cada tipo se han entregado (solo los guardados) */
export function contarPremios(registro: RegistroAsignado): Record<string, number> {
  const out: Record<string, number> = {}
  for (const v of Object.values(registro)) {
    if (v.nombre && v.premio) out[v.premio] = (out[v.premio] ?? 0) + 1
  }
  return out
}

/** Cuántas entradas están guardadas (con nombre) */
export function contarGuardados(registro: RegistroAsignado): number {
  return Object.values(registro).filter((v) => v.nombre).length
}

/**
 * Orden para exportar: primero lo cantado (orden de la rifa) y después lo
 * que se guardó sin cantarse (el registro previo), en orden numérico.
 */
export function ordenDeGuardados(drawn: string[], registro: RegistroAsignado): string[] {
  const resto = Object.keys(registro)
    .filter((e) => !drawn.includes(e))
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))
  return [...drawn, ...resto]
}
