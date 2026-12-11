// ─────────────────────────────────────────────────────────────
// Motor del juego — funciones puras basadas en TIEMPO.
//
// El estado lleva `phaseStart` (epoch ms) y cada lectura calcula la fase
// según el tiempo; sin timers entre peticiones (ideal serverless).
//
// Es genérico sobre la tómbola activa: sale un número ("1".."100") o un
// nombre, según la lista de src/lib/tombolas.ts.
// ─────────────────────────────────────────────────────────────
import type { GameState } from './tombola'
import { DEFAULT_TOMBOLA, defOf, existeTombola } from './tombolas'
import { contarPremios } from './registro'

export const TOTAL_NUMBERS = 100
export const COUNTDOWN_FROM = 5
// La cuenta muestra 5, 4, 3, 2, 1, 0 — el 0 permanece un segundo completo
export const COUNTDOWN_MS = (COUNTDOWN_FROM + 1) * 1000
export const SPIN_MS = 1900
// Duración de la sirena visual/sonora cuando el anfitrión manda la alerta
export const ALERT_MS = 3500

export type ActionName =
  | 'press'
  | 'alert'
  | 'lock'
  | 'unlock'
  | 'toggleLock'
  | 'reset'
  | 'setQueue'
  | 'setTombola'
  | 'setPremio'
  | 'setAsignacion'

/** 'sin-premio': la tómbola de especie exige elegir premio antes de cantar */
export type ActionResult = 'ok' | 'busy' | 'empty' | 'sin-premio'

export interface ActionPayload {
  numbers?: unknown
  /** Lista del jefe: entradas programadas en orden (números o nombres) */
  entradas?: unknown
  tombola?: unknown
  premio?: unknown
  entrada?: unknown
  nombre?: unknown
}

/** Estado inicial de una ronda nueva */
export function freshState(): GameState {
  const def = defOf(DEFAULT_TOMBOLA)
  return {
    phase: 'idle',
    countdown: 0,
    drawn: [],
    lastNumber: null,
    remaining: def.entradas.length,
    total: def.entradas.length,
    alertSeq: 0,
    lockSeq: 0,
    locked: false,
    revealSeq: 0,
    fixedQueue: [],
    phaseStart: 0,
    tombola: DEFAULT_TOMBOLA,
    progress: {},
    premio: null,
    premiosUsados: {},
    ultimoPremio: null,
    asignaciones: {},
  }
}

/**
 * Elige la entrada de forma DETERMINISTA: la misma semilla produce siempre
 * la misma. Así, si la pantalla y el celular consultan a la vez, ambos
 * calculan lo mismo y el CAS deja una sola versión buena en el almacén.
 */
function pickFromPool(pool: string[], seed: number): string {
  // Mezcla FNV-1a sobre los caracteres de cada entrada + finalizador
  let h = seed >>> 0
  for (let i = 0; i < pool.length; i++) {
    const s = pool[i]
    for (let c = 0; c < s.length; c++) {
      h = (h ^ s.charCodeAt(c)) >>> 0
      h = Math.imul(h, 0x01000193) >>> 0
    }
    h = (h ^ (i + 1)) >>> 0
    h = Math.imul(h, 0x01000193) >>> 0
  }
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0
  h = (h ^ (h >>> 13)) >>> 0
  h = Math.imul(h, 0xc2b2ae35) >>> 0
  h = (h ^ (h >>> 16)) >>> 0
  return pool[h % pool.length]
}

/**
 * Avanza el estado según el reloj (transiciones automáticas):
 *  · countdown 5→0 (6 s)  →  spinning (1.9 s)  →  revealed (entrada cantada)
 *  · alert (3.5 s)        →  idle
 * Función pura: devuelve el MISMO objeto si no cambió nada.
 */
export function advance(state: GameState, now: number): GameState {
  if (state.phase === 'countdown') {
    const elapsed = now - state.phaseStart
    if (elapsed < COUNTDOWN_MS) {
      const countdown = Math.max(0, COUNTDOWN_FROM - Math.floor(elapsed / 1000))
      if (countdown === state.countdown) return state
      return { ...state, countdown }
    }
    return advance(
      { ...state, phase: 'spinning', countdown: 0, phaseStart: state.phaseStart + COUNTDOWN_MS },
      now,
    )
  }

  if (state.phase === 'spinning') {
    if (now - state.phaseStart < SPIN_MS) return state

    const def = defOf(state.tombola)
    // La lista del jefe manda: sale la siguiente entrada programada que
    // siga en el tambor (sirve para números y para nombres)
    const fijo = state.fixedQueue.find(
      (e) => !state.drawn.includes(e) && def.entradas.includes(e),
    )

    let picked: string
    if (fijo !== undefined) {
      picked = fijo
    } else {
      const pool = def.entradas.filter((e) => !state.drawn.includes(e))
      // Sin entradas en el tambor no hay nada que cantar: la ronda se cierra
      if (pool.length === 0) {
        return { ...state, phase: 'idle', countdown: 0, phaseStart: 0 }
      }
      const seed = (state.phaseStart ^ Math.imul(state.drawn.length + 1, 0x9e3779b1)) >>> 0
      picked = pickFromPool(pool, seed)
    }

    const drawn = [...state.drawn, picked]
    // Premio en especie que se entrega con esta entrada (si aplica)
    const premio = def.premiosEspecie ? state.premio : null
    // OJO: el premio NO se descuenta aquí. Se apunta cuál tocaba y el
    // contador baja solo cuando el anfitrión guarda al ganador: si la
    // persona no llegó, el premio sigue disponible.
    // Se apunta qué premio se llevó esta entrada (para el listado final)
    const asignaciones = premio
      ? {
          ...state.asignaciones,
          [state.tombola]: {
            ...(state.asignaciones[state.tombola] ?? {}),
            [picked]: { ...(state.asignaciones[state.tombola]?.[picked] ?? {}), premio },
          },
        }
      : state.asignaciones

    return {
      ...state,
      phase: 'revealed',
      drawn,
      lastNumber: picked,
      remaining: def.entradas.length - drawn.length,
      progress: { ...state.progress, [state.tombola]: drawn },
      fixedQueue: fijo !== undefined ? state.fixedQueue.filter((e) => e !== fijo) : state.fixedQueue,
      revealSeq: state.revealSeq + 1,
      phaseStart: 0,
      ultimoPremio: premio,
      asignaciones,
      // El premio se elige de nuevo para la siguiente tirada
      premio: def.premiosEspecie ? null : state.premio,
    }
  }

  if (state.phase === 'alert' && now - state.phaseStart >= ALERT_MS) {
    return { ...state, phase: 'idle', phaseStart: 0 }
  }

  return state
}

/**
 * Aplica una acción manual (botones del celular / del jefe).
 */
export function applyAction(
  state: GameState,
  action: ActionName,
  payload: ActionPayload,
  now: number,
): { state: GameState; result: ActionResult } {
  switch (action) {
    case 'press': {
      if (state.phase === 'countdown' || state.phase === 'spinning') {
        return { state, result: 'busy' }
      }
      if (state.remaining <= 0) {
        return { state, result: 'empty' }
      }
      // En premios en especie hay que elegir el premio antes de cantar
      const def = defOf(state.tombola)
      if (def.premiosEspecie && !state.premio) {
        return { state, result: 'sin-premio' }
      }
      return {
        state: {
          ...state,
          phase: 'countdown',
          countdown: COUNTDOWN_FROM,
          phaseStart: now,
          locked: false,
        },
        result: 'ok',
      }
    }

    case 'alert': {
      if (state.phase === 'countdown' || state.phase === 'spinning') {
        return { state, result: 'busy' }
      }
      return {
        state: {
          ...state,
          phase: 'alert',
          alertSeq: state.alertSeq + 1,
          phaseStart: now,
          locked: false,
        },
        result: 'ok',
      }
    }

    case 'lock': {
      return {
        state: { ...state, lockSeq: state.lockSeq + 1, locked: true },
        result: 'ok',
      }
    }

    case 'unlock': {
      return {
        state: { ...state, lockSeq: state.lockSeq + 1, locked: false },
        result: 'ok',
      }
    }

    case 'toggleLock': {
      return {
        state: { ...state, lockSeq: state.lockSeq + 1, locked: !state.locked },
        result: 'ok',
      }
    }

    case 'setTombola': {
      // Cambio de rifa desde el celular. El progreso de cada tómbola se
      // conserva en `progress`, así se puede volver sin perder lo cantado.
      const id = typeof payload?.tombola === 'string' ? payload.tombola : ''
      if (!existeTombola(id)) return { state, result: 'busy' }
      const def = defOf(id)
      const drawn = state.progress[id] ?? []
      return {
        state: {
          ...state,
          tombola: id,
          drawn,
          lastNumber: drawn.length > 0 ? drawn[drawn.length - 1] : null,
          remaining: def.entradas.length - drawn.length,
          total: def.entradas.length,
          // La lista es de la tómbola anterior: solo sobrevive lo que
          // también exista en la nueva
          fixedQueue: state.fixedQueue.filter((e) => def.entradas.includes(e)),
          premio: null,
          ultimoPremio: null,
          phase: 'idle',
          countdown: 0,
          phaseStart: 0,
          locked: false,
        },
        result: 'ok',
      }
    }

    case 'setPremio': {
      const def = defOf(state.tombola)
      if (!def.premiosEspecie) return { state, result: 'busy' }
      const p = typeof payload?.premio === 'string' ? payload.premio : null
      if (p !== null && !def.premiosEspecie.some((x) => x.nombre === p)) {
        return { state, result: 'busy' }
      }
      return { state: { ...state, premio: p }, result: 'ok' }
    }

    case 'setAsignacion': {
      // El anfitrión guarda al ganador de la entrada cantada (o liga un
      // número con su persona en "Registrar números").
      //
      // El premio se descuenta AQUÍ, no al cantar: si la persona no llegó
      // el anfitrión no guarda y el premio sigue disponible.
      const def = defOf(state.tombola)
      const entrada = typeof payload?.entrada === 'string' ? payload.entrada : ''
      const nombre = typeof payload?.nombre === 'string' ? payload.nombre.trim().slice(0, 60) : ''
      if (!def.entradas.includes(entrada)) return { state, result: 'busy' }
      const actual = state.asignaciones[state.tombola] ?? {}
      const siguiente = { ...actual }
      if (nombre) {
        siguiente[entrada] = { ...(actual[entrada] ?? {}), nombre }
      } else {
        // Vaciar el nombre deja solo el premio (o borra la entrada)
        const previo = actual[entrada]
        if (previo?.premio) siguiente[entrada] = { premio: previo.premio }
        else delete siguiente[entrada]
      }
      return {
        state: {
          ...state,
          asignaciones: { ...state.asignaciones, [state.tombola]: siguiente },
          // Se recalcula completo: guardar dos veces no duplica el conteo
          premiosUsados: def.premiosEspecie
            ? contarPremios(siguiente)
            : state.premiosUsados,
        },
        result: 'ok',
      }
    }

    case 'reset': {
      // Nueva ronda de la tómbola ACTIVA: se borra su historial y la lista
      // del jefe. Los contadores (alertas, bloqueos, revelaciones) siguen
      // creciendo y la pantalla queda despierta.
      const def = defOf(state.tombola)
      return {
        state: {
          ...state,
          phase: 'idle',
          countdown: 0,
          drawn: [],
          lastNumber: null,
          remaining: def.entradas.length,
          fixedQueue: [],
          phaseStart: 0,
          locked: false,
          premio: null,
          ultimoPremio: null,
          premiosUsados: def.premiosEspecie ? {} : state.premiosUsados,
          progress: { ...state.progress, [state.tombola]: [] },
          asignaciones: { ...state.asignaciones, [state.tombola]: {} },
        },
        result: 'ok',
      }
    }

    case 'setQueue': {
      // Lista del jefe: se descartan entradas que no existan en la tómbola
      // activa, duplicados y lo ya cantado. Vale para números y nombres.
      const def = defOf(state.tombola)
      const raw = Array.isArray(payload?.entradas)
        ? payload.entradas
        : Array.isArray(payload?.numbers)
          ? payload.numbers
          : []
      const seen = new Set<string>()
      const clean: string[] = []
      for (const item of raw) {
        const e = String(item)
        if (!def.entradas.includes(e)) continue
        if (seen.has(e) || state.drawn.includes(e)) continue
        seen.add(e)
        clean.push(e)
      }
      return { state: { ...state, fixedQueue: clean }, result: 'ok' }
    }

    default:
      return { state, result: 'busy' }
  }
}
