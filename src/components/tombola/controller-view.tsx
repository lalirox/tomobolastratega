'use client'

import { useEffect, useRef, useState } from 'react'
import { Check, Hand, ListOrdered, Moon, RotateCcw, Siren, Smartphone, Sun, Wifi, WifiOff } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogBackdrop,
  AlertDialogClose,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogTitle,
  AlertDialogTrigger,
} from '@ui-sdk/react/alert-dialog'
import { useTombola } from '@/hooks/use-tombola'
import type { Phase } from '@/lib/tombola'
import { Studs } from '@/components/tombola/brand'
import { BrandY, StrategaLogo } from '@/components/tombola/brand'
import { StoreWarning } from '@/components/tombola/store-warning'
import { TOMBOLAS, defOf } from '@/lib/tombolas'
import { TAMANO_TARJETA, tamanoEntrada } from '@/lib/entrada-ui'
import { contarGuardados, nombreDe, ordenDeGuardados } from '@/lib/registro'
import { construirGanadoresCsv, descargarArchivo } from '@/lib/registro-export'
import { playClick, playFanfare, playJackpot, playRoll, playTick, preloadSounds, primeAudio } from '@/lib/sounds'

/**
 * Registro de números: el anfitrión dice quién tiene cada número.
 * Solo existe en la tómbola "Registrar números" (herramienta interna),
 * nunca dentro de una rifa de premios.
 */
function AsignadorNumeros({
  ultimo,
  registro,
  onGuardar,
  onExportar,
}: {
  ultimo: string | null
  registro: Record<string, { nombre?: string; premio?: string }>
  onGuardar: (entrada: string, nombre: string) => void
  onExportar: () => void
}) {
  const [objetivo, setObjetivo] = useState<string>(ultimo ?? '')
  const [texto, setTexto] = useState<string>(ultimo ? (registro[ultimo]?.nombre ?? '') : '')
  const [vista, setVista] = useState<'cuadricula' | 'lista'>('cuadricula')

  const elegir = (n: string) => {
    setObjetivo(n)
    setTexto(registro[n]?.nombre ?? '')
  }

  const guardar = (e: React.FormEvent) => {
    e.preventDefault()
    if (!objetivo) return
    onGuardar(objetivo, texto.trim())
  }

  // Lista legible para revisar: #4 — PEDRO HERNANDEZ, en orden de número
  const asignadosLista = Object.entries(registro)
    .filter(([, v]) => v.nombre)
    .sort((a, b) => Number(a[0]) - Number(b[0])) as Array<[string, { nombre?: string }]>
  const asignados = asignadosLista.length

  const descargarCsv = () => onExportar()

  return (
    <section
      className="mb-6 w-full max-w-sm rounded-md border-2 border-[#6b4423] bg-[#1c1208]/90 p-3 shadow-[0_10px_24px_rgba(0,0,0,.45)]"
      aria-label="Registro de números"
    >
      <h2 className="mb-0.5 text-center font-rye text-base text-[#f3d27a]">Registro de números</h2>
      <p className="mb-2 text-center font-elite text-[10px] uppercase tracking-[0.2em] text-[#a8987a]">
        {asignados} de 100 asignados
      </p>

      {objetivo ? (
        <>
          {/* El número que se está asignando, bien grande: es el dato que
              el anfitrión necesita ver de un golpe en el celular */}
          <div className="mb-2 flex items-center justify-center gap-3 rounded-md border-2 border-[#c9a227] bg-gradient-to-b from-[#2b1a0c] to-[#140d06] px-3 py-1.5 shadow-[0_0_20px_rgba(201,162,39,.3)]">
            <span className="font-elite text-[10px] uppercase leading-tight tracking-[0.2em] text-[#c9a97a]">
              Número
              <br />
              a asignar
            </span>
            <span
              className="font-rye text-5xl leading-none text-[#f3d27a] drop-shadow-[0_3px_0_rgba(0,0,0,.65)]"
              aria-label={`Número ${objetivo}`}
            >
              {objetivo}
            </span>
          </div>
          <form onSubmit={guardar} className="flex gap-1.5">
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="¿Quién tiene este número?"
              maxLength={60}
              aria-label={`Nombre de quien tiene el número ${objetivo}`}
              className="min-w-0 flex-1 rounded-md border-2 border-[#5a3a1c] bg-[#f3e6c3] px-2 py-1.5 font-elite text-sm text-[#2b1a0c] placeholder:text-[#8a6a3f]"
            />
            <button
              type="submit"
              className="rounded-md border-2 border-[#5a1010] bg-gradient-to-b from-[#c62828] to-[#8f1512] px-3 py-1.5 font-elite text-sm font-bold text-[#f3e6c3]"
            >
              Guardar
            </button>
          </form>
        </>
      ) : (
        <p className="text-center font-elite text-xs text-[#c9a97a]">
          Canta un número o toca uno de la cuadrícula para asignarlo.
        </p>
      )}

      {/* Vista: cuadrícula para asignar, lista para revisar */}
      <div className="mt-3 flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setVista('cuadricula')}
          aria-pressed={vista === 'cuadricula'}
          className={`flex-1 rounded-md border-2 px-2 py-1 font-elite text-[11px] ${
            vista === 'cuadricula'
              ? 'border-[#c9a227] bg-[#2b1a0c] font-bold text-[#f3d27a]'
              : 'border-[#3a2a18] bg-[#140d06] text-[#8a7a58]'
          }`}
        >
          Cuadrícula
        </button>
        <button
          type="button"
          onClick={() => setVista('lista')}
          aria-pressed={vista === 'lista'}
          className={`flex-1 rounded-md border-2 px-2 py-1 font-elite text-[11px] ${
            vista === 'lista'
              ? 'border-[#c9a227] bg-[#2b1a0c] font-bold text-[#f3d27a]'
              : 'border-[#3a2a18] bg-[#140d06] text-[#8a7a58]'
          }`}
        >
          Lista ({asignados})
        </button>
        <button
          type="button"
          onClick={descargarCsv}
          disabled={asignados === 0}
          className="rounded-md border-2 border-[#5a3a1c] bg-[#241608] px-2 py-1 font-elite text-[11px] text-[#e8c877] disabled:opacity-40"
          title="Descargar la lista en CSV"
        >
          CSV
        </button>
      </div>

      {vista === 'cuadricula' ? (
        <div className="custom-scroll mt-2 grid max-h-56 grid-cols-10 gap-1 overflow-y-auto rounded-sm border border-[#5a3a1c] bg-[#120b04]/60 p-1.5">
          {Array.from({ length: 100 }, (_, i) => String(i + 1)).map((n) => {
            const conNombre = Boolean(registro[n]?.nombre)
            const activo = n === objetivo
            return (
              <button
                key={n}
                type="button"
                onClick={() => elegir(n)}
                title={registro[n]?.nombre ?? 'sin asignar'}
                aria-pressed={activo}
                className={`rounded-sm border py-1 font-elite text-[10px] font-bold transition ${
                  activo
                    ? 'border-[#c9a227] bg-[#c9a227] text-[#2b1a0c]'
                    : conNombre
                      ? 'border-[#8a6a1c] bg-[#4a3510] text-[#f3d27a]'
                      : 'border-[#3a2a18] bg-[#1a1208] text-[#8a7a58]'
                }`}
              >
                {n}
              </button>
            )
          })}
        </div>
      ) : (
        <ul className="custom-scroll mt-2 max-h-56 overflow-y-auto rounded-sm border border-[#5a3a1c] bg-[#120b04]/60 p-1.5">
          {asignadosLista.length === 0 ? (
            <li className="py-3 text-center font-elite text-[11px] text-[#8a7a58]">
              Aún no hay números registrados.
            </li>
          ) : (
            asignadosLista.map(([n, v]) => (
              <li
                key={n}
                className="flex items-center gap-2 border-b border-[#2b1a0c] px-1 py-1 font-elite text-[11px] last:border-b-0"
              >
                <span className="w-8 shrink-0 text-right font-bold text-[#f3d27a]">#{n}</span>
                <span className="min-w-0 flex-1 truncate text-[#e8ddc4]">{v.nombre}</span>
                <button
                  type="button"
                  onClick={() => elegir(n)}
                  className="shrink-0 rounded border border-[#5a3a1c] px-1.5 py-0.5 text-[9px] text-[#c9a97a]"
                >
                  Editar
                </button>
              </li>
            ))
          )}
        </ul>
      )}

      <p className="mt-1 text-center font-elite text-[10px] text-[#a8987a]">
        {vista === 'cuadricula'
          ? 'Dorado = ya asignado. Toca un número para editarlo.'
          : 'Revisa aquí la lista; “Editar” carga el número arriba.'}
      </p>
    </section>
  )
}

/**
 * Guardar ganador de la rifa: el anfitrión escribe quién se lo lleva y el
 * premio se descuenta SOLO al guardar. Si la persona no llegó, no guarda y
 * el premio sigue disponible. Lo guardado se exporta a CSV por tómbola.
 */
function GuardarGanador({
  ultimo,
  premio,
  esNombres,
  registro,
  orden,
  onGuardar,
  onExportar,
}: {
  ultimo: string | null
  premio: string | null
  esNombres: boolean
  registro: Record<string, { nombre?: string; premio?: string }>
  orden: string[]
  onGuardar: (entrada: string, nombre: string) => void
  onExportar: () => void
}) {
  const [objetivo, setObjetivo] = useState<string>(ultimo ?? '')
  const [texto, setTexto] = useState<string>(
    ultimo ? (registro[ultimo]?.nombre ?? (esNombres ? ultimo : '')) : '',
  )

  const elegir = (e: string) => {
    setObjetivo(e)
    setTexto(registro[e]?.nombre ?? (esNombres ? e : ''))
  }

  const guardar = (ev: React.FormEvent) => {
    ev.preventDefault()
    if (!objetivo) return
    onGuardar(objetivo, texto.trim())
  }

  const guardados = orden.filter((e) => registro[e]?.nombre).length
  const premioDelObjetivo = registro[objetivo]?.premio ?? (objetivo === ultimo ? premio : null)

  return (
    <section
      className="mb-6 w-full max-w-sm rounded-md border-2 border-[#6b4423] bg-[#1c1208]/90 p-3 shadow-[0_10px_24px_rgba(0,0,0,.45)]"
      aria-label="Guardar ganador"
    >
      <h2 className="mb-0.5 text-center font-rye text-base text-[#f3d27a]">Guardar ganador</h2>
      <p className="mb-2 text-center font-elite text-[10px] uppercase tracking-[0.2em] text-[#a8987a]">
        {guardados} de {orden.length} guardados
      </p>

      {objetivo ? (
        <>
          <div className="mb-1.5 flex items-center justify-center gap-2 rounded-md border-2 border-[#c9a227] bg-gradient-to-b from-[#2b1a0c] to-[#140d06] px-3 py-1.5">
            <span className="shrink-0 font-elite text-[10px] uppercase leading-tight tracking-[0.2em] text-[#c9a97a]">
              Salió
            </span>
            <span className="max-w-[72%] truncate font-rye text-2xl leading-none text-[#f3d27a]">
              {objetivo}
            </span>
          </div>
          {premioDelObjetivo && (
            <p className="mb-1.5 text-center font-elite text-[11px] font-bold uppercase tracking-wide text-[#e8c877]">
              🎁 {premioDelObjetivo}
            </p>
          )}
          <form onSubmit={guardar} className="flex gap-1.5">
            <input
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder={esNombres ? '¿Quién lo recibe?' : '¿Quién se lo lleva?'}
              maxLength={60}
              aria-label={`Nombre de quien recibe la entrada ${objetivo}`}
              className="min-w-0 flex-1 rounded-md border-2 border-[#5a3a1c] bg-[#f3e6c3] px-2 py-1.5 font-elite text-sm text-[#2b1a0c] placeholder:text-[#8a6a3f]"
            />
            <button
              type="submit"
              className="rounded-md border-2 border-[#5a1010] bg-gradient-to-b from-[#c62828] to-[#8f1512] px-3 py-1.5 font-elite text-sm font-bold text-[#f3e6c3]"
            >
              Guardar
            </button>
          </form>
          <p className="mt-1 text-center font-elite text-[10px] leading-snug text-[#a8987a]">
            El premio se descuenta solo al guardar. Si la persona no vino, no guardes.
          </p>
        </>
      ) : (
        <p className="text-center font-elite text-xs text-[#c9a97a]">
          Cuando salga, guarda aquí a quién le toca.
        </p>
      )}

      {orden.length > 0 && (
        <ul className="custom-scroll mt-3 max-h-48 overflow-y-auto rounded-sm border border-[#5a3a1c] bg-[#120b04]/60">
          {[...orden].reverse().map((e) => {
            const r = registro[e]
            return (
              <li
                key={e}
                className="flex items-center gap-2 border-b border-[#2b1a0c] px-2 py-1 font-elite text-[11px] last:border-b-0"
              >
                <span className="max-w-[38%] shrink-0 truncate font-bold text-[#f3d27a]">{e}</span>
                <span
                  className={`min-w-0 flex-1 truncate ${r?.nombre ? 'text-[#d8c49a]' : 'text-[#d98a72]'}`}
                >
                  {r?.nombre ?? 'sin guardar'}
                </span>
                {r?.premio && (
                  <span className="shrink-0 truncate text-[9px] uppercase tracking-wide text-[#c9a227]">
                    {r.premio}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => elegir(e)}
                  className="shrink-0 rounded border border-[#5a3a1c] px-1 py-0.5 text-[9px] text-[#c9a97a]"
                >
                  Editar
                </button>
              </li>
            )
          })}
        </ul>
      )}

      <button
        type="button"
        onClick={onExportar}
        disabled={guardados === 0}
        className="mt-2 w-full rounded-md border-2 border-[#5a3a1c] bg-[#241608] px-2 py-1.5 font-elite text-[11px] text-[#e8c877] disabled:opacity-40"
        title="Descargar los ganadores guardados en CSV"
      >
        Descargar CSV ({guardados})
      </button>
    </section>
  )
}

export function ControllerView() {
  const {
    state,
    connected,
    notice,
    press,
    sendAlert,
    reset,
    toggleLock,
    setTombola,
    setPremio,
    setAsignacion,
    store,
  } = useTombola('controller')
  // null = aún no llega la primera sincronización del servicio
  const prevPhase = useRef<Phase | null>(null)
  const prevCountdown = useRef(state.countdown)
  const prevAlertSeq = useRef<number | null>(null)
  // Confirmación breve al bloquear/desbloquear la pantalla grande
  // (null = sin aviso, true = quedó bloqueada, false = quedó despierta)
  const [lockSent, setLockSent] = useState<boolean | null>(null)

  // Desbloquear audio en el primer toque
  useEffect(() => {
    const unlock = () => {
      primeAudio()
      preloadSounds()
    }
    window.addEventListener('pointerdown', unlock, { once: true })
    return () => window.removeEventListener('pointerdown', unlock)
  }, [])

  // Vibración + sonido de la cuenta atrás
  useEffect(() => {
    if (state.phase === 'countdown' && state.countdown !== prevCountdown.current) {
      playTick(state.countdown)
      try {
        navigator.vibrate?.(state.countdown === 0 ? 180 : 70)
      } catch {
        // sin vibración
      }
    }
    prevCountdown.current = state.countdown
  }, [state.phase, state.countdown])

  // Vibración cada vez que se manda una alerta (alertSeq cambia). La sirena
  // suena SOLO en la pantalla grande (el proyector); aquí basta el aviso
  // táctil para el anfitrión.
  // En la primera sincronización solo se toma el contador: al (re)cargar el
  // control después de alertas anteriores NO vuelve a vibrar.
  useEffect(() => {
    if (prevAlertSeq.current === null) {
      prevAlertSeq.current = state.alertSeq
      return
    }
    if (state.alertSeq !== prevAlertSeq.current) {
      if (state.alertSeq > 0) {
        try {
          navigator.vibrate?.([250, 120, 250, 120, 250])
        } catch {
          // sin vibración
        }
      }
      prevAlertSeq.current = state.alertSeq
    }
  }, [state.alertSeq])

  // Sonidos/vibración solo con cambios reales de fase: la primera
  // sincronización no dispara fanfarria aunque el juego esté en 'revealed'
  useEffect(() => {
    if (prevPhase.current === null) {
      prevPhase.current = state.phase
      return
    }
    if (state.phase !== prevPhase.current) {
      // Jackpot al arrancar la tirada (lo que provoca CANTAR NÚMERO)
      if (state.phase === 'countdown') playJackpot()
      if (state.phase === 'spinning') {
        playRoll()
        try {
          navigator.vibrate?.([90, 60, 90])
        } catch {
          // sin vibración
        }
      }
      if (state.phase === 'revealed') {
        playFanfare()
        try {
          navigator.vibrate?.([220, 80, 220])
        } catch {
          // sin vibración
        }
      }
      prevPhase.current = state.phase
    }
  }, [state.phase])

  const def = defOf(state.tombola)
  const esNumeros = def.tipo === 'numeros'
  const esRegistro = def.asignable === true
  const premiosDeLaRifa = def.premiosEspecie
    ? def.premiosEspecie.reduce((s, x) => s + x.total, 0)
    : def.premios
  // ── Registro de la tómbola activa: solo cuenta lo GUARDADO ──
  const registro = state.asignaciones[state.tombola] ?? {}
  const guardados = contarGuardados(registro)
  // El premio se descuenta al guardar al ganador, no al cantar
  const premiosDados = guardados
  // Nombre ligado al número que acaba de salir (registro previo o de la rifa)
  const nombreDelNumero = nombreDe(state, state.lastNumber, state.tombola) ?? nombreDe(state, state.lastNumber)

  // Exporta a CSV los ganadores guardados de la tómbola activa
  const exportarActivo = () => {
    const orden = ordenDeGuardados(state.drawn, registro)
    const csv = construirGanadoresCsv(registro, orden)
    const fecha = new Date().toISOString().slice(0, 10)
    descargarArchivo(`ganadores-${state.tombola}-${fecha}.csv`, csv)
  }

  const busy = state.phase === 'countdown' || state.phase === 'spinning'
  const empty = state.remaining <= 0
  const disabled = !connected || busy || empty
  // La alerta solo se bloquea mientras la tómbola está trabajando
  const alertDisabled = !connected || busy

  const handlePress = () => {
    if (disabled) return
    playClick()
    try {
      navigator.vibrate?.(60)
    } catch {
      // sin vibración
    }
    press()
  }

  const handleAlert = () => {
    if (alertDisabled) return
    try {
      navigator.vibrate?.(60)
    } catch {
      // sin vibración
    }
    sendAlert()
  }

  // BLOQUEAR / DESBLOQUEAR PANTALLA: el mismo botón es un interruptor.
  // Si la pantalla está despierta la manda a reposo (logo + LA GRAN NOCHE
  // + POSADA STRATEGA CONSULTORES 2026); si está en reposo, la devuelve a
  // la tómbola. `locked` vive en el servidor, así el botón siempre refleja
  // el estado real y no se puede quedar "al revés".
  const handleLock = () => {
    playClick()
    try {
      navigator.vibrate?.(60)
    } catch {
      // sin vibración
    }
    const quedaraBloqueada = !state.locked
    toggleLock()
    setLockSent(quedaraBloqueada)
    setTimeout(() => setLockSent(null), 2500)
  }

  return (
    <div className="wood-bg flex min-h-dvh flex-col items-center px-4 pb-8 pt-6 text-[#f3e6c3]">
      {/* Aviso si el estado no se está compartiendo (este celular no
          controla la pantalla grande) */}
      <StoreWarning store={store} variant="inline" />

      {/* Aviso temporal */}
      {notice && (
        <div
          role="status"
          className="fixed left-1/2 top-4 z-50 -translate-x-1/2 rounded-md border-2 border-[#c9a227] bg-[#2b1a0c]/95 px-4 py-2 font-elite text-sm text-[#f3d27a] shadow-xl"
        >
          {notice}
        </div>
      )}

      <header className="mb-5 text-center">
        <div className="flex items-center justify-center gap-3">
          <StrategaLogo className="h-12 w-12 object-contain sm:h-14 sm:w-14" />
          <BrandY className="h-9 w-9 drop-shadow-[0_2px_6px_rgba(0,0,0,.8)] sm:h-11 sm:w-11" />
        </div>
        <p className="mt-1.5 flex items-center justify-center gap-2 font-elite text-xs tracking-[0.3em] text-[#a8987a]">
          <Smartphone className="h-4 w-4" aria-hidden="true" /> CONTROL REMOTO
        </p>
        <h1 className="font-rye text-2xl text-[#e6d9b8] drop-shadow-[0_3px_0_rgba(0,0,0,.8)] sm:text-3xl">
          RANCHO YELLOWSTONE
        </h1>
        <p className="font-elite text-[10px] font-bold tracking-[0.3em] text-[#d43a2a] sm:text-xs">
          ESTANCIA STRATEGA · TÓMBOLA DEL RANCHO
        </p>
      </header>

      {/* Estado de conexión */}
      <span
        className={`mb-5 inline-flex items-center gap-1.5 rounded-full border px-3 py-1 font-elite text-xs ${
          connected
            ? 'border-[#4a6b2a] bg-[#243610] text-[#b8d98a]'
            : 'border-[#7a2a1a] bg-[#361210] text-[#e8a094]'
        }`}
        role="status"
      >
        {connected ? (
          <>
            <Wifi className="h-3.5 w-3.5" aria-hidden="true" /> Conectado a la tómbola
          </>
        ) : (
          <>
            <WifiOff className="h-3.5 w-3.5 animate-pulse" aria-hidden="true" /> Reconectando...
          </>
        )}
      </span>

      {/* Selector de tómbola: el anfitrión elige cuál está en juego */}
      <div className="mb-4 w-full max-w-sm">
        <p className="mb-1.5 text-center font-elite text-[10px] uppercase tracking-[0.28em] text-[#a8987a]">
          Tómbola en juego
        </p>
        <div className="grid grid-cols-2 gap-1.5">
          {TOMBOLAS.map((t) => {
            const activa = t.id === state.tombola
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => {
                  if (activa) return
                  playClick()
                  try {
                    navigator.vibrate?.(40)
                  } catch {
                    // sin vibración
                  }
                  setTombola(t.id)
                }}
                aria-pressed={activa}
                className={`rounded-md border-2 px-2 py-1.5 text-left font-elite text-[11px] leading-tight transition active:scale-95 ${
                  t.destacada
                    ? activa
                      ? 'border-[#f3d27a] bg-gradient-to-b from-[#e04b3a] to-[#b3261c] font-bold text-white shadow-[0_0_18px_rgba(224,75,58,.6)]'
                      : 'border-[#7f1010] bg-gradient-to-b from-[#c62828] to-[#8f1512] text-[#fff3e0] hover:brightness-110'
                    : activa
                      ? 'border-[#c9a227] bg-gradient-to-b from-[#e0bd6a] to-[#c9a227] font-bold text-[#2b1a0c] shadow-[0_4px_10px_rgba(0,0,0,.45)]'
                      : 'border-[#5a3a1c] bg-[#241608] text-[#d8c49a] hover:bg-[#33200f]'
                }`}
              >
                <span className="block truncate">{t.nombre}</span>
                <span
                  className={`mt-0.5 block text-[9px] ${
                    t.destacada
                      ? 'text-[#ffe1d8]'
                      : activa
                        ? 'text-[#5a3a1c]'
                        : 'text-[#a08a60]'
                  }`}
                >
                  {t.detalle}
                </span>
              </button>
            )
          })}
        </div>
      </div>

      {/* Premio en especie a rifar (solo en esa tómbola) */}
      {def.premiosEspecie && (
        <div className="mb-4 w-full max-w-sm rounded-md border-2 border-[#6b4423] bg-[#1c1208]/90 p-3 shadow-[0_10px_24px_rgba(0,0,0,.45)]">
          <p className="mb-2 text-center font-elite text-[10px] uppercase tracking-[0.28em] text-[#a8987a]">
            Premio a rifar
          </p>
          <div className="grid grid-cols-2 gap-1.5">
            {def.premiosEspecie.map((pr) => {
              const restan = pr.total - (state.premiosUsados[pr.nombre] ?? 0)
              const activo = state.premio === pr.nombre
              const agotado = restan <= 0
              return (
                <button
                  key={pr.nombre}
                  type="button"
                  disabled={agotado}
                  onClick={() => {
                    playClick()
                    try {
                      navigator.vibrate?.(40)
                    } catch {
                      // sin vibración
                    }
                    setPremio(activo ? null : pr.nombre)
                  }}
                  aria-pressed={activo}
                  className={`rounded-md border-2 px-2 py-1.5 text-left font-elite text-[11px] leading-tight transition active:scale-95 ${
                    agotado
                      ? 'cursor-not-allowed border-[#3a2a18] bg-[#140d06] text-[#6a5a40] line-through'
                      : activo
                        ? 'border-[#8b1a1a] bg-gradient-to-b from-[#c9a227] to-[#b8860b] font-bold text-[#2b1a0c] shadow-[0_4px_10px_rgba(0,0,0,.45)]'
                        : 'border-[#5a3a1c] bg-[#241608] text-[#e8c877] hover:bg-[#33200f]'
                  }`}
                >
                  <span className="block truncate">{pr.nombre}</span>
                  <span className="block text-[9px] opacity-80">
                    {agotado ? 'agotado' : `quedan ${restan}`}
                  </span>
                </button>
              )
            })}
          </div>
          <p className="mt-2 text-center font-elite text-[10px] tracking-wide text-[#c9a97a]">
            {state.premio ? (
              <>
                Se rifa: <strong className="text-[#f3d27a]">{state.premio}</strong>
              </>
            ) : (
              <span className="text-[#e8a094]">Elige el premio antes de cantar</span>
            )}
          </p>
        </div>
      )}

      {/* Espejo del estado del juego */}
      <div
        className="parchment relative mb-6 w-full max-w-sm rounded-md border-2 border-[#6b4423] p-4 text-center text-[#3b2314] shadow-[0_10px_24px_rgba(0,0,0,.45)]"
        aria-live="polite"
      >
        <Studs />
        {state.phase === 'alert' ? (
          <>
            <p className="font-elite text-xs uppercase tracking-[0.25em] text-[#8b1a1a]">
              Sirena activada
            </p>
            <p className="animate-pulse-fast font-rye text-4xl leading-tight text-[#8b1a1a]">
              ⚠ ¡Alerta! ⚠
            </p>
            <p className="mt-1 font-elite text-sm text-[#5a3a1c]">
              La rifa va a comenzar, agarra tu cartón
            </p>
          </>
        ) : state.phase === 'countdown' ? (
          <>
            <p className="font-elite text-xs uppercase tracking-[0.25em] text-[#8b1a1a]">Cantando en</p>
            <p key={state.countdown} className="animate-pop font-rye text-7xl leading-tight text-[#8b1a1a]">
              {state.countdown}
            </p>
          </>
        ) : state.phase === 'spinning' ? (
          <>
            <p className="font-rye text-2xl text-[#8b1a1a]">¡Girando el tambor!</p>
            <p className="mt-1 font-elite text-sm text-[#5a3a1c]">La bola está por caer...</p>
          </>
        ) : state.phase === 'revealed' && state.lastNumber !== null ? (
          <>
            <p className="font-elite text-xs uppercase tracking-[0.25em] text-[#8b1a1a]">
              {esNumeros ? 'Salió el número' : 'Salió el nombre'}
            </p>
            <p
              key={state.lastNumber}
              className={`animate-pop break-words font-rye leading-tight text-[#8b1a1a] ${TAMANO_TARJETA[tamanoEntrada(state.lastNumber)]}`}
            >
              {state.lastNumber}
            </p>
            {nombreDelNumero && (
              <p className="mt-1 break-words font-elite text-sm font-bold uppercase tracking-wide text-[#8b1a1a]">
                {nombreDelNumero}
              </p>
            )}
            {state.ultimoPremio && (
              <p className="mt-1 font-elite text-xs font-bold uppercase tracking-wide text-[#8b1a1a]">
                🎁 {state.ultimoPremio}
              </p>
            )}
            <p className="font-elite text-sm text-[#5a3a1c]">
              Quedan {state.remaining} en el tambor
            </p>
          </>
        ) : empty ? (
          <>
            <p className="font-rye text-2xl text-[#3b2314]">¡Se acabaron las bolas!</p>
            <p className="mt-1 font-elite text-sm text-[#5a3a1c]">
              Reinicia para una nueva ronda desde la pantalla principal o aquí abajo
            </p>
          </>
        ) : (
          <>
            <p className="font-rye text-2xl text-[#3b2314]">El tambor está listo</p>
            <p className="mt-1 font-elite text-sm text-[#5a3a1c]">
              Quedan {state.remaining} de {state.total} · se han cantado {state.drawn.length}
            </p>
            {!esRegistro && (
              <p className="mt-0.5 font-elite text-[11px] text-[#8a6a3f]">
                Premios entregados: {premiosDados} de {premiosDeLaRifa}
              </p>
            )}
          </>
        )}
      </div>

      {/* Registro de números (solo en la tómbola de registro) */}
      {state.tombola === 'asignar' && (
        <AsignadorNumeros
          key={`${state.tombola}:${state.lastNumber ?? 'vacio'}`}
          ultimo={state.lastNumber}
          registro={registro}
          onGuardar={(entrada, nombre) => {
            playClick()
            try {
              navigator.vibrate?.(50)
            } catch {
              // sin vibración
            }
            setAsignacion(entrada, nombre)
          }}
          onExportar={exportarActivo}
        />
      )}

      {/* Guardar ganador de la rifa: el premio se descuenta al guardar */}
      {state.tombola !== 'asignar' && (
        <GuardarGanador
          key={`${state.tombola}:${state.lastNumber ?? 'vacio'}`}
          ultimo={state.lastNumber}
          premio={state.ultimoPremio}
          esNombres={!esNumeros}
          registro={registro}
          orden={state.drawn}
          onGuardar={(entrada, nombre) => {
            playClick()
            try {
              navigator.vibrate?.(50)
            } catch {
              // sin vibración
            }
            setAsignacion(entrada, nombre)
          }}
          onExportar={exportarActivo}
        />
      )}

      {/* Botón rojo gigante */}
      <div className="flex flex-col items-center">
        <div className="relative">
          {/* Base de madera */}
          <div className="absolute -bottom-3 left-1/2 h-8 w-[115%] -translate-x-1/2 rounded-[50%] bg-gradient-to-b from-[#6b4423] to-[#3b2314] shadow-[0_8px_18px_rgba(0,0,0,.6)]" />
          <button
            type="button"
            onClick={handlePress}
            disabled={disabled}
            aria-label="Cantar un número de la tómbola"
            className={`relative flex h-44 w-44 items-center justify-center rounded-full border-[10px] font-rye text-xl leading-tight shadow-[0_14px_0_#4d0a0a,0_20px_36px_rgba(0,0,0,.55)] transition-all duration-100 sm:h-52 sm:w-52 sm:text-2xl ${
              disabled
                ? 'cursor-not-allowed border-[#5a1010] bg-gradient-to-b from-[#8a3a34] to-[#5a1512] text-[#d8b0a8]'
                : 'border-[#7f1010] bg-gradient-to-b from-[#e04b3a] via-[#c62828] to-[#8f1512] text-[#fff3e0] hover:brightness-110 active:translate-y-2 active:shadow-[0_4px_0_#4d0a0a,0_8px_18px_rgba(0,0,0,.5)]'
            }`}
          >
            <span className="pointer-events-none absolute left-[18%] top-[12%] h-6 w-10 rounded-full bg-white/25 blur-[6px]" aria-hidden="true" />
            {busy
              ? 'EN MARCHA'
              : empty
                ? 'VACÍO'
                : state.phase === 'revealed'
                  ? 'CANTAR OTRO'
                  : esNumeros
                    ? 'CANTAR NÚMERO'
                    : 'CANTAR NOMBRE'}
          </button>
        </div>
        <p className="mt-6 flex items-center gap-1.5 font-elite text-xs text-[#c9a97a]">
          <Hand className="h-3.5 w-3.5" aria-hidden="true" />
          {disabled
            ? busy
              ? 'La tómbola está trabajando...'
              : 'No hay entradas por cantar'
            : state.phase === 'revealed'
              ? 'Presiona para cantar otra'
              : 'Presiona para iniciar la cuenta 5 → 0'}
        </p>
        {/* Aviso discreto para el anfitrión cuando su lista programada está activa */}
        {state.fixedQueue.length > 0 && (
          <p className="mt-1.5 flex items-center justify-center gap-1.5 font-elite text-xs font-bold text-[#e8c877]">
            <ListOrdered className="h-3.5 w-3.5" aria-hidden="true" />
            Lista del jefe: sigue {state.fixedQueue[0]} ({state.fixedQueue.length} programados)
          </p>
        )}
      </div>

      {/* Botón de ALERTA: solo manda la sirena a las pantallas */}
      <div className="mt-6 w-full max-w-sm">
        <button
          type="button"
          onClick={handleAlert}
          disabled={alertDisabled}
          aria-label="Mandar la sirena de alerta a todas las pantallas"
          className={`flex w-full items-center justify-center gap-3 rounded-md border-2 px-6 py-4 font-rye text-xl shadow-[0_8px_0_#4a3510,0_14px_26px_rgba(0,0,0,.5)] transition-all duration-100 ${
            alertDisabled
              ? 'cursor-not-allowed border-[#4a3a24] bg-gradient-to-b from-[#4a3a28] to-[#33271a] text-[#9a8a6a]'
              : state.phase === 'alert'
                ? 'animate-pulse-fast border-[#e8c877] bg-gradient-to-b from-[#f0d070] to-[#c9a227] text-[#2b1a0c]'
                : 'border-[#8a6a1c] bg-gradient-to-b from-[#e0bd6a] to-[#b8860b] text-[#2b1a0c] hover:brightness-110 active:translate-y-1.5 active:shadow-[0_3px_0_#4a3510,0_6px_14px_rgba(0,0,0,.45)]'
          }`}
        >
          <Siren className="h-6 w-6 shrink-0" aria-hidden="true" />
          {state.phase === 'alert' ? '¡SIRENA SONANDO!' : 'MANDAR ALERTA'}
        </button>
        <p className="mt-2 text-center font-elite text-xs text-[#c9a97a]">
          Toca para llamar la atención de todos: sonará la sirena en la pantalla
        </p>
      </div>

      {/* BLOQUEAR / DESBLOQUEAR PANTALLA: el mismo botón es un interruptor */}
      <div className="mt-5 w-full max-w-sm">
        <button
          type="button"
          onClick={handleLock}
          aria-pressed={state.locked}
          aria-label={
            state.locked
              ? 'Desbloquear la pantalla grande: vuelve a la tómbola'
              : 'Bloquear la pantalla grande: pasa al reposo con el logo y La Gran Noche'
          }
          className={`flex w-full items-center justify-center gap-3 rounded-md border-2 px-6 py-3.5 font-rye text-lg shadow-[0_6px_0_#0d0803,0_12px_22px_rgba(0,0,0,.5)] transition-all duration-100 active:translate-y-1 active:shadow-[0_3px_0_#0d0803,0_5px_10px_rgba(0,0,0,.45)] ${
            lockSent !== null
              ? 'border-[#4a6b2a] bg-gradient-to-b from-[#3d5522] to-[#243610] text-[#b8d98a]'
              : state.locked
                ? 'border-[#8a6a1c] bg-gradient-to-b from-[#4a3510] to-[#2b1d0e] text-[#f3d27a] hover:brightness-125'
                : 'border-[#4a3a24] bg-gradient-to-b from-[#2b1d0e] to-[#1a1208] text-[#e8c877] hover:brightness-125'
          }`}
        >
          {lockSent !== null ? (
            <>
              <Check className="h-5 w-5 shrink-0" aria-hidden="true" />
              {lockSent ? '¡PANTALLA BLOQUEADA!' : '¡PANTALLA DESBLOQUEADA!'}
            </>
          ) : state.locked ? (
            <>
              <Sun className="h-5 w-5 shrink-0" aria-hidden="true" />
              DESBLOQUEAR PANTALLA
            </>
          ) : (
            <>
              <Moon className="h-5 w-5 shrink-0" aria-hidden="true" />
              BLOQUEAR PANTALLA
            </>
          )}
        </button>
        <p className="mt-2 text-center font-elite text-[11px] leading-snug text-[#c9a97a]">
          {state.locked
            ? 'La pantalla grande está en reposo con el cartel de la Posada. Toca de nuevo para devolverla a la tómbola.'
            : 'La pantalla grande pasa al reposo con el cartel de la Posada: LA GRAN NOCHE YELLOWSTONE · POSADA STRATEGA CONSULTORES 2026. Toca otra vez para regresarla a la tómbola.'}
        </p>
      </div>

      {/* Últimos cantados de la rifa activa */}
      {state.drawn.length > 0 && (
        <section
          className="mt-7 w-full max-w-sm rounded-md border-2 border-[#6b4423] bg-[#1c1208]/85 p-4 shadow-[0_10px_24px_rgba(0,0,0,.45)]"
          aria-label="Últimos cantados"
        >
          <h2 className="mb-2 font-rye text-base text-[#f3d27a]">Últimos cantados</h2>
          <ul className={esNumeros ? 'flex flex-wrap gap-2' : 'flex flex-col gap-1'}>
            {[...state.drawn]
              .reverse()
              .slice(0, 5)
              .map((n, i) => (
                <li
                  key={`${n}-${i}`}
                  className={
                    esNumeros
                      ? `flex h-10 w-10 items-center justify-center rounded-full border-2 font-elite font-bold ${
                          i === 0
                            ? 'border-[#c9a227] bg-gradient-to-b from-[#e0bd6a] to-[#c9a227] text-[#2b1a0c]'
                            : 'border-[#9c8a66] bg-[#f3e6c3] text-[#3b2314]'
                        }`
                      : `truncate rounded-md border-2 px-2 py-1 font-elite ${
                          i === 0
                            ? 'border-[#c9a227] bg-gradient-to-b from-[#e0bd6a] to-[#c9a227] font-bold text-[#2b1a0c]'
                            : 'border-[#9c8a66] bg-[#f3e6c3] text-[#3b2314]'
                        }`
                  }
                >
                  {n}
                </li>
              ))}
          </ul>
        </section>
      )}

      {/* Reiniciar ronda */}
      <div className="mt-6">
        <AlertDialog>
          <AlertDialogTrigger className="inline-flex items-center gap-2 rounded-md border-2 border-[#5a3a1c] bg-[#241608] px-4 py-2 font-elite text-sm text-[#f3e6c3] shadow transition hover:bg-[#33200f] active:scale-95">
            <RotateCcw className="h-4 w-4" aria-hidden="true" /> Nueva Ronda
          </AlertDialogTrigger>
          <AlertDialogBackdrop className="fixed inset-0 z-[80] bg-black/75" />
          <AlertDialogContent className="parchment fixed left-1/2 top-1/2 z-[81] w-[min(92vw,480px)] -translate-x-1/2 -translate-y-1/2 rounded-md border-2 border-[#6b4423] p-5 text-[#2b1a0c] shadow-[0_24px_60px_rgba(0,0,0,.6)]">
            <AlertDialogTitle className="font-rye text-xl">¿Barajar de nuevo?</AlertDialogTitle>
            <AlertDialogDescription className="mt-2 font-elite text-[#5a3a1c]">
              Se borrará el historial de «{def.nombre}» y todas sus entradas volverán al tambor.
              Las demás tómbolas no se tocan. Esta acción no se puede deshacer.
            </AlertDialogDescription>
            <div className="mt-5 flex justify-end gap-2">
              <AlertDialogClose className="rounded-md border-2 border-[#6b4423] bg-transparent px-4 py-2 font-elite text-sm text-[#3b2314] transition hover:bg-[#e0c68f]">
                Cancelar
              </AlertDialogClose>
              <AlertDialogClose
                value="confirm"
                action={reset}
                className="rounded-md bg-[#8b1a1a] px-4 py-2 font-elite text-sm font-bold text-[#f3e6c3] transition hover:bg-[#a3271c]"
              >
                Sí, nueva ronda
              </AlertDialogClose>
            </div>
          </AlertDialogContent>
        </AlertDialog>
      </div>

      <footer className="mt-auto pt-8 text-center">
        <p className="font-elite text-[11px] tracking-widest text-[#8a7a58]">
          ESTANCIA STRATEGA · MANTÉN ESTA PANTALLA ABIERTA PARA CONTROLAR LA TÓMBOLA
        </p>
      </footer>
    </div>
  )
}
