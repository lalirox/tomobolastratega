// Tipos compartidos del juego de la tómbola
import { DEFAULT_TOMBOLA, defOf } from './tombolas'

export type Phase = 'idle' | 'alert' | 'countdown' | 'spinning' | 'revealed'

export interface GameState {
  phase: Phase
  countdown: number
  /** Entradas ya cantadas de la tómbola activa (números "1".."100" o nombres) */
  drawn: string[]
  /** Última entrada cantada (número o nombre), null si aún no hay */
  lastNumber: string | null
  remaining: number
  total: number
  /** Contador de alertas enviadas: al cambiar, suena la sirena de nuevo */
  alertSeq: number
  /** Contador de bloqueos remotos (histórico: la UI usa `locked`) */
  lockSeq: number
  /**
   * Pantalla grande bloqueada por el anfitrión. El botón del celular es un
   * interruptor: bloquea y vuelve a desbloquear. Vive en el servidor para
   * que pantalla y celular siempre coincidan.
   */
  locked: boolean
  /** Contador de entradas cantadas: al cambiar, la pantalla abre el overlay */
  revealSeq: number
  /** Lista del jefe: próximas entradas que saldrán, en orden (números o nombres) */
  fixedQueue: string[]
  /** Momento (epoch ms) en que arrancó la fase actual */
  phaseStart: number
  /** Tómbola activa (ver src/lib/tombolas.ts) */
  tombola: string
  /** Progreso por tómbola, para no perder lo cantado al cambiar de rifa */
  progress: Record<string, string[]>
  /** Premio elegido para la próxima tirada (solo premios en especie) */
  premio: string | null
  /** Cuántas veces se ha entregado cada premio en especie */
  premiosUsados: Record<string, number>
  /** Premio que se entregó con la última entrada cantada */
  ultimoPremio: string | null
  /**
   * Registro de ganadores por tómbola: entrada cantada → { nombre, premio }.
   * El anfitrión escribe en el celular quién tiene cada número.
   */
  asignaciones: Record<string, Record<string, { nombre?: string; premio?: string }>>
}

const DEF_INICIAL = defOf(DEFAULT_TOMBOLA)

export const INITIAL_STATE: GameState = {
  phase: 'idle',
  countdown: 0,
  drawn: [],
  lastNumber: null,
  remaining: DEF_INICIAL.entradas.length,
  total: DEF_INICIAL.entradas.length,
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

export type Role = 'screen' | 'controller'

/**
 * Estado del almacén compartido que reporta el servidor. Si el modo es
 * 'memoria', la pantalla grande y el celular NO se sincronizan (cada
 * instancia de Vercel tiene su propia copia) y hay que avisarlo.
 */
export interface StoreStatus {
  /** 'redis' = estado compartido (todo bien) · 'memoria' = sin sincronizar */
  modo: 'redis' | 'memoria'
  /** Qué está mal en la configuración (null si todo está bien) */
  problema: string | null
}
