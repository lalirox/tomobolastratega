# 🎱 Tómbola del Rancho — Posada Stratega Consultores 2026

Tómbola web western (tema Yellowstone) para proyectar en pantalla grande y
controlar desde el celular. Tambor girando, historial, marcador, sirena de
alerta, confeti y protector de pantalla.

## Las seis tómbolas

Todas viven en el mismo sistema. El celular elige cuál está en juego y la
pantalla grande muestra la que esté activa. Cada una guarda su propio
progreso: se puede cambiar de rifa y volver sin perder lo cantado.

| Tómbola | Entradas | Premios |
|---|---|---|
| Premios en especie | 100 números | 20 (viajes, bocinas, audífonos) |
| Registrar números | 100 números | — (solo registro) |
| Menos de 2 años | 10 nombres | 5 de $1,000 |
| 3 a 4 años | 26 nombres | 10 de $1,500 |
| 5 a 7 años | 13 nombres | 5 de $3,000 |
| 8 a 10 años | 12 nombres | 5 de $5,000 |
| Más de 11 años | 12 nombres | 5 de $10,000 |
| **RIFA FINAL** (roja) | 100 números | 1 de $15,000 |

En **premios en especie** el anfitrión elige el premio antes de cada tirada
(el sistema no deja cantar sin premio).

La **lista del jefe** (`/?lista`) también respeta la tómbola: ahí se elige
cuál está en juego y se programa el orden de sus entradas —sirve igual para
números ("7") que para nombres ("GIGIO")—. Al cambiar de rifa la lista se
limpia, porque las entradas son de la tómbola anterior.

**Registrar números** es una herramienta interna, aparte de las rifas: sirve
para dejar anotado quién tiene cada número. Tiene su propia cuadrícula de
100 en el celular; se toca un número (o se canta) y se escribe el nombre.
Queda guardado por tómbola y "Nueva Ronda" solo borra ese registro.

**Los nombres entran a las rifas**: cuando un número está ligado a una
persona, al cantarse sale **su nombre** en lugar del número —en el overlay
del ganador, el tambor, el cartel, los últimos cantados y el celular— y el
número queda como dato secundario ("NÚMERO 4"). Se resuelve en vivo desde el
registro, así que si corriges un nombre se refleja al instante.

Para **revisar la lista**: en el celular, dentro de "Registro de números",
el botón **Lista (N)** muestra "#4 — PEDRO HERNANDEZ…" en orden de número,
con **Editar** en cada renglón y **CSV** para descargarla. En la pantalla
grande el panel izquierdo muestra esa misma lista completa ("#n — nombre" o
"sin asignar") mientras esa tómbola está activa.

Para **exportar**: cada tómbola baja su propio **CSV** con los ganadores
guardados, en el orden en que salieron (`entrada,persona,premio`). Está en
el celular ("Descargar CSV") y en la pantalla grande (botón **Exportar CSV**
de la cabecera, con el contador). Las entradas sin guardar no se exportan.

**Guardar ganador (en todas las rifas)**: al salir una entrada, en el
celular aparece *Guardar ganador* con la entrada, su premio y un campo para
escribir quién se lo lleva. **El premio se descuenta solo al guardar**: si
la persona no llegó, no se guarda y el premio sigue disponible para la
siguiente tirada. Los que quedaron sin guardar se ven en rojo en la lista
("sin guardar"), y guardar dos veces no duplica el conteo.

## Vistas

| Vista | URL | Uso |
|---|---|---|
| 🖥️ Pantalla grande | `/` | Se proyecta: tambor, historial, marcador, ganador a pantalla completa |
| 📱 Control remoto | `/?control` | El celular del anfitrión: elige la tómbola, canta, alerta, bloquea |
| 🤠 La lista del jefe | `/?lista` | Privado: elige la tómbola y programa qué sale y en qué orden (números o nombres) |

## Los QR guardados no cambian nunca

Los códigos QR ya están impresos/guardados fuera del sistema, así que la web
ya no muestra ningún QR. Lo que garantiza que sigan sirviendo para siempre:

- Las **rutas de destino son permanentes**: `/?control` y `/?lista`.
  No se renombran ni se eliminan en ninguna versión futura.
- Si algún día necesitas volver a generar los PNG (por ejemplo si cambias de
  dominio en Vercel), siguen disponibles en:
  `tombolastratega.vercel.app/api/qr/control.png?download=1` y `tombolastratega.vercel.app/api/qr/lista.png?download=1`.
  El QR se genera con el dominio por el que entres, apuntando siempre a esas
  mismas rutas.

> Nota: si tus QR guardados se generaron con un dominio distinto al de la
> instalación final (por ejemplo el de pruebas), vuelve a descargar los PNG
> desde el dominio definitivo una vez desplegado en Vercel.

- **BLOQUEAR PANTALLA** (solo en el celular) → la pantalla grande pasa a reposo:
  logo + LA GRAN NOCHE + POSADA STRATEGA CONSULTORES 2026. **El mismo botón es
  un interruptor**: al tocarlo otra vez la devuelve a la tómbola (y el texto
  cambia a DESBLOQUEAR PANTALLA). El estado vive en el servidor (`locked`), así
  la pantalla y el celular siempre coinciden. También se bloquea sola tras 3
  minutos sin tocar nada, y **avisa al servidor** para que el botón del celular
  pueda devolverla a la tómbola con un solo toque aunque el bloqueo no haya
  sido manual; cualquier toque, o cantar/alertar/nueva ronda, la despierta.

## Desplegar en Vercel

1. Sube este repo a GitHub y en [vercel.com](https://vercel.com) → *Add New →
   Project* → importa el repo → **Deploy** (detecta Next.js solo, no toques
   ninguna opción de configuración).
2. **IMPORTANTE — sincronización en tiempo real:** Vercel no permite procesos
   persistentes, así que el estado del juego se guarda en Redis vía API REST.
   Crea una base de datos gratis en [upstash.com](https://upstash.com)
   (o con la integración *Upstash* del panel de Vercel) y agrega en
   *Settings → Environment Variables* estas dos variables (producción):

   ```
   UPSTASH_REDIS_REST_URL = https://tu-db.upstash.io
   UPSTASH_REDIS_REST_TOKEN = AXxx...=
   ```

   Sin ellas la página carga pero cada instancia de Vercel tendría su propia
   memoria y la pantalla y el celular podrían no sincronizarse. En local no
   hacen falta.

   > **Ojo con el nombre.** La variable se llama `UPSTASH_REDIS_REST_URL`.
   > Si copias la de **Upstash Vector** (`UPSTASH_VECTOR_REST_URL`) la web
   > seguirá cargando pero **sin sincronizar**: Vector es otro producto, con
   > otra API (`/query`, `/fetch`) y no habla los comandos de Redis que usa
   > la tómbola (`/get`, `/eval`). Y si la URL falta por completo, la web
   > cae en silencio a la memoria de cada instancia. Para evitar sorpresas,
   > compruébalo en `/api/health` y mira la insignia roja de la pantalla.

3. Vuelve a desplegar (*Deployments → Redeploy*) y listo: abre la URL de Vercel
   en la laptop (pantalla grande) y escanea el QR del logo desde tu celular.

## Comprobar que todo funciona

Abre `https://tombolastratega.vercel.app/api/health` en el navegador:

```json
{
  "ok": true,
  "modo": "redis",
  "host": "quiet-mouse-12345.upstash.io",
  "problema": null,
  "detalle": "Redis responde: escritura y lectura correctas.",
  "estadoGuardado": true
}
```

- `ok: true` → el estado se comparte: la pantalla y el celular se sincronizan.
- `ok: false` → **no se sincronizan**. El campo `problema` dice qué variable
  corregir (falta la URL, falta el token, o es la URL de Vector).
- `estadoGuardado: false` → Redis responde pero todavía no se ha jugado
  ninguna ronda (normal al empezar).

Mientras el modo sea `memoria`, la pantalla grande y el celular muestran
una insignia roja de **"SIN SINCRONIZACIÓN"**: el juego no funciona entre
dispositivos y así se nota de inmediato en el proyector.

## Sonido en la pantalla grande

Los navegadores no dejan sonar nada hasta que haya un gesto del usuario. En
el proyector nadie toca la pantalla, así que al cargar aparece un botón
**ACTIVAR SONIDO** abajo a la derecha: un clic y el audio queda desbloqueado
para toda la sesión (el botón desaparece). Cualquier clic o tecla en la
página también lo desbloquea.

Para que sea automático (sin tocar nada), en Chrome abre el candado de la
barra de direcciones → *Configuración del sitio* → **Sonido: Permitir**.

La sirena de alerta suena **solo en la pantalla grande**; el celular del
anfitrión solo vibra, para no tener la sirena pegada al oído.

## Correr en local

```bash
bun install
bun run dev        # http://localhost:3000
```

Producción local (un solo equipo, sin Vercel ni Redis):

```bash
bun run build
bun run start
```

Pruebas (motor, servidor y presentación de la pantalla):

```bash
bun test
```

## Reglas que no deben romperse

Estas son las invariantes del juego en vivo. Cada una está cubierta por
`tests/tombola.test.ts`.

1. **Un número cantado se presenta SIEMPRE.** El contador `revealSeq`
   avisa de que se materializó una bola, y la pantalla la muestra aunque
   la fase ya haya avanzado (por ejemplo, si el anfitrión pidió la
   siguiente tirada antes de que la pantalla lo notara). Antes, si la
   fase ya no era `revealed`, el número se perdía: al volver a la tómbola
   el público veía **otro** número distinto al que había salido.
2. **El reloj gana contra la acción.** En el servidor, el reloj avanza
   primero (es el que suelta la bola) y la acción se aplica sobre el
   estado ya avanzado. Si al avanzar se cantó un número y la acción iba
   a cambiar la fase (`press` o `alert`), se rechaza como `busy`: primero
   se presenta el número.
3. **El motor es puro.** La bola se elige con una semilla derivada del
   propio estado, nunca con `Math.random()`. Así, dos peticiones que
   leen lo mismo eligen la **misma** bola y la pantalla y el celular no
   pueden ver números distintos.
4. **Si el CAS falla, se devuelve el estado guardado**, nunca uno
   calculado en local: si no, el cliente vería un número que no es el
   que quedó en el almacén.
5. **Los contadores solo crecen** (`alertSeq`, `lockSeq`, `revealSeq`).
   "Nueva Ronda" limpia el historial y la lista del jefe, pero no los
   contadores: si los reiniciara, una pantalla con la página abierta
   volvería a mostrar el último número.

## Arquitectura

- **Next.js App Router + TypeScript + Tailwind 4** — las 4 vistas y la API.
- **`/api/tombola`** — estado del juego compartido:
  - `GET` → `{state, store}` (avanza el reloj: conteo 5→0, giro 1.9 s, sirena 3.5 s).
  - `POST` `{action}` → `press` · `alert` · `toggleLock` · `lock` · `unlock` · `reset` · `setQueue` · `setTombola` · `setPremio`.
    `toggleLock` es el interruptor de BLOQUEAR/DESBLOQUEAR PANTALLA; la pantalla
    manda `lock` al auto-bloquearse y `unlock` cuando la despiertan.
    `setTombola` cambia la rifa activa (conserva el progreso de cada una) y
    `setPremio` elige el premio en especie de la siguiente tirada.
- **`/api/health`** — comprueba el almacén compartido (ping real a Redis).
- **`src/lib/tombolas.ts`** — catálogo de las seis tómbolas (nombres,
  premios y premios en especie). Agregar o cambiar participantes es editar
  ese archivo.
- **`src/lib/tombola-engine.ts`** — motor puro basado en tiempo (sin timers),
  ideal para funciones serverless. Trabaja sobre las entradas de la tómbola
  activa: números ("1".."100") o nombres.
- **`src/lib/tombola-cycle.ts`** — ciclo del servidor (leer → avanzar →
  actuar → escribir con CAS) y normalización del estado guardado.
- **`src/lib/tombola-present.ts`** — regla de presentación de la pantalla
  grande (qué overlay se abre y cuándo se cierra).
- **`src/lib/tombola-store.ts`** — estado en Upstash Redis (REST, con
  escritura *compare-and-set*) o en memoria del proceso en local.
  Ojo con el formato: la API REST de Upstash recibe el comando completo
  como array JSON y **el primer elemento es el nombre del comando**
  (`["EVAL", script, numkeys, key..., arg...]`). Con el orden equivocado
  Upstash responde `400 ERR wrong number of arguments for 'eval' command`
  y la tómbola se queda sin poder escribir nada.
- **`src/hooks/use-tombola.ts`** — polling adaptativo: 450 ms en acción
  (conteo/giro/ganador/alerta), 1.2 s en reposo.
- **`src/lib/sounds.ts`** — efectos con Web Audio API: tic, redoble,
  fanfarria y la sirena de MANDAR ALERTA, todo sintetizado (sin archivos);
  la sirena es el barrido sube-baja de tres ciclos con ganancia alta.
  Además, `public/sonidos/jackpot.mp3` (5,6 s), precargado en el
  `AudioContext`, que suena al iniciar una tirada —al pulsar CANTAR
  NÚMERO— en la pantalla grande y en el celular. Silencio persistido en
  `localStorage`.
- **`@ui-sdk/react` (Vercel Labs UI SDK)** — solo *comportamientos*
  (foco, teclado, ARIA), sin estilos: el diálogo de "Nueva Ronda" y el
  interruptor de sonido. Los estilos siguen siendo nuestros. Documentación
  local: `node_modules/@ui-sdk/react/docs/llms.txt`. La versión es beta.
- Contraseña del QR oculto del jefe: `Strategapool_2026`.

