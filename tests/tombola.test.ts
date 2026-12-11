// ─────────────────────────────────────────────────────────────
// Pruebas del motor de la tómbola y del ciclo del servidor.
//
// Se ejecutan con:  bun test
//
// Congelan las invariantes que sostienen el juego en vivo:
//  · el motor es puro (el mismo estado → la misma entrada)
//  · una entrada cantada NUNCA se traga
//  · cada tómbola canta sus entradas sin repetir
//  · cambiar de tómbola conserva el progreso de cada una
//  · los premios en especie exigen elegir premio antes de cantar
// ─────────────────────────────────────────────────────────────
/// <reference types="bun-types" />
import { describe, expect, test } from 'bun:test'
import {
  advance,
  applyAction,
  freshState,
  ALERT_MS,
  COUNTDOWN_MS,
  SPIN_MS,
} from '../src/lib/tombola-engine'
import { applyGameAction, withState, type StateStore } from '../src/lib/tombola-cycle'
import { decidePresentation } from '../src/lib/tombola-present'
import { diagnoseStore, evalBody } from '../src/lib/tombola-store'
import { TOMBOLAS, defOf } from '../src/lib/tombolas'
import { construirGanadoresCsv } from '../src/lib/registro-export'
import { contarGuardados, nombreDe, ordenDeGuardados, registroDe } from '../src/lib/registro'
import type { GameState } from '../src/lib/tombola'

const T = 1_700_000_000_000

/** Almacén en memoria con compare-and-set (como el de Upstash) */
function memoryStore() {
  let raw: string | null = null
  const store: StateStore = {
    readRaw: async () => raw,
    casWrite: async (expected: string, next: string) => {
      if ((raw ?? '') !== expected) return false
      raw = next
      return true
    },
  }
  return { store, read: () => raw }
}

/** Simula el reloj: ahora es una variable que el test mueve */
function clock(start = T) {
  let now = start
  return {
    now: () => now,
    advance: (ms: number) => {
      now += ms
      return now
    },
    set: (ms: number) => {
      now = ms
      return now
    },
  }
}

/** Corre una tirada completa (press → cuenta → giro → revelada) */
function tirar(state: GameState, t0: number): GameState {
  let s = applyAction(state, 'press', {}, t0).state
  s = advance(s, t0 + COUNTDOWN_MS)
  s = advance(s, t0 + COUNTDOWN_MS + SPIN_MS)
  return s
}

// ───────────────────────── motor ─────────────────────────
describe('motor del juego', () => {
  test('el motor es puro: el mismo estado y el mismo reloj eligen lo mismo', () => {
    const state: GameState = { ...freshState(), phase: 'spinning', phaseStart: T }
    const a = advance(state, T + SPIN_MS + 1)
    const b = advance(state, T + SPIN_MS + 1)
    expect(a.lastNumber).not.toBeNull()
    expect(a.lastNumber).toBe(b.lastNumber)
    expect(a.revealSeq).toBe(b.revealSeq)
  })

  test('el giro no suelta la entrada antes de tiempo', () => {
    const state: GameState = { ...freshState(), phase: 'spinning', phaseStart: T }
    const antes = advance(state, T + SPIN_MS - 1)
    expect(antes.phase).toBe('spinning')
    expect(antes.revealSeq).toBe(0)
  })

  test('la cuenta atrás dura 6 s y luego el tambor gira', () => {
    let state: GameState = { ...freshState(), phase: 'countdown', phaseStart: T }
    state = advance(state, T + 1000)
    expect(state.countdown).toBe(4)
    state = advance(state, T + COUNTDOWN_MS)
    expect(state.phase).toBe('spinning')
  })

  test('la ronda de 100 números canta las 100 entradas sin repetir', () => {
    let state = freshState()
    state = applyAction(state, 'setTombola', { tombola: 'especie' }, T).state
    state = applyAction(state, 'setPremio', { premio: 'BOCINA JBL' }, T).state
    const drawn: string[] = []
    for (let i = 0; i < 100; i++) {
      const t0 = T + i * 100_000
      state = applyAction(state, 'setPremio', { premio: 'BOCINA JBL' }, t0).state
      state = tirar(state, t0)
      expect(state.phase).toBe('revealed')
      drawn.push(state.lastNumber as string)
    }
    expect(drawn.length).toBe(100)
    expect(new Set(drawn).size).toBe(100)
    expect(state.remaining).toBe(0)
  })

  test('la lista del jefe sale primero y en el orden programado', () => {
    const cola = [7, 42, 13]
    let state = freshState()
    state = applyAction(state, 'setTombola', { tombola: 'especie' }, T).state
    state = applyAction(state, 'setQueue', { entradas: cola.map(String) }, T).state
    const salida: string[] = []
    for (let i = 0; i < cola.length; i++) {
      const t0 = T + i * 100_000
      state = applyAction(state, 'setPremio', { premio: 'BOCINA JBL' }, t0).state
      state = tirar(state, t0)
      salida.push(state.lastNumber as string)
    }
    expect(salida).toEqual(['7', '42', '13'])
    expect(state.fixedQueue).toEqual([])
  })

  test('la lista del jefe ignora duplicados, inválidos y ya cantados', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'especie' }, T).state
    state = { ...state, drawn: ['5'] }
    state = applyAction(state, 'setQueue', { entradas: ['5', '5', '0', '101', '-3', 'x', '9'] }, T).state
    expect(state.fixedQueue).toEqual(['9'])
  })

  test('la lista del jefe también funciona con nombres', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'nuevos' }, T).state
    const nombres = ['LORENA QUINTERO RUIZ', 'ALEXA HIDALGO CRUZ']
    state = applyAction(state, 'setQueue', { entradas: nombres }, T).state
    expect(state.fixedQueue).toEqual(nombres)

    const salida: string[] = []
    for (let i = 0; i < nombres.length; i++) {
      const t0 = T + i * 100_000
      state = tirar(state, t0)
      salida.push(state.lastNumber as string)
    }
    expect(salida).toEqual(nombres)
    expect(state.fixedQueue).toEqual([])
  })

  test('al cambiar de tómbola la lista se queda solo con lo que existe ahí', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'nuevos' }, T).state
    state = applyAction(state, 'setQueue', { entradas: ['GIGIO'] }, T).state
    expect(state.fixedQueue).toEqual([])
    state = applyAction(state, 'setTombola', { tombola: 'cinco-siete' }, T).state
    state = applyAction(state, 'setQueue', { entradas: ['GIGIO', 'PAOLA GLZ'] }, T).state
    expect(state.fixedQueue).toEqual(['GIGIO', 'PAOLA GLZ'])
    // a otra rifa no se lleva la lista
    state = applyAction(state, 'setTombola', { tombola: 'mas-once' }, T).state
    expect(state.fixedQueue).toEqual([])
  })

  test('la sirena dura 3.5 s y luego la pantalla vuelve al reposo', () => {
    const state = applyAction(freshState(), 'alert', {}, T).state
    expect(state.phase).toBe('alert')
    const despues = advance(state, T + ALERT_MS)
    expect(despues.phase).toBe('idle')
  })

  test('el bloqueo remoto no cambia la fase ni lo cantado', () => {
    const state = applyAction(freshState(), 'lock', {}, T).state
    expect(state.lockSeq).toBe(1)
    expect(state.locked).toBe(true)
    expect(state.phase).toBe('idle')
    expect(state.drawn).toEqual([])
  })

  test('el botón del anfitrión es un interruptor: bloquea y desbloquea', () => {
    let state = freshState()
    expect(state.locked).toBe(false)

    state = applyAction(state, 'toggleLock', {}, T).state
    expect(state.locked).toBe(true)
    expect(state.lockSeq).toBe(1)

    state = applyAction(state, 'toggleLock', {}, T).state
    expect(state.locked).toBe(false)
    expect(state.lockSeq).toBe(2)

    state = applyAction(state, 'toggleLock', {}, T).state
    expect(state.locked).toBe(true)
  })

  test('unlock devuelve la pantalla a la tómbola (lo usa el auto-bloqueo)', () => {
    let state = applyAction(freshState(), 'lock', {}, T).state
    expect(state.locked).toBe(true)
    state = applyAction(state, 'unlock', {}, T).state
    expect(state.locked).toBe(false)
    expect(state.lockSeq).toBe(2)
  })

  test('cantar despierta la pantalla aunque estuviera bloqueada', () => {
    // una tómbola de nombres (la de especie pide premio antes de cantar)
    let state = applyAction(freshState(), 'setTombola', { tombola: 'nuevos' }, T).state
    state = applyAction(state, 'toggleLock', {}, T).state
    expect(state.locked).toBe(true)
    const cantando = applyAction(state, 'press', {}, T).state
    expect(cantando.locked).toBe(false)
    expect(cantando.phase).toBe('countdown')
  })

  test('la sirena también despierta la pantalla (el cartel no tapa el aviso)', () => {
    const bloqueada = applyAction(freshState(), 'toggleLock', {}, T).state
    const alerta = applyAction(bloqueada, 'alert', {}, T).state
    expect(alerta.locked).toBe(false)
    expect(alerta.phase).toBe('alert')
  })

  test('la nueva ronda limpia historial y lista del jefe', () => {
    let state = freshState()
    state = applyAction(state, 'setQueue', { numbers: [1, 2] }, T).state
    state = { ...state, drawn: ['1', '2', '3'], lastNumber: '3', phase: 'revealed' }
    const limpio = applyAction(state, 'reset', {}, T).state
    expect(limpio.drawn).toEqual([])
    expect(limpio.lastNumber).toBeNull()
    expect(limpio.fixedQueue).toEqual([])
    expect(limpio.remaining).toBe(defOf('especie').entradas.length)
    expect(limpio.phase).toBe('idle')
  })

  test('sin entradas en el tambor el motor no inventa nada', () => {
    const def = defOf('especie')
    const state: GameState = {
      ...freshState(),
      phase: 'spinning',
      phaseStart: T,
      drawn: [...def.entradas],
      remaining: 0,
    }
    const despues = advance(state, T + SPIN_MS + 1)
    expect(despues.lastNumber).toBeNull()
    expect(despues.revealSeq).toBe(0)
    expect(despues.phase).toBe('idle')
  })
})

// ───────────────────────── tómbolas ─────────────────────────
describe('tómbolas', () => {
  test('están las seis y cada una con sus entradas', () => {
    expect(TOMBOLAS.map((t) => t.id)).toEqual([
      'especie',
      'asignar',
      'nuevos',
      'tres-cuatro',
      'cinco-siete',
      'ocho-diez',
      'mas-once',
      'final',
    ])
    expect(defOf('nuevos').entradas.length).toBe(10)
    expect(defOf('tres-cuatro').entradas.length).toBe(26)
    expect(defOf('cinco-siete').entradas.length).toBe(13)
    expect(defOf('ocho-diez').entradas.length).toBe(12)
    expect(defOf('mas-once').entradas.length).toBe(12)
    expect(defOf('especie').entradas.length).toBe(100)
  })

  test('la RIFA FINAL juega otra vez los 100 números con un premio', () => {
    const def = defOf('final')
    expect(def.entradas.length).toBe(100)
    expect(def.premios).toBe(1)
    expect(def.destacada).toBe(true)
    // anuncia ganador como las demás (no es la tómbola de registro)
    expect(def.presentacion).not.toBe(false)
    // no pide elegir premio antes de cantar
    expect(def.premiosEspecie).toBeUndefined()

    // aunque la de especie ya haya cantado, la final empieza de cero
    let state = applyAction(freshState(), 'setTombola', { tombola: 'especie' }, T).state
    state = applyAction(state, 'setPremio', { premio: 'BOCINA JBL' }, T).state
    state = tirar(state, T)
    expect(state.drawn.length).toBe(1)

    state = applyAction(state, 'setTombola', { tombola: 'final' }, T + 1).state
    expect(state.drawn).toEqual([])
    expect(state.total).toBe(100)
    // y se puede cantar sin elegir nada
    const res = applyAction(state, 'press', {}, T + 2)
    expect(res.result).toBe('ok')
  })

  test('cambiar de tómbola conserva el progreso de cada una', () => {
    let state = freshState()
    state = applyAction(state, 'setTombola', { tombola: 'especie' }, T).state
    state = applyAction(state, 'setPremio', { premio: 'BOCINA JBL' }, T).state
    state = tirar(state, T)
    const primero = state.lastNumber as string
    expect(state.drawn).toEqual([primero])

    // a los nombres
    state = applyAction(state, 'setTombola', { tombola: 'nuevos' }, T + 1).state
    expect(state.drawn).toEqual([])
    expect(state.total).toBe(10)
    state = tirar(state, T + 2)
    expect(state.drawn.length).toBe(1)

    // y de vuelta: el número sigue cantado
    state = applyAction(state, 'setTombola', { tombola: 'especie' }, T + 3).state
    expect(state.drawn).toEqual([primero])
    expect(state.total).toBe(100)
  })

  test('una tómbola de nombres canta nombres sin repetir', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'nuevos' }, T).state
    const def = defOf('nuevos')
    const salida: string[] = []
    for (let i = 0; i < def.entradas.length; i++) {
      state = tirar(state, T + i * 100_000)
      salida.push(state.lastNumber as string)
    }
    expect(salida.length).toBe(def.entradas.length)
    expect(new Set(salida).size).toBe(def.entradas.length)
    for (const n of salida) expect(def.entradas).toContain(n)
    expect(state.remaining).toBe(0)
  })

  test('premios en especie: hay que elegir premio antes de cantar', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'especie' }, T).state
    const sinPremio = applyAction(state, 'press', {}, T)
    expect(sinPremio.result).toBe('sin-premio')
    expect(sinPremio.state.phase).toBe('idle')

    state = applyAction(state, 'setPremio', { premio: 'VIAJES VALLARTA' }, T).state
    expect(state.premio).toBe('VIAJES VALLARTA')
    const conPremio = applyAction(state, 'press', {}, T)
    expect(conPremio.result).toBe('ok')
    expect(conPremio.state.phase).toBe('countdown')
  })

  test('el premio se apunta al cantar pero se DESCUENTA al guardar', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'especie' }, T).state
    state = applyAction(state, 'setPremio', { premio: 'AUDIFONOS BEATS' }, T).state
    state = tirar(state, T)
    const num = state.lastNumber as string

    // cantó: se sabe qué premio tocaba, pero NO se descuenta todavía
    expect(state.ultimoPremio).toBe('AUDIFONOS BEATS')
    expect(state.premio).toBeNull()
    expect(state.premiosUsados['AUDIFONOS BEATS']).toBeUndefined()

    // guardar al ganador sí lo descuenta (una sola vez aunque se edite)
    state = applyAction(state, 'setAsignacion', { entrada: num, nombre: 'ANA' }, T).state
    expect(state.premiosUsados['AUDIFONOS BEATS']).toBe(1)
    state = applyAction(state, 'setAsignacion', { entrada: num, nombre: 'ANA L.' }, T).state
    expect(state.premiosUsados['AUDIFONOS BEATS']).toBe(1)

    // si la persona no vino y se borra, el premio vuelve a estar disponible
    state = applyAction(state, 'setAsignacion', { entrada: num, nombre: '' }, T).state
    expect(state.premiosUsados['AUDIFONOS BEATS']).toBeUndefined()
  })

  test('un premio que no existe se rechaza', () => {
    const state = applyAction(freshState(), 'setTombola', { tombola: 'especie' }, T).state
    const res = applyAction(state, 'setPremio', { premio: 'UN ICECREAM' }, T)
    expect(res.result).toBe('busy')
    expect(res.state.premio).toBeNull()
  })

  test('la nueva ronda solo limpia la tómbola activa', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'especie' }, T).state
    state = applyAction(state, 'setPremio', { premio: 'BOCINA JBL' }, T).state
    state = tirar(state, T)
    expect(state.drawn.length).toBe(1)

    state = applyAction(state, 'setTombola', { tombola: 'nuevos' }, T + 1).state
    state = tirar(state, T + 2)
    expect(state.drawn.length).toBe(1)

    state = applyAction(state, 'reset', {}, T + 3).state
    expect(state.drawn).toEqual([])
    expect(state.progress['nuevos']).toEqual([])
    expect(state.progress['especie']?.length).toBe(1)
  })

  test('la tómbola de registro asigna quién tiene cada número', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'asignar' }, T).state
    expect(state.total).toBe(100)
    expect(defOf('asignar').asignable).toBe(true)
    expect(defOf('asignar').presentacion).toBe(false)

    // se asigna un número cualquiera, salga o no en la tirada
    state = applyAction(state, 'setAsignacion', { entrada: '4', nombre: '  JUAN PEREZ  ' }, T).state
    expect(state.asignaciones['asignar']?.['4']?.nombre).toBe('JUAN PEREZ')

    // y se puede corregir o borrar
    state = applyAction(state, 'setAsignacion', { entrada: '4', nombre: 'JUAN P. PEREZ' }, T).state
    expect(state.asignaciones['asignar']?.['4']?.nombre).toBe('JUAN P. PEREZ')
    state = applyAction(state, 'setAsignacion', { entrada: '4', nombre: '' }, T).state
    expect(state.asignaciones['asignar']?.['4']).toBeUndefined()
  })

  test('se puede guardar al ganador en cualquier rifa (números y nombres)', () => {
    // rifa de números
    let state = applyAction(freshState(), 'setTombola', { tombola: 'especie' }, T).state
    state = applyAction(state, 'setPremio', { premio: 'BOCINA JBL' }, T).state
    state = tirar(state, T)
    const num = state.lastNumber as string
    const res = applyAction(state, 'setAsignacion', { entrada: num, nombre: 'ANA' }, T)
    expect(res.result).toBe('ok')
    expect(res.state.asignaciones['especie']?.[num]?.nombre).toBe('ANA')

    // rifa de nombres: el ganador es el propio nombre
    let s2 = applyAction(freshState(), 'setTombola', { tombola: 'nuevos' }, T).state
    s2 = tirar(s2, T)
    const nombre = s2.lastNumber as string
    const r2 = applyAction(s2, 'setAsignacion', { entrada: nombre, nombre }, T)
    expect(r2.result).toBe('ok')
    expect(r2.state.asignaciones['nuevos']?.[nombre]?.nombre).toBe(nombre)
  })

  test('el registro liga número y persona para mostrarla en las rifas', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'asignar' }, T).state
    state = applyAction(state, 'setAsignacion', { entrada: '4', nombre: 'PEDRO HERNANDEZ' }, T).state

    expect(registroDe(state)['4']?.nombre).toBe('PEDRO HERNANDEZ')
    expect(nombreDe(state, '4')).toBe('PEDRO HERNANDEZ')
    // un número sin ligar y una entrada nula no devuelven nombre
    expect(nombreDe(state, '99')).toBeNull()
    expect(nombreDe(state, null)).toBeNull()

    // las rifas leen el mismo registro aunque la tómbola activa sea otra
    const enRifa = applyAction(state, 'setTombola', { tombola: 'especie' }, T + 1).state
    expect(nombreDe(enRifa, '4')).toBe('PEDRO HERNANDEZ')
  })

  test('no se puede asignar a una entrada que no existe', () => {
    const state = applyAction(freshState(), 'setTombola', { tombola: 'asignar' }, T).state
    const res = applyAction(state, 'setAsignacion', { entrada: '999', nombre: 'X' }, T)
    expect(res.result).toBe('busy')
    expect(res.state.asignaciones['asignar']).toBeUndefined()
  })

  test('la nueva ronda borra las asignaciones de la tómbola activa', () => {
    let state = applyAction(freshState(), 'setTombola', { tombola: 'asignar' }, T).state
    state = applyAction(state, 'setAsignacion', { entrada: '7', nombre: 'ANA' }, T).state
    expect(state.asignaciones['asignar']?.['7']?.nombre).toBe('ANA')
    state = applyAction(state, 'reset', {}, T + 1).state
    expect(state.asignaciones['asignar']).toEqual({})
  })

  test('un id de tómbola desconocido se ignora', () => {
    const state = freshState()
    const res = applyAction(state, 'setTombola', { tombola: 'inventada' }, T)
    expect(res.result).toBe('busy')
    expect(res.state.tombola).toBe(state.tombola)
  })
})

// ───────────────────────── exportación ─────────────────────────
describe('exportar ganadores a CSV', () => {
  test('una fila por guardado, en el orden de la rifa', () => {
    const csv = construirGanadoresCsv(
      {
        '4': { nombre: 'PEDRO HERNANDEZ', premio: 'VIAJES VALLARTA' },
        '7': { premio: 'BOCINA JBL' }, // salió pero NO se guardó
        '9': { nombre: 'ANA LAURA' },
      },
      ['9', '7', '4'],
    )
    const lineas = csv.trim().split('\n')
    expect(lineas[0]).toBe('entrada,persona,premio')
    expect(lineas[1]).toBe('9,ANA LAURA,')
    expect(lineas[2]).toBe('4,PEDRO HERNANDEZ,VIAJES VALLARTA')
    // el 7 no tiene persona: no se exporta
    expect(lineas.length).toBe(3)
  })

  test('escapa comas y comillas', () => {
    const csv = construirGanadoresCsv({ a: { nombre: 'PEREZ, JUAN "EL CHINO"' } }, ['a'])
    expect(csv).toContain('"PEREZ, JUAN ""EL CHINO"""')
  })

  test('el orden de exportación pone lo cantado primero y luego el resto', () => {
    const orden = ordenDeGuardados(['9', '4'], { '4': {}, '9': {}, '12': {}, '3': {} })
    expect(orden).toEqual(['9', '4', '3', '12'])
  })
})

// ───────────────────────── servidor ─────────────────────────
describe('ciclo del servidor', () => {
  test('un press durante la cuenta atrás se rechaza como ocupado', async () => {
    const { store } = memoryStore()
    const c = clock()
    await applyGameAction(store, 'setTombola', { tombola: 'nuevos' }, c.now)
    await applyGameAction(store, 'press', {}, c.now)
    c.advance(2000)
    const res = await applyGameAction(store, 'press', {}, c.now)
    expect(res.result).toBe('busy')
    expect(res.state.phase).toBe('countdown')
  })

  test('un press durante el giro se rechaza como ocupado', async () => {
    const { store } = memoryStore()
    const c = clock()
    await applyGameAction(store, 'setTombola', { tombola: 'nuevos' }, c.now)
    await applyGameAction(store, 'press', {}, c.now)
    c.advance(COUNTDOWN_MS + 100)
    const res = await applyGameAction(store, 'press', {}, c.now)
    expect(res.result).toBe('busy')
    expect(res.state.phase).toBe('spinning')
  })

  test('un press que llega JUSTO al terminar el giro no traga lo cantado', async () => {
    const { store } = memoryStore()
    const c = clock()
    await applyGameAction(store, 'setTombola', { tombola: 'nuevos' }, c.now)
    await applyGameAction(store, 'press', {}, c.now)
    c.advance(COUNTDOWN_MS + SPIN_MS + 10)
    const res = await applyGameAction(store, 'press', {}, c.now)
    expect(res.result).toBe('busy')
    expect(res.state.revealSeq).toBe(1)
    expect(res.state.lastNumber).not.toBeNull()
    expect(res.state.phase).toBe('revealed')
    const guardado = await withState(store, null, undefined, c.now)
    expect(guardado.state.lastNumber).toBe(res.state.lastNumber)
    expect(guardado.state.revealSeq).toBe(1)
  })

  test('la alerta que llega al terminar el giro tampoco traga lo cantado', async () => {
    const { store } = memoryStore()
    const c = clock()
    await applyGameAction(store, 'setTombola', { tombola: 'nuevos' }, c.now)
    await applyGameAction(store, 'press', {}, c.now)
    c.advance(COUNTDOWN_MS + SPIN_MS + 10)
    const res = await applyGameAction(store, 'alert', {}, c.now)
    expect(res.result).toBe('busy')
    expect(res.state.revealSeq).toBe(1)
    expect(res.state.lastNumber).not.toBeNull()
  })

  test('la alerta sí se aplica si no hay nada en juego', async () => {
    const { store } = memoryStore()
    const c = clock()
    const res = await applyGameAction(store, 'alert', {}, c.now)
    expect(res.result).toBe('ok')
    expect(res.state.phase).toBe('alert')
    expect(res.state.alertSeq).toBe(1)
  })

  test('el bloqueo se aplica aunque el tambor esté girando (no cambia la fase)', async () => {
    const { store } = memoryStore()
    const c = clock()
    await applyGameAction(store, 'setTombola', { tombola: 'nuevos' }, c.now)
    await applyGameAction(store, 'press', {}, c.now)
    c.advance(COUNTDOWN_MS + 100)
    const res = await applyGameAction(store, 'lock', {}, c.now)
    expect(res.result).toBe('ok')
    expect(res.state.lockSeq).toBe(1)
    expect(res.state.phase).toBe('spinning')
  })

  test('lo cantado se ve igual en la pantalla y en el celular', async () => {
    const { store } = memoryStore()
    const c = clock()
    await applyGameAction(store, 'setTombola', { tombola: 'nuevos' }, c.now)
    await applyGameAction(store, 'press', {}, c.now)
    c.advance(COUNTDOWN_MS + SPIN_MS + 10)
    const pantalla = await withState(store, null, undefined, c.now)
    const celular = await withState(store, null, undefined, c.now)
    expect(pantalla.state.lastNumber).not.toBeNull()
    expect(celular.state.lastNumber).toBe(pantalla.state.lastNumber)
    expect(celular.state.revealSeq).toBe(pantalla.state.revealSeq)
  })

  test('el cambio de tómbola viaja por el ciclo del servidor', async () => {
    const { store } = memoryStore()
    const c = clock()
    await applyGameAction(store, 'setTombola', { tombola: 'cinco-siete' }, c.now)
    const res = await withState(store, null, undefined, c.now)
    expect(res.state.tombola).toBe('cinco-siete')
    expect(res.state.total).toBe(defOf('cinco-siete').entradas.length)
  })

  test('si el CAS falla siempre, se devuelve el estado ya guardado', async () => {
    let raw: string | null = JSON.stringify({ ...freshState(), phase: 'idle' })
    const store: StateStore = {
      readRaw: async () => raw,
      casWrite: async () => false,
    }
    const res = await withState(store, null, undefined, () => T)
    expect(JSON.parse(res.state ? JSON.stringify(res.state) : '{}').phase).toBe('idle')
    expect(res.state.revealSeq).toBe(0)
  })
})

// ───────────────────────── diagnóstico ─────────────────────────
describe('diagnóstico del almacén', () => {
  test('con las dos variables bien puesta no hay problema', () => {
    expect(diagnoseStore('https://quiet-mouse-12345.upstash.io', 'AXxx...=')).toBeNull()
  })

  test('sin URL avisa que la pantalla y el celular no se sincronizan', () => {
    const p = diagnoseStore(undefined, 'AXxx...=')
    expect(p).toContain('UPSTASH_REDIS_REST_URL')
    expect(p).toContain('NO se sincronizan')
  })

  test('sin token avisa igual', () => {
    const p = diagnoseStore('https://quiet-mouse-12345.upstash.io', undefined)
    expect(p).toContain('UPSTASH_REDIS_REST_TOKEN')
  })

  test('detecta la URL de Upstash Vector (no habla la API de Redis)', () => {
    const p = diagnoseStore('https://quiet-mouse-12345.upstash.io/vector', 'AXxx...=')
    expect(p).toContain('Vector')
    expect(p).not.toContain('NO se sincronizan')
  })

  test('una URL normal de Redis no se confunde con Vector', () => {
    expect(diagnoseStore('https://quiet-mouse-12345.upstash.io', 'AXxx...=')).toBeNull()
  })
})

// ───────────────────────── formato de Upstash ─────────────────────────
describe('formato del cuerpo para Upstash', () => {
  test('el comando va PRIMERO en el array (si no, Upstash responde 400)', () => {
    const cuerpo = evalBody('return 1', ['llave'], ['a', 'b'])
    expect(cuerpo[0]).toBe('EVAL')
    expect(cuerpo[1]).toBe('return 1')
    expect(cuerpo[2]).toBe('1')
    expect(cuerpo[3]).toBe('llave')
    expect(cuerpo[4]).toBe('a')
    expect(cuerpo[5]).toBe('b')
  })

  test('cuenta bien las llaves cuando hay varias', () => {
    const cuerpo = evalBody('return 2', ['k1', 'k2'], ['x'])
    expect(cuerpo[2]).toBe('2')
    expect(cuerpo[3]).toBe('k1')
    expect(cuerpo[4]).toBe('k2')
    expect(cuerpo[5]).toBe('x')
  })
})

// ───────────────────────── cliente (pantalla) ─────────────────────────
describe('presentación en la pantalla grande', () => {
  test('la primera sincronización no abre nada', () => {
    const state = { ...freshState(), phase: 'revealed' as const, lastNumber: '12', revealSeq: 3 }
    const p = decidePresentation(null, null, state)
    expect(p.winner).toBeNull()
    expect(p.fanfare).toBe(false)
    expect(p.alreadyPresented).toBe(true)
  })

  test('una entrada cantada se presenta a pantalla completa', () => {
    const state = { ...freshState(), phase: 'revealed' as const, lastNumber: '12', revealSeq: 1 }
    const p = decidePresentation('spinning', 0, state)
    expect(p.winner).toBe('12')
    expect(p.fanfare).toBe(true)
    expect(p.close).toBe(false)
  })

  test('se presenta AUNQUE la fase ya haya avanzado (no se traga)', () => {
    const state = { ...freshState(), phase: 'countdown' as const, lastNumber: '12', revealSeq: 1 }
    const p = decidePresentation('spinning', 0, state)
    expect(p.winner).toBe('12')
    expect(p.fanfare).toBe(true)
    expect(p.close).toBe(false)
  })

  test('sin entrada nueva, cambiar de fase cierra la presentación en curso', () => {
    const state = { ...freshState(), phase: 'countdown' as const, lastNumber: '12', revealSeq: 1 }
    const p = decidePresentation('revealed', 1, state)
    expect(p.winner).toBeNull()
    expect(p.close).toBe(true)
  })

  test('la sirena cierra la presentación y el redoble suena al girar', () => {
    const alerta = decidePresentation('revealed', 1, {
      ...freshState(),
      phase: 'alert',
      alertSeq: 1,
      revealSeq: 1,
    })
    expect(alerta.close).toBe(true)
    const giro = decidePresentation('countdown', 1, {
      ...freshState(),
      phase: 'spinning',
      revealSeq: 1,
    })
    expect(giro.roll).toBe(true)
  })
})
