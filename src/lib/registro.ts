import type { GameState } from './tombola'

/**
 * Registro de números: el anfitrión liga cada número con la persona que lo
 * tiene en la tómbola "Registrar números". Las rifas lo aprovechan para
 * mostrar el nombre en lugar del número.
 */
export type RegistroAsignado = Record<string, { nombre?: string; premio?: string }>

/** El registro que se llena en la tómbola "Registrar números" */
export function registroDe(state: Pick<GameState, 'asignaciones'>): RegistroAsignado {
  return state.asignaciones['asignar'] ?? {}
}

/** Nombre ligado a una entrada (null si no está registrada) */
export function nombreDe(
  state: Pick<GameState, 'asignaciones'>,
  entrada: string | null | undefined,
): string | null {
  if (!entrada) return null
  return registroDe(state)[entrada]?.nombre ?? null
}
