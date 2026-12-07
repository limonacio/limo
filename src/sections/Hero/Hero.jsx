import { useTranslation } from 'react-i18next'
import { getSlotName } from '../../hooks/useTimePalette'
import { useState, useEffect, useRef, useCallback, useMemo, Fragment } from 'react'
import LimonacioIcon from '../../components/LimonacioIcon/LimonacioIcon'
import LogoTatuaje from '../../components/LogoTatuaje/LogoTatuaje'
import LimonTrazado from '../../components/LogoTatuaje/LimonTrazado'
import styles from './Hero.module.css'
import { PLACEHOLDERS } from './placeholders'

// ── Franjas horarias ──────────────────────────────────────────
// Cada "frame" es un array: 1 imagen sola, o 2 para mostrar lado a lado
const SLOTS = [
  {
    name: 'madrugada',
    range: [4, 5],
    type: 'images',
    frames: [
      ['/assets/img/hero/trasnochada1.webp'],
      ['/assets/img/hero/trasnochada2.webp'],
      ['/assets/img/hero/trasnochada3.webp'],
    ],
  },
  {
    name: 'amanecer',
    range: [5, 9],
    type: 'images',
    shuffle: true,
    frames: [
      ['/assets/img/hero/natal-amanecer-fuego.webp'],
      ['/assets/img/hero/natal-amanecer-sol.webp'],
      ['/assets/img/hero/natal-amanecer-sol3.webp'],
    ],
  },
  {
    name: 'glaciar',
    range: [9, 16],
    type: 'video',
  },
  {
    name: 'tarde',
    range: [16, 21],
    type: 'images',
    shuffle: true,
    frames: [
      // El orden se sortea en cada visita (ver buildOrder), evitando dos seguidas del mismo lugar
      ['/assets/img/hero/pipa-tarde-arcoiris.webp'],
      ['/assets/img/hero/floripa-avion-bahia.webp'],
      ['/assets/img/hero/maceio-tarde-olas.webp'],
      ['/assets/img/hero/pipa-tarde-playa.webp'],
      ['/assets/img/hero/floripa-manha-ondas3.webp'],
      ['/assets/img/hero/pernambuco-tarde-laguna.webp'],
      ['/assets/img/hero/natal-atardecer-barcos.webp'],
      ['/assets/img/hero/maceio-tarde-praia.webp'],
      ['/assets/img/hero/pipa-tarde-barcos.webp'],
      ['/assets/img/hero/ruta-tarde-kombi.webp'],
      ['/assets/img/hero/floripa-tarde-morro.webp'],
      ['/assets/img/hero/pernambuco-tarde-campos.webp'],
      ['/assets/img/hero/natal-atardecer-ciudad.webp'],
      ['/assets/img/hero/porto-tarde-jangada.webp'],
      ['/assets/img/hero/floripa-manha-ondas.webp'],
      ['/assets/img/hero/maceio-tarde-mar.webp'],
      ['/assets/img/hero/pipa-tarde-acantilado.webp'],
      ['/assets/img/hero/ruta-tarde-puente.webp'],
      ['/assets/img/hero/floripa-avion-bahia2.webp'],
      ['/assets/img/hero/porto-tarde-acai.webp'],
      ['/assets/img/hero/rio-santa-cruz-tarde.webp'],
      ['/assets/img/hero/floripa-tarde-morro2.webp'],
      ['/assets/img/hero/ruta-tarde-rio.webp'],
      ['/assets/img/hero/pernambuco-tarde-campos2.webp'],
      ['/assets/img/hero/maceio-tarde-orla.webp'],
      ['/assets/img/hero/pipa-tarde-restaurantes.webp'],
      ['/assets/img/hero/ruta-tarde-campos.webp'],
      ['/assets/img/hero/floripa-manha-ondas2.webp'],
      ['/assets/img/hero/maceio-tarde-avenida.webp'],
      ['/assets/img/hero/ruta-tarde-campos2.webp'],
      ['/assets/img/hero/floripa-tarde-avenida.webp'],
      ['/assets/img/hero/floripa-manha-pescador.webp'],
      ['/assets/img/hero/ruta-tarde-colinas.webp'],
    ],
  },
  {
    name: 'noche',
    range: [21, 4],   // cruza la medianoche
    type: 'images',
    shuffle: true,
    frames: [
      ['/assets/img/hero/avion-atarmanecer.webp'],
      ['/assets/img/hero/avion-gol-noche.webp'],
      ['/assets/img/hero/avion-bsas-noche1.webp'],
      ['/assets/img/hero/avion-smiles-noche2.webp'],
    ],
  },
]

// Solo las verticales solitarias necesitan blur de fondo
const VERTICAL = new Set([
  '/assets/img/hero/avion-gol-noche.webp',
  '/assets/img/hero/avion-bsas-noche1.webp',
  '/assets/img/hero/avion-smiles-noche2.webp',
  '/assets/img/hero/rio-santa-cruz-tarde.webp',
])

// Mismo criterio que el bloque VERTICAL de Hero.module.css: si cambia uno,
// cambia el otro. Decide el orden de las fotos (verticales primero).
const MOBILE_QUERY = '(max-width: 640px), (max-width: 1024px) and (orientation: portrait)'

// El usuario pidió "reducir movimiento" en su sistema operativo (accesibilidad):
// sin video en movimiento, sin parallax y sin animaciones en bucle.
const REDUCE_MOTION = window.matchMedia('(prefers-reduced-motion: reduce)').matches

// Un unico AudioContext para toda la pagina. Crear uno nuevo en cada clic
// falla en mobile: los navegadores limitan cuantos se pueden abrir (Safari
// corta a los pocos) y por eso el sonido dejaba de salir despues de un rato.
let audioCtx = null
function getAudioCtx() {
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return null
  if (!audioCtx || audioCtx.state === 'closed') audioCtx = new Ctx()
  if (audioCtx.state === 'suspended') audioCtx.resume()   // mobile lo deja dormido hasta el primer gesto
  return audioCtx
}

const isVerticalFrame = (frame) => frame.length === 1 && VERTICAL.has(frame[0])
const lugarDe = (frame) => frame[0].split('/').pop().split('-')[0]   // 'pipa-tarde-playa.webp' → 'pipa'

// Orden al azar, intentando no poner dos fotos seguidas del mismo lugar
function shuffleSinRepetirLugar(frames) {
  const resto = [...frames]
  const orden = []
  while (resto.length) {
    const ultimo = orden.length ? lugarDe(orden[orden.length - 1]) : null
    const candidatos = resto.filter(f => lugarDe(f) !== ultimo)
    const pool = candidatos.length ? candidatos : resto
    const elegido = pool[Math.floor(Math.random() * pool.length)]
    orden.push(elegido)
    resto.splice(resto.indexOf(elegido), 1)
  }
  return orden
}

// Orden final de una franja:
//  - desktop: primero las horizontales, las verticales al final
//  - mobile:  primero las verticales (se ven mejor), las horizontales al final
function buildOrder(slot) {
  if (slot.type !== 'images') return []
  if (!slot.shuffle) return slot.frames
  const verticales   = shuffleSinRepetirLugar(slot.frames.filter(isVerticalFrame))
  const horizontales = shuffleSinRepetirLugar(slot.frames.filter(f => !isVerticalFrame(f)))
  const esMobile = window.matchMedia(MOBILE_QUERY).matches
  return esMobile ? [...verticales, ...horizontales] : [...horizontales, ...verticales]
}

/* ── De franja de FOTO a franja de PALETA ────────────────────────────
   Son dos vocabularios distintos: las fotos tienen cinco nombres y la
   paleta tres. Este mapa es el unico puente, y existe para el ◎: cuando
   el visitante elige la foto a mano, la moneda tiene que acompañarla.

   null = no depende de la foto sino del dia (finde u oro, semana menta).

   ⚠️ SI AGREGAS UN SLOT A SLOTS[], AGREGALO ACA. Sin su entrada cae en
   el caso por defecto y la moneda queda con el color equivocado: fue
   exactamente el bug del amanecer (18/11/2026), que salia menta y coral
   cuando tenia que salir oro y esmeralda.
   ─────────────────────────────────────────────────────────────────── */
const FRANJA_DE_SLOT = {
  madrugada: 'night',
  amanecer:  'weekend',   // de 5 a 9 se viste de fin de semana (ver getSlotName)
  glaciar:   null,
  tarde:     null,
  noche:     'night',
}

// ¿La hora h cae dentro de [desde, hasta)? Soporta rangos que cruzan medianoche (ej. 21 → 4)
function inRange(h, [desde, hasta]) {
  return desde < hasta
    ? h >= desde && h < hasta
    : h >= desde || h < hasta
}

// Los horarios salen de SLOTS[].range: única fuente de verdad
function getTimeSlotIndex(now = new Date()) {
  const h   = now.getHours()
  const day = now.getDay()             // 0 = domingo, 6 = sábado
  const esFinDeSemana = day === 0 || day === 6

  const idx = SLOTS.findIndex(slot => inRange(h, slot.range))

  // Fines de semana no hay glaciar: se pasa a la tarde
  if (esFinDeSemana && SLOTS[idx].name === 'glaciar') {
    return SLOTS.findIndex(slot => slot.name === 'tarde')
  }
  return idx
}

const DEFAULT_INTERVAL = 18000
const FUNDIDO = 1200   // ms que dura el fundido entre fotos (ver .imgCover/.imgCentered)

export default function Hero() {
  const { t } = useTranslation()
  const videoRef   = useRef(null)
  const timerRef   = useRef(null)
  const heroRef    = useRef(null)
  const slotIdxRef = useRef(getTimeSlotIndex())

  const [slotIdx,    setSlotIdx]    = useState(getTimeSlotIndex)
  const [imgIdx,     setImgIdx]     = useState(0)
  const [salIdx,     setSalIdx]     = useState(null)   // foto que se esta yendo durante el fundido
  const [posterOn,   setPosterOn]   = useState(true)   // imagen quieta encima del video del glaciar
  const [loadedSrc,  setLoadedSrc]  = useState(null)   // primera foto de la franja que ya terminó de bajar
  const [onda,       setOnda]       = useState(0)      // contador: cada clic en el limón dispara una onda nueva
  const [limonOn,    setLimonOn]    = useState(false)  // limón de desktop estallado mientras dura el clic
  const [ahora,      setAhora]      = useState(() => new Date())
  const [logoOn,     setLogoOn]     = useState(false)  // logo mobile encendido mientras dura el clic
  const [logoOnda,   setLogoOnda]   = useState(0)      // contador de halos del logo mobile
  const [logoDesp,   setLogoDesp]   = useState(false)  // logo mobile a medio encender mientras se scrollea
  const [manual,     setManual]     = useState(false)  // true si el visitante eligio la franja con el ◎
  const [pulso,      setPulso]      = useState(0)      // contador: cada clic en el ◎ redispara su animacion
  // Animacion de entrada (29/11/2026): 1) brilla la firma, 2) sube y se achica.
  const [fase,       setFase]       = useState(0)      // 0 quieto · 1 brillando · 2 arriba
  const tituloRef = useRef(null)
  const ctaRef    = useRef(null)
  const [trCta,      setTrCta]      = useState(null)
  const [trFirma,    setTrFirma]    = useState(null)   // transform medido, no fijo

  // Reloj del hero: se refresca cada 30 s (suficiente para mostrar hora y minutos).
  // Aprovechamos el mismo intervalo para re-evaluar la FRANJA: la inicial se
  // calcula una sola vez al montar, asi que sin esto una pestania abierta se
  // quedaba clavada en la franja de cuando se cargo (p. ej. seguia en el
  // glaciar a las 16:05). No se toca nada si el visitante eligio con el ◎.
  useEffect(() => {
    const id = setInterval(() => {
      setAhora(new Date())
      if (!manual) {
        const i = getTimeSlotIndex()
        setSlotIdx(prev => (prev === i ? prev : i))
      }
    }, 30000)
    return () => clearInterval(id)
  }, [manual])

  useEffect(() => { slotIdxRef.current = slotIdx }, [slotIdx])
  const imgIdxRef = useRef(0)
  useEffect(() => { imgIdxRef.current = imgIdx }, [imgIdx])

  const slot  = SLOTS[slotIdx]
  // El orden de las fotos se sortea una vez cada vez que se entra a la franja
  const frames = useMemo(() => buildOrder(slot), [slot])
  const frame  = frames[imgIdx] ?? []

  // Mientras baja la primera foto de la franja se ve su miniatura borrosa
  const firstSrc     = frames.length ? frames[0][0] : null
  const firstPending = firstSrc !== null && loadedSrc !== firstSrc

  // Play / pause del video
  // Al entrar al glaciar: la imagen quieta se ve solo mientras el video carga.
  // Apenas el video puede arrancar, arranca y la imagen se funde.
  useEffect(() => {
    const video = videoRef.current
    if (!video) return
    if (slot.type !== 'video') {
      video.pause()
      return
    }
    video.pause()
    if (video.readyState > 0) video.currentTime = 0   // volver al primer cuadro (= póster)
    setPosterOn(true)
    if (REDUCE_MOTION) return          // queda la imagen quieta del glaciar

    // Fundido: el video arranca a velocidad normal por debajo y la imagen quieta se disuelve encima.
    // Si el video no puede arrancar, la imagen queda (nunca se ve fondo vacío).
    let cancelado = false
    video.play()                                        // se resuelve cuando el video realmente arranca
      .then(() => { if (!cancelado) setPosterOn(false) })
      .catch(() => {})
    return () => { cancelado = true }
  }, [slot])

  // Avanzar frame con fundido encadenado (crossfade), igual que el glaciar:
  // la foto nueva aparece DEBAJO ya opaca y la vieja se disuelve ENCIMA.
  // Nunca hay un momento en negro, que era lo que pasaba antes.
  const advance = useCallback(() => {
    const frames = SLOTS[slotIdxRef.current]?.frames
    if (!frames) return
    const actual = imgIdxRef.current
    setSalIdx(actual)
    setImgIdx((actual + 1) % frames.length)
    setTimeout(() => setSalIdx(null), FUNDIDO + 100)   // se desmonta ya invisible
  }, [])

  // Timer del carousel
  useEffect(() => {
    clearInterval(timerRef.current)
    if (slot.type === 'video') return
    timerRef.current = setInterval(advance, DEFAULT_INTERVAL)
    return () => clearInterval(timerRef.current)
  }, [slot, advance])

  // Reset al cambiar slot
  useEffect(() => {
    setImgIdx(0)
    setSalIdx(null)
    heroRef.current?.style.setProperty('--parallax-y', '0px')
  }, [slotIdx])

  // Parallax en mobile: fondo baja mientras scrolleás (solo imágenes, no video)
  useEffect(() => {
    if (REDUCE_MOTION) return
    const onScroll = () => {
      if (SLOTS[slotIdxRef.current]?.type === 'video') {
        heroRef.current?.style.setProperty('--parallax-y', '0px')
        return
      }
      heroRef.current?.style.setProperty('--parallax-y', `${window.scrollY * 0.45}px`)
    }
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  // Logo mobile, etapa intermedia: apenas el usuario empieza a scrollear el
  // contorno se enciende, y vuelve a apagarse cuando el scroll se queda quieto.
  useEffect(() => {
    if (REDUCE_MOTION) return
    let apagar
    const onScroll = () => {
      setLogoDesp(true)
      clearTimeout(apagar)
      apagar = setTimeout(() => setLogoDesp(false), 2200)
    }
    // Tambien despierta al apoyar el dedo: en mobile el gesto de scrollear
    // empieza con el touch, antes de que la pagina se mueva un solo pixel.
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('touchstart', onScroll, { passive: true })
    return () => {
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('touchstart', onScroll)
      clearTimeout(apagar)
    }
  }, [])

  // Precargar las próximas 2 imágenes para evitar el freeze al cambiar
  useEffect(() => {
    if (slot.type !== 'images') return
    for (let i = 1; i <= 2; i++) {
      const nextFrame = frames[(imgIdx + i) % frames.length]
      nextFrame?.forEach(src => { new Image().src = src })
    }
  }, [imgIdx, slot, frames])

  // Limón: al clic, onda expansiva y recién después baja a LAB.
  // Antes bajaba a misceláneas; se cambió el 20/10/2026 porque la moneda es la
  // marca de Limo y tiene que apuntar a sus propios productos, no al relleno.
  const handleLimonClick = (e) => {
    e.preventDefault()
    const irAMisc = () => document.getElementById('lab')?.scrollIntoView({ behavior: REDUCE_MOTION ? 'auto' : 'smooth' })
    if (REDUCE_MOTION) { irAMisc(); return }
    setOnda(n => n + 1)
    setLimonOn(true)
    setTimeout(irAMisc, 450)
    setTimeout(() => setLimonOn(false), 900)
  }

  // Golpe de tecla de maquina de escribir al apretar el logo. No hay archivo
  // de audio: se sintetiza con Web Audio, en tres capas, como suena de verdad:
  //   1. el "clack" -> ruido blanco muy corto y brillante (filtro pasa-altos)
  //   2. el timbre metalico de la varilla -> dos senos agudos que mueren rapido
  //   3. el golpe del rodillo -> un seno grave y seco
  // Si el navegador no deja sonar, no pasa nada y el resto sigue igual.
  const click = () => {
    try {
      const ctx = getAudioCtx()
      if (!ctx) return
      const t = ctx.currentTime
      const out = ctx.createGain()
      out.gain.value = 0.55
      out.connect(ctx.destination)

      // 1. clack
      const n = Math.floor(ctx.sampleRate * 0.03)
      const buf = ctx.createBuffer(1, n, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let k = 0; k < n; k++) {
        const caida = Math.pow(1 - k / n, 3)       // ataque instantaneo, cola muy corta
        data[k] = (Math.random() * 2 - 1) * caida
      }
      const ruido = ctx.createBufferSource()
      ruido.buffer = buf
      const altos = ctx.createBiquadFilter()
      altos.type = 'highpass'
      altos.frequency.value = 3200
      const gRuido = ctx.createGain()
      gRuido.gain.setValueAtTime(0.5, t)
      gRuido.gain.exponentialRampToValueAtTime(0.0001, t + 0.035)
      ruido.connect(altos).connect(gRuido).connect(out)

      // 2. timbre metalico (dos parciales desafinados entre si)
      const metal = ctx.createGain()
      metal.gain.setValueAtTime(0.0001, t)
      metal.gain.exponentialRampToValueAtTime(0.09, t + 0.003)
      metal.gain.exponentialRampToValueAtTime(0.0001, t + 0.1)
      metal.connect(out)
      const parciales = []
      for (const hz of [1870, 2630]) {
        const o = ctx.createOscillator()
        o.type = 'triangle'
        o.frequency.value = hz
        o.connect(metal)
        parciales.push(o)
      }

      // 3. golpe grave del rodillo
      const grave = ctx.createOscillator()
      grave.type = 'sine'
      grave.frequency.setValueAtTime(240, t)
      grave.frequency.exponentialRampToValueAtTime(90, t + 0.06)
      const gGrave = ctx.createGain()
      gGrave.gain.setValueAtTime(0.0001, t)
      gGrave.gain.exponentialRampToValueAtTime(0.2, t + 0.004)
      gGrave.gain.exponentialRampToValueAtTime(0.0001, t + 0.075)
      grave.connect(gGrave).connect(out)

      ruido.start(t)
      parciales.forEach(o => { o.start(t); o.stop(t + 0.12) })
      grave.start(t)
      grave.stop(t + 0.09)
    } catch { /* sin sonido */ }
  }

  // Logo mobile: se prende, tira el halo, y recien despues baja a work
  const handleLogoClick = (e) => {
    e.preventDefault()
    e.currentTarget.blur()
    const irAWork = () => document.getElementById('trabajos')?.scrollIntoView({ behavior: REDUCE_MOTION ? 'auto' : 'smooth' })
    if (REDUCE_MOTION) { irAWork(); return }
    click()
    setLogoOn(true)
    setLogoOnda(n => n + 1)
    setTimeout(irAWork, 620)                    // tiempo para ver el encendido y el halo
    setTimeout(() => setLogoOn(false), 1100)    // se apaga una vez que ya esta bajando
  }

  // El toggle nunca entra a madrugada (índice 0): solo aparece a las 4 AM reales
  /* ── QUE FRANJA LE TOCA A LA MONEDA ────────────────────────────────
     Hay DOS relojes en el sitio y es la trampa de todo esto:
       · el de las FOTOS   madrugada / amanecer / glaciar / tarde / noche
       · el de la PALETA   weekday / weekend / night
     El ◎ mueve el primero. Si la moneda escuchara solo al segundo, el
     visitante pondria la foto del mediodia y la moneda seguiria en los
     colores de la noche, que es justo lo que se veia mal.
     Entonces: si el visitante toco el ◎, manda la foto que eligio; si no,
     manda el reloj real. */
  const franjaMoneda = useMemo(() => {
    if (!manual) return getSlotName()
    const fija = FRANJA_DE_SLOT[slot.name]
    if (fija) return fija
    const dia = new Date().getDay()
    return dia === 0 || dia === 6 ? 'weekend' : 'weekday'
  }, [manual, slot.name, ahora])

  /* ── Entrada del hero ────────────────────────────────────────────
     El destino se MIDE, no se escribe: la firma vive en un flex
     centrado, asi que donde cae depende del alto de la ventana. Por eso
     el transform sale de getBoundingClientRect() y se recalcula al
     redimensionar; en el CSS solo esta COMO se mueve.
     Solo desktop: mismo breakpoint que el resto del Hero. En mobile la
     firma es otra cosa y .colDerecha ni se muestra. */
  const ESCALA_FIRMA = 0.58
  /* El boton se achica MENOS que la firma: a 0.58 quedaba de 137x32 y
     sobre una foto movida (el glaciar) se perdia. A 0.75 son 177x42 y
     vuelve a pesar como boton sin taparle el protagonismo a la firma.
     ⚠️ Solo cambia el TAMANIO: la posicion se sigue calculando con
     ESCALA_FIRMA, asi el boton conserva su esquina y su relacion con
     la firma (no cruza la pata larga). */
  const ESCALA_BOTON = 0.75
  const DESTINO = { x: 54, y: 92 }

  useEffect(() => {
    const desktop = window.matchMedia(
      '(min-width: 1025px), (min-width: 641px) and (orientation: landscape)')
    if (!desktop.matches) return

    /* Mide sin el transform puesto, para no medir el resultado anterior.
       El boton viaja A LA PAR: misma escala, y aterriza justo debajo de
       la firma ya achicada, alineado al mismo margen izquierdo. */
    const medir = () => {
      const el = tituloRef.current
      if (!el) return
      /* ⚠️ HAY QUE APAGAR LA TRANSICION PARA MEDIR, no alcanza con sacar
         el transform. Estos nodos tienen `transition: transform 1s`, asi
         que al poner 'none' el navegador EMPIEZA A ANIMAR hacia su lugar
         original y getBoundingClientRect() devuelve la posicion a mitad
         de viaje. El calculo daba casi cero y la firma se quedaba abajo.
         Sintoma con el que aparecio (29/11/2026): bastaba un resize de
         UN pixel — cambiar de ventana, la barra de descargas, mover la
         ventana de monitor — para que la firma volviera al centro.
         Los `void nodo.offsetWidth` fuerzan el reflow: sin ellos el
         navegador junta los cambios y la transicion igual se dispara. */
      const sinTransform = (nodo) => {
        const prevTransform  = nodo.style.transform
        const prevTransition = nodo.style.transition
        nodo.style.transition = 'none'
        nodo.style.transform  = 'none'
        void nodo.offsetWidth
        const caja = nodo.getBoundingClientRect()
        nodo.style.transform = prevTransform
        void nodo.offsetWidth
        nodo.style.transition = prevTransition
        return caja
      }
      const r = sinTransform(el)
      setTrFirma(
        `translate(${DESTINO.x - r.left}px, ${DESTINO.y - r.top}px) ` +
        `scale(${ESCALA_FIRMA})`)

      /* El boton NO se reubica: viaja como parte del MISMO GRUPO que la
         firma, asi conserva su posicion relativa (tiene que quedar del
         mismo lado de la pata larga, no cruzarsela).
         Transformacion afin unica para todo el grupo:  p' = s*p + T
         con T elegido para que la firma aterrice en DESTINO.
         Como cada elemento transforma desde SU propia esquina, a cada
         uno hay que descontarle  L*(1-s)  para que el resultado sea el
         mismo mapa para todos. */
      const T = { x: DESTINO.x - ESCALA_FIRMA * r.left,
                  y: DESTINO.y - ESCALA_FIRMA * r.top }
      const cta = ctaRef.current
      if (cta) {
        const c = sinTransform(cta)
        setTrCta(
          `translate(${T.x - c.left * (1 - ESCALA_FIRMA)}px, ` +
          `${T.y - c.top * (1 - ESCALA_FIRMA)}px) scale(${ESCALA_BOTON})`)
      }
    }

    const t1 = setTimeout(() => setFase(1), 900)    // brilla
    const t2 = setTimeout(() => { medir(); setFase(2) }, 2500)  // sube

    const alRedimensionar = () => { if (desktop.matches) medir() }
    window.addEventListener('resize', alRedimensionar)
    return () => {
      clearTimeout(t1); clearTimeout(t2)
      window.removeEventListener('resize', alRedimensionar)
    }
  }, [])

  useEffect(() => {
    document.documentElement.dataset.franja = franjaMoneda
  }, [franjaMoneda])

  const handleToggle = (e) => {
    e.currentTarget.blur()   // que no quede marcado: el ◎ es secreto
    setManual(true)          // desde ahora manda el visitante, no el reloj
    setPulso(p => p + 1)     // mismo truco que las ondas del limon: el key
                             // cambia, el <span> se remonta y la animacion
                             // arranca de cero aunque toques dos veces seguidas
    setSlotIdx(i => {
      const next = (i + 1) % SLOTS.length
      return next === 0 ? 1 : next
    })
  }

  // Hora que se muestra a la derecha (desktop). El lugar de la foto no se muestra:
  // Limo no quiere que se sepa dónde ni en qué momento del día está cada imagen.
  // ❌ HISTORIA, por si alguien se pregunta por que hay huellas de --n:
  // el rotulo de mobile tenia que apuntar con su flecha a la palabra del
  // medio del subtitulo, que nunca esta centrada en la linea (queda 1 a 2
  // caracteres a la izquierda, y cuanto corre depende del idioma). Se medi­a
  // el desfase en caracteres y se pasaba al CSS como --n. El 14/11/2026 el
  // subtitulo salio de la vista en mobile, asi que no hay nada que alinear
  // y el calculo se elimino. En desktop el rotulo nunca uso --n.
  const horaTexto = ahora.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })

  // ── Render del fondo ──────────────────────────────────────
  // Dibuja UNA capa: una foto sola, un par lado a lado, o una vertical con
  // su blur de relleno. `saliendo` marca la que se esta disolviendo encima.
  const renderFrame = (fr, saliendo) => {
    if (!fr || !fr.length) return null

    // Par: dos imagenes lado a lado
    if (fr.length === 2) {
      return (
        <div key={fr[0]} className={`${styles.imgPair} ${saliendo ? '' : styles.imgVisible}`}>
          <img src={fr[0]} alt="" className={styles.imgPairItem} />
          <img src={fr[1]} alt="" className={styles.imgPairItem} />
        </div>
      )
    }

    const img = fr[0]
    // La primera foto de la franja aparece recien cuando termino de bajar
    const isFirst     = img === firstSrc
    const onFirstDone = isFirst ? () => setLoadedSrc(img) : undefined
    const visible     = !saliendo && !(isFirst && firstPending)

    /* Vertical: TIRA CONTIGUA (29/11/2026).
       La misma foto tres veces, pegadas, y las de los costados apagandose
       hacia los bordes con un mask degradado. Antes habia un blur de
       relleno, y el problema era que el relleno terminaba siendo mas
       ancho que la foto: se veia mas borron que imagen.
       ❌ Se probo ESPEJAR las laterales y queda mejor en las fotos de
       pura textura, pero en las que tienen un sujeto claro lo duplica y
       distrae (el motor se vuelve una figura simetrica rara, y el rio
       pierde protagonismo). Limo eligio coherencia: todas sin espejar.
       💡 El paso siguiente, cuando haya material, es que las tres sean
       fotos DISTINTAS de la misma franja.
       ⚠️ El blur sigue en el DOM porque en MOBILE se usa el comportamiento
       de antes; el CSS esconde uno u otro segun el ancho. */
    if (VERTICAL.has(img)) {
      return (
        <Fragment key={img}>
          <div
            className={styles.imgBlur}
            style={{ backgroundImage: `url(${img})`, opacity: visible ? 1 : 0 }}
          />
          <div className={`${styles.imgTira} ${visible ? styles.imgVisible : ''}`}>
            <img src={img} alt="" aria-hidden="true"
                 className={`${styles.imgTiraFoto} ${styles.imgTiraLado} ${styles.imgTiraIzq}`} />
            <img
              src={img}
              alt=""
              onLoad={onFirstDone}
              onError={onFirstDone}
              className={`${styles.imgTiraFoto} ${styles.imgTiraCentro}`}
            />
            <img src={img} alt="" aria-hidden="true"
                 className={`${styles.imgTiraFoto} ${styles.imgTiraLado} ${styles.imgTiraDer}`} />
          </div>
        </Fragment>
      )
    }

    // Horizontal: foto a full, sin blur
    return (
      <img
        key={img}
        src={img}
        alt=""
        onLoad={onFirstDone}
        onError={onFirstDone}
        className={`${styles.imgCover} ${visible ? styles.imgVisible : ''}`}
      />
    )
  }

  // Las capas van en un array para que React las reconozca por su `key`:
  // asi la foto que sale conserva su nodo del DOM y puede hacer la
  // transicion de opacidad 1 -> 0. Si fueran posiciones fijas, React
  // reusaria el nodo para la foto nueva y no habria fundido.
  const renderBackground = () => {
    if (slot.type === 'video') return null
    const saliente = (salIdx !== null && salIdx !== imgIdx) ? frames[salIdx] : null
    const capas = [{ fr: frame, saliendo: false }]
    if (saliente) capas.push({ fr: saliente, saliendo: true })   // encima, disolviendose
    return capas.map(c => renderFrame(c.fr, c.saliendo))
  }

  return (
    <section
      id="hero"
      className={`${styles.hero} ${slot.name === 'noche' ? styles.heroLuces : ''}`}
      ref={heroRef}
    >

      {/* Video — solo se descarga en la franja glaciar (pesa ~17 MB) */}
      <video
        ref={videoRef}
        className={`${styles.videoBg} ${slot.type !== 'video' ? styles.videoHidden : ''}`}
        muted loop playsInline
        preload={slot.type === 'video' ? 'auto' : 'none'}
      >
        <source src="/rompimiento-glaciar.webm" type="video/webm" />
        <source src="/rompimiento-glaciar.mp4"  type="video/mp4" />
      </video>

      {/* Imagen quieta del glaciar: tapa el video mientras carga y se funde cuando arranca */}
      {slot.type === 'video' && (
        <img
          src="/assets/img/hero/glaciar-poster.webp"
          alt=""
          className={`${styles.videoPoster} ${posterOn ? '' : styles.videoPosterHidden}`}
        />
      )}

      {/* Miniatura borrosa de la primera foto: se ve al instante y se funde cuando llega la real */}
      {firstSrc && PLACEHOLDERS[firstSrc] && (
        <div
          className={`${styles.imgPlaceholder} ${firstPending ? '' : styles.imgPlaceholderHidden}`}
          style={{ backgroundImage: `url(${PLACEHOLDERS[firstSrc]})` }}
        />
      )}

      {renderBackground()}

      {/* Overlay oscuro */}
      <div className={styles.videoOverlay} />

      {/* Contenido */}
      <div className={styles.heroContent}>
        <div className={styles.glow} />
        <span className={styles.iconWrap}><LimonacioIcon size={160} spin pulse dots /></span>
        {/* Mobile: la hora, el logo-boton y el subtitulo. El logo entero
            (limon + nombre + linea) es un solo boton que lleva a work. */}
        <span className={styles.horaMobile}>{horaTexto}</span>
        <a
          href="#trabajos"
          className={`${styles.logoBtn} ${logoDesp ? styles.logoBtnDesp : ''} ${logoOn ? styles.logoBtnOn : ''}`}
          aria-label={t('hero.cta_work')}
          onClick={handleLogoClick}
        >
          <LogoTatuaje className={styles.logoTatuaje} />
          {logoOnda > 0 && <span key={logoOnda} className={styles.logoRipple} />}
          <span className={styles.logoRotulo}>{t('hero.cta_work')} ↓</span>
        </a>
        <h1
          ref={tituloRef}
          className={`${styles.title} ${styles.tituloEntra}
            ${fase >= 1 ? styles.firmaBrilla : ''}`}
          style={fase === 2 && trFirma ? { transform: trFirma } : undefined}
          aria-label="limonacio"
        >
          <span className={styles.titleTexto} aria-hidden="true">limonacio</span>
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 -36 494.2 231" className={styles.firma} aria-hidden="true">
            <defs>
              {/* Letras huecas: el trazo grueso menos uno mas fino por dentro */}
              <mask id="firmaHueca" maskUnits="userSpaceOnUse" x="-40" y="-56" width="534" height="271">
                <g fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="0.0,-26 0.0,100" />
                  <polyline points="30.0,0 30.0,100" />
                  <polyline points="60.0,0 60.0,100" />
                  <polyline points="60.0,27 83.0,0 95.1,22 116.7,0 116.7,100" />
                  <polyline points="159.0,0 183.3,44 159.0,100 134.7,44 159.0,0 183.3,44" />
                  <polyline points="201.3,0 201.3,100" />
                  <polyline points="201.3,24 220.2,0 239.1,26 239.1,185" />
                  <polyline points="307.1,4 280.1,100 257.1,50 277.3,0 316.5,96" />
                  <polyline points="369.6,4 334.5,50 369.6,96" />
                  <polyline points="387.6,0 387.6,100" />
                  <polyline points="429.9,0 454.2,44 429.9,100 405.6,44 429.9,0 454.2,44" />
                </g>
                <g fill="none" stroke="#000" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                  <polyline points="0.0,-26 0.0,100" />
                  <polyline points="30.0,0 30.0,100" />
                  <polyline points="60.0,0 60.0,100" />
                  <polyline points="60.0,27 83.0,0 95.1,22 116.7,0 116.7,100" />
                  <polyline points="159.0,0 183.3,44 159.0,100 134.7,44 159.0,0 183.3,44" />
                  <polyline points="201.3,0 201.3,100" />
                  <polyline points="201.3,24 220.2,0 239.1,26 239.1,185" />
                  <polyline points="307.1,4 280.1,100 257.1,50 277.3,0 316.5,96" />
                  <polyline points="369.6,4 334.5,50 369.6,96" />
                  <polyline points="387.6,0 387.6,100" />
                  <polyline points="429.9,0 454.2,44 429.9,100 405.6,44 429.9,0 454.2,44" />
                </g>
              </mask>
            </defs>
            <line x1="-16" y1="50" x2="470.20000000000005" y2="50" className={styles.firmaLinea} />
            <g className={styles.firmaHueca} mask="url(#firmaHueca)">
              <polyline points="0.0,-26 0.0,100" />
              <polyline points="30.0,0 30.0,100" />
              <polyline points="60.0,0 60.0,100" />
              <polyline points="60.0,27 83.0,0 95.1,22 116.7,0 116.7,100" />
              <polyline points="159.0,0 183.3,44 159.0,100 134.7,44 159.0,0 183.3,44" />
              <polyline points="201.3,0 201.3,100" />
              <polyline points="201.3,24 220.2,0 239.1,26 239.1,185" />
              <polyline points="307.1,4 280.1,100 257.1,50 277.3,0 316.5,96" />
              <polyline points="369.6,4 334.5,50 369.6,96" />
              <polyline points="387.6,0 387.6,100" />
              <polyline points="429.9,0 454.2,44 429.9,100 405.6,44 429.9,0 454.2,44" />
            </g>
            {/* ── El destello que recorre la firma ──────────────────
                Capa aparte, solo para el hover. Una luz viaja a lo largo
                de cada trazo, de izquierda a derecha.

                🔑 pathLength="100" NORMALIZA todos los trazos a la misma
                longitud. Sin eso, con un dasharray fijo la luz vuela en
                la pata larga de la n (312 unidades) y se arrastra en el
                palito de la i (100). Ademas permite que el CSS use
                numeros fijos sin saber cuanto mide cada uno.

                ⚠️ La firma NO es un link. Por eso NO lleva cursor:pointer:
                si reacciona al mouse Y cambia el cursor, promete un clic
                que no existe. Asi queda como un detalle que se descubre. */}
            <g className={styles.destello} aria-hidden="true">
              <polyline points="0.0,-26 0.0,100" pathLength="100" />
              <polyline points="30.0,0 30.0,100" pathLength="100" />
              <polyline points="60.0,0 60.0,100" pathLength="100" />
              <polyline points="60.0,27 83.0,0 95.1,22 116.7,0 116.7,100" pathLength="100" />
              <polyline points="159.0,0 183.3,44 159.0,100 134.7,44 159.0,0 183.3,44" pathLength="100" />
              <polyline points="201.3,0 201.3,100" pathLength="100" />
              <polyline points="201.3,24 220.2,0 239.1,26 239.1,185" pathLength="100" />
              <polyline points="307.1,4 280.1,100 257.1,50 277.3,0 316.5,96" pathLength="100" />
              <polyline points="369.6,4 334.5,50 369.6,96" pathLength="100" />
              <polyline points="387.6,0 387.6,100" pathLength="100" />
              <polyline points="429.9,0 454.2,44 429.9,100 405.6,44 429.9,0 454.2,44" pathLength="100" />
            </g>
            <g className={styles.firmaSolida}>
              <polyline points="0.0,-26 0.0,100" />
              <polyline points="30.0,0 30.0,100" />
              <polyline points="60.0,0 60.0,100" />
              <polyline points="60.0,27 83.0,0 95.1,22 116.7,0 116.7,100" />
              <polyline points="159.0,0 183.3,44 159.0,100 134.7,44 159.0,0 183.3,44" />
              <polyline points="201.3,0 201.3,100" />
              <polyline points="201.3,24 220.2,0 239.1,26 239.1,185" />
              <polyline points="307.1,4 280.1,100 257.1,50 277.3,0 316.5,96" />
              <polyline points="369.6,4 334.5,50 369.6,96" />
              <polyline points="387.6,0 387.6,100" />
              <polyline points="429.9,0 454.2,44 429.9,100 405.6,44 429.9,0 454.2,44" />
            </g>
          </svg>
        </h1>
        {/* Subtitulo y boton: en desktop comparten ancho para poder alinearlos */}
        <div className={styles.bloqueIzq}>
          <p className={`${styles.subtitle} ${styles.subtituloEntra}
            ${fase === 2 ? styles.subtituloVa : ''}`}>
            <span className={styles.tagline}>{t('hero.tagline')}<br/></span>
            {t('hero.subtitle')}
          </p>
          {/* Solo mobile: el unico acceso a lab desde el Hero. Va en su propio
              renglon, separado, a proposito: la moneda lleva SOLO a work y
              tiene que quedar aparte del resto. */}
          <a href="#lab" className={styles.labLink}>{t('nav.lab')} &darr;</a>
          <div className={styles.dots}>
            <span className={`${styles.dot} ${styles.dot1}`} />
            <span className={`${styles.dot} ${styles.dot2}`} />
            <span className={`${styles.dot} ${styles.dot3}`} />
          </div>
          <div
            ref={ctaRef}
            className={`${styles.cta} ${styles.ctaEntra}`}
            style={fase === 2 && trCta ? { transform: trCta } : undefined}
          >
            <a href="#trabajos" className={`${styles.btn} ${styles.btnPrimary}`}>
              {/* El vaso que se llena. Va en su propio contenedor con
                  overflow:hidden porque las luces de kiosco viven FUERA del
                  boton (inset:-9px): si el recorte estuviera en el <a>, se
                  las comeria.
                  La cresta son dos ondas SVG que se corren de costado, NO
                  elipses que rotan: se probo con elipses y al girar barren
                  un area enorme y el boton aparecia lleno desde el arranque. */}
              <span className={styles.vaso} aria-hidden="true">
                <span className={styles.nivel}>
                  <span className={styles.cuerpo} />
                  <span className={`${styles.onda} ${styles.ondaAtras}`}>
                    <svg viewBox="0 0 200 12" preserveAspectRatio="none">
                      <path d="M0,6 Q25,12 50,6 T100,6 T150,6 T200,6 L200,12 L0,12 Z" />
                    </svg>
                  </span>
                  <span className={styles.onda}>
                    <svg viewBox="0 0 200 12" preserveAspectRatio="none">
                      <path d="M0,7 Q25,0 50,7 T100,7 T150,7 T200,7 L200,12 L0,12 Z" />
                    </svg>
                  </span>
                </span>
                {/* Siete, no tres. El tamanio, la posicion, el retraso y
                    la duracion de cada una salen del CSS por nth-of-type. */}
                {[1, 2, 3, 4, 5, 6, 7].map(n => (
                  <i key={n} className={styles.burbuja} />
                ))}
              </span>
              <span className={styles.btnTexto}>{t('hero.cta_work')}</span>
              {/* Luces de kiosco: solo se ven en la franja noche (.heroLuces).
                  Es UN trazo por color, con guiones de largo cero y punta
                  redonda: cada "foco" es un punto del dash, no un elemento.
                  Los tres van desfasados 15 unidades, asi quedan intercalados
                  menta / coral / lila alrededor del marco. */}
              <svg className={styles.luces} aria-hidden="true">
                {/* SEIS capas, no tres. Cada una dibuja una de cada seis
                    bombitas; el color alterna en el espacio (menta, coral,
                    lila, menta, coral, lila) pero el ORDEN DE ENCENDIDO esta
                    salteado, en el CSS. Con tres grupos consecutivos el
                    vecino se prendia siempre justo despues y se veia como un
                    gusano caminando. */}
                {[1, 2, 3, 4, 5, 6].map(n => (
                  <rect
                    key={n}
                    className={`${styles.luz} ${styles[`luz${n}`]}`}
                    x="3" y="3" rx="9"
                    width="calc(100% - 6px)" height="calc(100% - 6px)"
                  />
                ))}
              </svg>
            </a>
            <a href="#miscelaneas" className={`${styles.btn} ${styles.btnSecondary}`}>{t('hero.cta_misc')}</a>
          </div>
        </div>

      </div>

      {/* Columna derecha (solo desktop): la moneda del limon y, a su lado, la
          hora con el rotulo debajo. Los dos comparten el eje horizontal del
          centro de la moneda: un circulo se alinea por su centro, no por su
          borde de abajo. */}
      <div className={`${styles.colDerecha} ${styles.derechaEntra}
        ${fase === 2 ? styles.derechaChica : ''}`}>
        {/* Limon: boton a LAB. Quieto; estalla y larga la onda al clic */}
        <a
          href="#lab"
          className={`${styles.limonBtn} ${limonOn ? styles.limonBtnOn : ''}`}
          onClick={handleLimonClick}
          aria-label={t('hero.cta_lab')}
        >
          <span className={styles.limonIcon}>
            <LimonTrazado className={styles.limonSvg} />
            {onda > 0 && <span key={onda} className={styles.limonRipple} />}
          </span>
        </a>
        <div className={styles.infoDer}>
          <span className={styles.hora}>{horaTexto}</span>
          {/* El rotulo es su propio enlace porque vive fuera del <a> del limon;
              el CSS los hace encenderse juntos con :has() */}
          <a href="#lab" className={styles.miscLabel} onClick={handleLimonClick}>
            {t('hero.cta_lab')} ↓
          </a>
        </div>
      </div>

      {/* Toggle misterioso */}
      <button className={styles.toggleBtn} onClick={handleToggle} aria-label={t('hero.toggle')}>
        {/* El glifo va en su propio <span> para poder animarlo sin tocar el
            boton: asi el rebote no pelea con el rotate del :hover. */}
        <span key={pulso} className={pulso > 0 ? styles.toggleGlifo : undefined}>◎</span>
      </button>

      {/* Scroll hint */}
      <div className={styles.scrollHint}>
        <svg width="16" height="24" viewBox="0 0 16 24" fill="none">
          <rect x="1" y="1" width="14" height="22" rx="7" stroke="#555" strokeWidth="1.5"/>
          <circle cx="8" cy="8" r="2.5" fill="#555">
            {!REDUCE_MOTION && (
              <>
                <animate attributeName="cy" values="8;14;8" dur="1.8s" repeatCount="indefinite"/>
                <animate attributeName="opacity" values="1;0.2;1" dur="1.8s" repeatCount="indefinite"/>
              </>
            )}
          </circle>
        </svg>
        {t('hero.scroll')}
      </div>

    </section>
  )
}
