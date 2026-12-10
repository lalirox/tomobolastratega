// ─────────────────────────────────────────────────────────────
// Catálogo de tómbolas de la Posada 2026.
//
// Todas viven en el mismo sistema: la pantalla grande muestra la que
// esté activa y el celular del anfitrión elige cuál.
//
//  · 'nuevos'      → personas con menos de 2 años en Stratega (10 nombres)
//  · 'tres-cuatro' → 3 a 4 años (26 nombres)
//  · 'cinco-siete' → 5 a 7 años (13 nombres)
//  · 'ocho-diez'   → 8 a 10 años (12 nombres)
//  · 'mas-once'    → más de 11 años (12 nombres)
//  · 'especie'     → los 100 números, con premio elegible antes de cada
//                    tirada (viajes, bocinas, audífonos)
// ─────────────────────────────────────────────────────────────

export type TombolaTipo = 'numeros' | 'nombres'

export interface PremioEspecie {
  nombre: string
  total: number
}

export interface TombolaDef {
  id: string
  /** Nombre corto, para el selector del celular y la cabecera */
  nombre: string
  /** Línea de apoyo en la pantalla grande */
  detalle: string
  tipo: TombolaTipo
  /** Lo que sale del tambor: "1".."100" o los nombres */
  entradas: string[]
  /** Cuántos premios se entregan en esta tómbola */
  premios: number
  /** Premios en especie: el anfitrión elige cuál se rifa antes de cantar */
  premiosEspecie?: PremioEspecie[]
  /** Si es false, no se abre el overlay de ganador (modo registro) */
  presentacion?: boolean
  /** Se pinta en rojo en el selector (la rifa de cierre) */
  destacada?: boolean
  /** Solo esta tómbola permite registrar quién tiene cada número */
  asignable?: boolean
}

const NUMEROS_100 = Array.from({ length: 100 }, (_, i) => String(i + 1))

export const TOMBOLAS: TombolaDef[] = [
  {
    id: 'especie',
    nombre: 'Premios en especie',
    detalle: '100 números · 20 premios en especie',
    tipo: 'numeros',
    entradas: NUMEROS_100,
    premios: 20,
    premiosEspecie: [
      { nombre: 'VIAJES VALLARTA', total: 3 },
      { nombre: 'BOCINA JBL GRANDE', total: 3 },
      { nombre: 'BOCINA JBL', total: 10 },
      { nombre: 'AUDIFONOS BEATS', total: 4 },
    ],
  },
  {
    id: 'asignar',
    nombre: 'Registrar números',
    detalle: 'Solo registro: quién tiene cada número',
    tipo: 'numeros',
    entradas: NUMEROS_100,
    premios: 0,
    // Es una herramienta interna: no anuncia ganador ni tira confeti
    presentacion: false,
    asignable: true,
  },
  {
    id: 'nuevos',
    nombre: 'Menos de 2 años',
    detalle: '5 premios de $1,000',
    tipo: 'nombres',
    premios: 5,
    entradas: [
      'ISIS VIRIDIANA ROSETE SILVA',
      'VICTOR CAMARILLO MONTES',
      'IVAN ALEJANDRO HDZ LEOS',
      'LUIS ANTONIO GORDILLO FERRER',
      'MARIA DE JESUS BRAVO VALERO',
      'CAROLINA GLZ CAMAERENA',
      'LORENA QUINTERO RUIZ',
      'ANAID ALEJANDRA MTZ TAPIA',
      'ALEXA HIDALGO CRUZ',
      'EVELYN ESCALANTE LOZAYA',
    ],
  },
  {
    id: 'tres-cuatro',
    nombre: '3 a 4 años',
    detalle: '10 premios de $1,500',
    tipo: 'nombres',
    premios: 10,
    entradas: [
      'ARMIN VON DER MEDEN',
      'ADRIANA GARCIA MONTIEL',
      'ANA CHAVIRA OVIEDO',
      'EUNICE ESPINOZA FELICIANO',
      'NAYELI ALVAREZ MALDONADO',
      'NORMA RDZ LANDAVERDE',
      'GIOVANA IBARRA ARIZOCA',
      'EULER GOMEZ',
      'JAVIER GLZ CAMARENA',
      'LUIS MANUEL HERRERA RDZ',
      'DIANA ANTONIO HDZ',
      'ARMANDO HOTONIEL MTZ',
      'HECTOR RDZ HDZ',
      'NORA SIERRA ALTAMIRANO',
      'OSWALDO GUTIERREZ',
      'AARON SALAZAR',
      'PAULA MICHELLE PEREZ',
      'ALDO GERARDO MURGIA',
      'SANDI NIETO',
      'LAURA CAROLINA GUZMAN MTZ',
      'CHANIK GLZ',
      'ANA BEATRIZ TORRES',
      'WENDY GARCIA',
      'JUANA HDZ',
      'VICENTE CASTELLO',
      'CHRISTIAN HURTADO',
    ],
  },
  {
    id: 'cinco-siete',
    nombre: '5 a 7 años',
    detalle: '5 premios de $3,000',
    tipo: 'nombres',
    premios: 5,
    entradas: [
      'ANA LAURA GUTIERREZ',
      'GIGIO',
      'VICTOR ORTIZ',
      'ALEJANDRA PALACIOS',
      'DANIEL MALDONADO',
      'ANAYELI GALLARDO',
      'LETICIA JUAREZ',
      'MIGUEL LIÑAN',
      'DAVID ZARATE',
      'JANTEY ROSALES',
      'ALFREDO HDZ',
      'DANIELA MARTINEZ',
      'PAOLA GLZ',
    ],
  },
  {
    id: 'ocho-diez',
    nombre: '8 a 10 años',
    detalle: '5 premios de $5,000',
    tipo: 'nombres',
    premios: 5,
    entradas: [
      'JAVIER PEREZ HDZ',
      'JOCELYN MTZ',
      'KAREN LIÑAN',
      'EFREN REYES',
      'ERWIN SALAS',
      'MARIA ISABEL LUCERO',
      'CLAUDIA GLZ',
      'RENATO GLZ',
      'ROBERTO DAVILA',
      'GERARDO MALDONADO',
      'EDUARDO CARRILLO',
      'FRANCISCO CHIWO',
    ],
  },
  {
    id: 'mas-once',
    nombre: 'Más de 11 años',
    detalle: '5 premios de $10,000',
    tipo: 'nombres',
    premios: 5,
    entradas: [
      'PEDRO HDZ MTZ',
      'KAREN AYALA',
      'JOSE IGA',
      'CINTYA JIMENEZ',
      'HUGO MENDOZA',
      'PATRICIA MERAS SALINAS',
      'ALE ROMO',
      'PAULINA ANDRADE',
      'TACHO',
      'AGUS MALDONADO',
      'SRA LULU',
      'CESAR PACHECO',
    ],
  },
  {
    id: 'final',
    nombre: 'RIFA FINAL',
    detalle: '1 premio de $15,000 · vuelven los 100 números',
    tipo: 'numeros',
    entradas: NUMEROS_100,
    premios: 1,
    destacada: true,
  },
]

export const DEFAULT_TOMBOLA = TOMBOLAS[0].id

const PORID = new Map(TOMBOLAS.map((t) => [t.id, t]))

export function defOf(id: string | null | undefined): TombolaDef {
  return PORID.get(id ?? '') ?? TOMBOLAS[0]
}

export function existeTombola(id: string): boolean {
  return PORID.has(id)
}
