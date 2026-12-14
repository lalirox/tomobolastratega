// ─────────────────────────────────────────────────────────────
// Ciclo de estado del servidor (lectura → avanzar → actuar → CAS).
//
// Vive aparte de la API route para poder probarlo sin levantar Next.js:
// la lógica de "nunca perder un número cantado" es la más delicada del
// proyecto y debe estar cubierta por tests.
//
// REGLA ANTI-NÚMEROS PERDIDOS: el reloj avanza primero (es el que
// materializa la bola al terminar el giro) y la acción se aplica sobre ese
// estado ya avanzado. Si al avanzar se cantó un número y la acción iba a
// cambiar la fase (otra tirada o la sirena), la acción se rechaza como
// 'busy' y gana el reloj: el número recién cantado siempre llega a la
// pantalla, nunca se traga y se ve otro en su lugar.
// ─────────────────────────────────────────────────────────────
import { INITIAL_STATE, type GameState } from './tombola'
import { DEFAULT_TOMBOLA, defOf, existeTombola } from './tombolas'
import {
  advance,
  applyAction,
  type ActionName,
  type ActionResult,
} from './tombola-engine'

/** Almacén mínimo: leer el estado crudo y escribirlo con compare-and-set */
export interface StateStore {
  readRaw(): Promise<string | null>
  casWrite(expected: string, next: string): Promise<boolean>
}

/**
 * Acciones que arrancan una fase nueva (cuenta atrás o sirena). Si llega
 * una de estas en el instante en que el tambor suelta la bola, se rechaza:
 * el número recién cantado debe presentarse primero.
 */
export const STARTS_NEW_PHASE: ActionName[] = ['press', 'alert']

/** Normaliza el estado guardado (incluye estados viejos o corruptos) */
export function parseState(raw: string | null): GameState {
  if (!raw) return INITIAL_STATE
  try {
    const parsed = JSON.parse(raw) as GameState
    if (
      parsed &&
      typeof parsed === 'object' &&
      typeof parsed.phase === 'string' &&
      Array.isArray(parsed.drawn) &&
      typeof parsed.alertSeq === 'number' &&
      typeof parsed.lockSeq === 'number'
    ) {
      // Tómbola activa: si el id guardado ya no existe, la primera
      const tombola =
        typeof parsed.tombola === 'string' && existeTombola(parsed.tombola)
          ? parsed.tombola
          : DEFAULT_TOMBOLA
      const def = defOf(tombola)
      // Estados viejos guardaban los números como number[]: se pasan a string
      const drawn = (Array.isArray(parsed.drawn) ? parsed.drawn : []).map(String)
      const progress =
        parsed.progress && typeof parsed.progress === 'object' ? parsed.progress : {}

      // Se listan los campos a propósito: así cualquier dato viejo del
      // estado (como la antigua lista programada) queda descartado.
      return {
        phase: parsed.phase,
        countdown: typeof parsed.countdown === 'number' ? parsed.countdown : 0,
        drawn,
        lastNumber: parsed.lastNumber == null ? null : String(parsed.lastNumber),
        // total/remaining siempre derivados de la tómbola activa
        total: def.entradas.length,
        remaining: Math.max(0, def.entradas.length - drawn.length),
        // Los contadores se fuerzan a número porque de ellos dependen los
        // overlays (alerta, bloqueo y entrada cantada).
        alertSeq: typeof parsed.alertSeq === 'number' ? parsed.alertSeq : 0,
        lockSeq: typeof parsed.lockSeq === 'number' ? parsed.lockSeq : 0,
        // Estado viejo sin `locked`: la pantalla arranca despierta.
        locked: parsed.locked === true,
        revealSeq: typeof parsed.revealSeq === 'number' ? parsed.revealSeq : 0,
        phaseStart: typeof parsed.phaseStart === 'number' ? parsed.phaseStart : 0,
        tombola,
        progress,
        premio: typeof parsed.premio === 'string' ? parsed.premio : null,
        premiosUsados:
          parsed.premiosUsados && typeof parsed.premiosUsados === 'object'
            ? parsed.premiosUsados
            : {},
        ultimoPremio: typeof parsed.ultimoPremio === 'string' ? parsed.ultimoPremio : null,
        asignaciones:
          parsed.asignaciones && typeof parsed.asignaciones === 'object'
            ? parsed.asignaciones
            : {},
      }
    }
  } catch {
    // JSON corrupto: se arranca de cero
  }
  return INITIAL_STATE
}

/**
 * Ciclo lectura → avanzar → actuar → escritura CAS. Si otra petición ganó
 * la carrera, reintenta con el valor fresco (hasta 6 veces).
 *
 * @param store  almacén (Upstash Redis en Vercel, memoria en local)
 * @param action  acción pedida, o null si solo es una consulta (GET)
 * @param mutate  cómo se aplica la acción al estado ya avanzado
 * @param now     reloj (inyectable para las pruebas)
 */
export async function withState(
  store: StateStore,
  action: ActionName | null,
  mutate?: (state: GameState) => { state: GameState; result: ActionResult },
  now: () => number = Date.now,
): Promise<{ result: ActionResult; state: GameState }> {
  let last: { result: ActionResult; state: GameState } | null = null
  for (let attempt = 0; attempt < 6; attempt++) {
    const raw = await store.readRaw()
    const current = parseState(raw)
    // 1) El reloj avanza: puede terminar el giro y materializar la bola.
    const advanced = advance(current, now())
    // 2) La acción se aplica sobre el estado ya avanzado.
    const applied = mutate ? mutate(advanced) : null
    let result: ActionResult = applied ? applied.result : 'ok'
    let next = applied ? applied.state : advanced
    if (
      applied &&
      result === 'ok' &&
      action !== null &&
      STARTS_NEW_PHASE.includes(action) &&
      applied.state.phase !== advanced.phase &&
      advanced.revealSeq !== current.revealSeq
    ) {
      // Se acaba de cantar una bola y la acción iba a cambiar la fase:
      // primero se presenta el número, la acción espera.
      result = 'busy'
      next = advanced
    }
    last = { result, state: next }
    const ok = await store.casWrite(raw ?? '', JSON.stringify(next))
    if (ok) return last
  }
  // No se pudo escribir tras los reintentos: se devuelve el estado YA
  // GUARDADO, nunca uno calculado en local. Si no, el cliente vería un
  // número que no es el que quedó en el almacén y en la siguiente
  // consulta aparecería otro distinto.
  const committed = parseState(await store.readRaw())
  return { result: last?.result ?? 'ok', state: committed }
}

/** Atajo: aplica una acción del juego (usado por la API) */
export async function applyGameAction(
  store: StateStore,
  action: ActionName,
  payload: {
    tombola?: unknown
    premio?: unknown
    entrada?: unknown
    nombre?: unknown
  } = {},
  now: () => number = Date.now,
): Promise<{ result: ActionResult; state: GameState }> {
  return withState(
    store,
    action,
    (state) => applyAction(state, action, payload, now()),
    now,
  )
}
