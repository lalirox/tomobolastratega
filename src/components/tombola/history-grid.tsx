'use client'

import { Star, Trophy, UserCheck } from 'lucide-react'
import type { TombolaTipo } from '@/lib/tombolas'

interface HistoryGridProps {
  /** Todas las entradas de la tómbola activa ("1".."100" o nombres) */
  entradas: string[]
  drawn: string[]
  lastNumber: string | null
  tipo: TombolaTipo
  /**
   * Tómbola de registro: número → nombre de quien lo tiene. Si viene, el
   * panel muestra la lista legible en vez de la rejilla.
   */
  registroNombres?: Record<string, string>
  className?: string
}

/**
 * Historial / participantes de la tómbola activa.
 *  · números → la rejilla de 100 casillas de siempre
 *  · nombres → la lista de participantes, con los ya cantados marcados
 *  · registro → lista "número — nombre" de quién tiene cada número
 */
export function HistoryGrid({
  entradas,
  drawn,
  lastNumber,
  tipo,
  registroNombres,
  className = '',
}: HistoryGridProps) {
  const drawnSet = new Set(drawn)
  const esRegistro = registroNombres !== undefined
  const esNumeros = tipo === 'numeros'
  const total = entradas.length
  const registrados = esRegistro
    ? entradas.filter((n) => registroNombres?.[n]).length
    : 0

  const titulo = esRegistro
    ? `Números registrados · ${registrados} de ${total}`
    : esNumeros
      ? 'Historial · 100 números'
      : 'Participantes'

  return (
    <section
      className={`parchment relative flex flex-col rounded-md border-2 border-[#6b4423] p-3 shadow-[0_10px_24px_rgba(0,0,0,.45)] ${className}`}
      aria-label={esRegistro ? 'Números registrados' : esNumeros ? 'Historial de números cantados' : 'Participantes de la tómbola'}
    >
      <span className="stud left-1.5 top-1.5" aria-hidden="true" />
      <span className="stud right-1.5 top-1.5" aria-hidden="true" />
      <span className="stud bottom-1.5 left-1.5" aria-hidden="true" />
      <span className="stud bottom-1.5 right-1.5" aria-hidden="true" />

      <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-2 font-rye text-base text-[#3b2314] sm:text-lg">
          {esRegistro ? (
            <UserCheck className="h-5 w-5 text-[#8a6420]" aria-hidden="true" />
          ) : (
            <Trophy className="h-5 w-5 text-[#8a6420]" aria-hidden="true" />
          )}
          {titulo}
        </h2>
        {!esRegistro && (
          <p className="flex items-center gap-3 font-elite text-[10px] text-[#5a3a1c]">
            <span className="flex items-center gap-1">
              <span
                className="inline-block h-3 w-3 rounded-sm border border-[#7a5c14] bg-[#c9a227]"
                aria-hidden="true"
              />
              ya cantado
            </span>
            <span className="flex items-center gap-1">
              <span
                className="inline-block h-3 w-3 rounded-sm border border-[#c9b487] bg-[#e7d7ab]/70"
                aria-hidden="true"
              />
              en juego
            </span>
          </p>
        )}
      </div>

      {/* Panel con scroll propio: en escritorio llena la altura del panel lateral */}
      <div className="custom-scroll @container min-h-0 max-h-[320px] flex-1 overflow-y-auto rounded-sm border border-[#bfae86] bg-[#f0e8d2]/60 p-2 lg:max-h-none">
        {esRegistro ? (
          <ul className="flex flex-col gap-0.5">
            {entradas.map((n) => {
              const nombre = registroNombres?.[n]
              return (
                <li
                  key={n}
                  className={`flex items-center gap-2 rounded-sm border px-2 py-1 font-elite text-[11px] sm:text-xs ${
                    nombre
                      ? 'border-[#7a5c14] bg-gradient-to-b from-[#e0bd6a] to-[#c9a227] font-bold text-[#2b1a0c]'
                      : 'border-transparent text-[#8a6a3f]'
                  }`}
                >
                  <span className="w-8 shrink-0 text-right tabular-nums opacity-80">#{n}</span>
                  <span className="min-w-0 flex-1 truncate">
                    {nombre ?? <span className="opacity-50">sin asignar</span>}
                  </span>
                  {nombre && (
                    <Star className="h-3 w-3 shrink-0 fill-[#8b1a1a] text-[#8b1a1a]" aria-hidden="true" />
                  )}
                </li>
              )
            })}
          </ul>
        ) : esNumeros ? (
          <div className="grid grid-cols-6 gap-1.5 @[480px]:grid-cols-10">
            {entradas.map((n) => {
              const out = drawnSet.has(n)
              const isLast = n === lastNumber
              return (
                <div
                  key={n}
                  className={`relative flex aspect-square items-center justify-center rounded-sm border font-elite text-xs font-bold transition-all duration-300 sm:text-sm ${
                    out
                      ? 'border-[#7a5c14] bg-gradient-to-b from-[#e0bd6a] to-[#c9a227] text-[#2b1a0c] shadow-[inset_0_-2px_4px_rgba(0,0,0,.2)]'
                      : 'border-[#bfae86] bg-[#ddd2b4]/70 text-[#8a6a3f]'
                  } ${isLast ? 'pulse-ring' : ''}`}
                >
                  {n}
                  {out && (
                    <Star
                      className="absolute -right-1 -top-1 h-3 w-3 fill-[#8b1a1a] text-[#8b1a1a]"
                      aria-hidden="true"
                    />
                  )}
                </div>
              )
            })}
          </div>
        ) : (
          <ul className="flex flex-col gap-1">
            {entradas.map((nombre) => {
              const out = drawnSet.has(nombre)
              const isLast = nombre === lastNumber
              return (
                <li
                  key={nombre}
                  className={`flex items-center gap-2 rounded-sm border px-2 py-1 font-elite text-[11px] transition-all duration-300 sm:text-xs ${
                    out
                      ? 'border-[#7a5c14] bg-gradient-to-b from-[#e0bd6a] to-[#c9a227] text-[#2b1a0c] font-bold'
                      : 'border-[#bfae86] bg-[#ddd2b4]/70 text-[#6b5433]'
                  } ${isLast ? 'pulse-ring' : ''}`}
                >
                  {out ? (
                    <Star className="h-3 w-3 shrink-0 fill-[#8b1a1a] text-[#8b1a1a]" aria-hidden="true" />
                  ) : (
                    <span className="h-3 w-3 shrink-0 rounded-full border border-[#bfae86]" aria-hidden="true" />
                  )}
                  <span className={`truncate ${out ? '' : 'opacity-80'}`}>{nombre}</span>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </section>
  )
}
