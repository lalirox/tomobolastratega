// ─────────────────────────────────────────────────────────────
// Tamaños de texto para las entradas de la tómbola.
//
// Un número ("7") se ve gigante, pero un nombre largo ("LAURA CAROLINA
// GUZMAN MTZ") tiene que caber en el medallón del tambor y en el overlay
// del ganador. Estas escalas se eligen por longitud.
// ─────────────────────────────────────────────────────────────

export type EntradaTamano = 'numero' | 'corto' | 'medio' | 'largo' | 'muy-largo'

export function tamanoEntrada(texto: string | null | undefined): EntradaTamano {
  const t = (texto ?? '').trim()
  if (t.length <= 3) return 'numero'
  if (t.length <= 12) return 'corto'
  if (t.length <= 22) return 'medio'
  if (t.length <= 34) return 'largo'
  return 'muy-largo'
}

/** Tamaño en el overlay del ganador (pantalla completa) */
export const TAMANO_OVERLAY: Record<EntradaTamano, string> = {
  numero: 'text-[clamp(130px,30vw,480px)] leading-[0.9]',
  corto: 'text-[clamp(64px,13vw,200px)] leading-[0.95]',
  medio: 'text-[clamp(40px,7.5vw,112px)] leading-[1.02]',
  largo: 'text-[clamp(28px,5vw,76px)] leading-[1.06]',
  'muy-largo': 'text-[clamp(22px,3.6vw,54px)] leading-[1.1]',
}

/** Tamaño en el medallón del tambor */
export const TAMANO_MEDALLON: Record<EntradaTamano, string> = {
  numero: 'text-[clamp(56px,9.5vw,128px)] leading-[0.95]',
  corto: 'text-[clamp(26px,4.6vw,60px)] leading-[1]',
  medio: 'text-[clamp(17px,2.8vw,32px)] leading-[1.05]',
  largo: 'text-[clamp(13px,2.1vw,24px)] leading-[1.1]',
  'muy-largo': 'text-[clamp(11px,1.7vw,19px)] leading-[1.12]',
}

/** Tamaño en las tarjetas de "últimos cantados" */
export const TAMANO_TARJETA: Record<EntradaTamano, string> = {
  numero: 'text-base sm:text-lg',
  corto: 'text-[13px] sm:text-sm',
  medio: 'text-[11px] sm:text-xs',
  largo: 'text-[10px] sm:text-[11px]',
  'muy-largo': 'text-[10px]',
}
