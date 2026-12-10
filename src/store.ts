// Estado global de la aplicación (Zustand).
// El modelo y los estados se recalculan dentro de las acciones, así todos los
// componentes leen el mismo resultado sin volver a calcularlo.

import { create } from 'zustand'
import { calcularEstados, caminoEquilibrio, construirModelo } from './engine/index.ts'
import type { Estado, MetodoNR, Modelo, ModelParams, NGdl, PasoNR } from './engine/index.ts'
import { escribirURL, leerURL } from './lib/url.ts'

export type Vista = 'tabla' | 'diagramas' | 'backbones' | 'newton'
export type PanelIzq = 'pushover' | 'campo'
export type ParamNumerico = Exclude<keyof ModelParams, 'ngdl'>

export const DEFAULT_PARAMS: ModelParams = {
  A: 25, // cm²
  E: 2038.901916, // T/cm²
  I: 1000, // cm⁴
  fy: 3.5, // T/cm²
  ngdl: 2,
  x4: 150, // cm
  y4: -300, // cm
}

/** máx. iteraciones por defecto según el método (NR modificado necesita muchas más) */
export const MAXIT_DEFECTO: Record<MetodoNR, number> = { tangente: 50, inicial: 2000 }

interface AppState {
  params: ModelParams
  escala: number // amplificación visual de los desplazamientos
  u4: number[] // [ux, uy] o [ux, uy, θ] del nudo 4
  limitarFy: boolean
  b: number // endurecimiento de la backbone (0 elastoplástico, 1 elástico)
  // ---- Newton-Raphson con control de cargas (2 GDL)
  Fref: [number, number] // carga de referencia [T]
  tol: number // tolerancia en ‖R‖
  nPasos: number // λ = i/nPasos
  metodo: MetodoNR
  maxIt: number
  lam: number // λ seleccionado (múltiplo de 1/nPasos)
  rango: [number, number] // semiancho del campo ‖R‖ en ux, uy [cm]
  campoOn: boolean // capa del campo ‖R‖ en el plot (2 GDL)
  pushoverOn: boolean
  pushoverComp: 0 | 1 | 2 // 0 ux, 1 uy, 2 θ
  eleSel: number // 0..2
  vista: Vista
  panelIzq: PanelIzq
  datosAbiertos: boolean
  bienvenida: boolean // ventana de bienvenida visible
  nudoTocado: boolean // el usuario ya movió el nudo 4 (oculta la pista "arrástreme")

  modelo: Modelo
  estado: Estado
  camino: PasoNR[] // pasos convergidos (+ el que falla, si lo hay)

  setParam: (clave: ParamNumerico, valor: number) => void
  setNgdl: (ngdl: NGdl) => void
  setEscala: (escala: number) => void
  setU4: (u4: number[]) => void
  setU4Comp: (k: number, valor: number) => void
  resetU4: () => void
  setLimitarFy: (on: boolean) => void
  setB: (b: number) => void
  setFref: (k: 0 | 1, valor: number) => void
  setTol: (tol: number) => void
  setNPasos: (n: number) => void
  setMetodo: (m: MetodoNR) => void
  setMaxIt: (n: number) => void
  setLam: (lam: number) => void
  setRango: (k: 0 | 1, valor: number) => void
  setCampoOn: (on: boolean) => void
  /** lleva u₄ a la solución ★ del λ seleccionado (si existe) */
  irASolucion: () => boolean
  setPushoverOn: (on: boolean) => void
  setPushoverComp: (comp: 0 | 1 | 2) => void
  setEleSel: (k: number) => void
  setVista: (v: Vista) => void
  setPanelIzq: (p: PanelIzq) => void
  setDatosAbiertos: (on: boolean) => void
  setBienvenida: (on: boolean) => void
  marcarNudoTocado: () => void
}

const ceros = (ngdl: NGdl) => new Array<number>(ngdl).fill(0)

// estado inicial: valores por defecto, reemplazados por los de la URL si existen
const INICIAL = leerURL({
  params: DEFAULT_PARAMS,
  escala: 20,
  u4: ceros(DEFAULT_PARAMS.ngdl),
  limitarFy: false,
  b: 0.02,
  Fref: [20, -240],
  tol: 1e-6,
  nPasos: 20,
  metodo: 'tangente',
  maxIt: MAXIT_DEFECTO.tangente,
  lam: 1,
  rango: [4, 4],
  campoOn: false,
  pushoverOn: false,
  pushoverComp: 1,
  eleSel: 0,
  vista: 'tabla',
  panelIzq: 'pushover',
  datosAbiertos: true,
})

type EntradaCamino = Pick<
  AppState,
  'limitarFy' | 'b' | 'Fref' | 'tol' | 'nPasos' | 'metodo' | 'maxIt'
>

/** camino de equilibrio por Newton-Raphson (solo 2 GDL; en 3 GDL queda vacío) */
function calcularCamino(modelo: Modelo, s: EntradaCamino): PasoNR[] {
  if (modelo.nodos[0].ngdl !== 2) return []
  return caminoEquilibrio(modelo, s.Fref, {
    limitarFy: s.limitarFy,
    b: s.b,
    tol: s.tol,
    nPasos: s.nPasos,
    metodo: s.metodo,
    maxIt: s.maxIt,
  })
}

/** paso del camino para el λ dado (undefined si el camino se detuvo antes) */
export function pasoDeLam(camino: PasoNR[], lam: number): PasoNR | undefined {
  return camino.find((p) => Math.abs(p.lam - lam) < 1e-9)
}

/**
 * centro del campo ‖R‖: la solución ★ del λ seleccionado; si no hay equilibrio,
 * el último paso convergido (o el origen).
 */
export function centroCampo(camino: PasoNR[], lam: number): [number, number] {
  const p = pasoDeLam(camino, lam)
  if (p?.ok) return [p.u[0], p.u[1]]
  const ult = camino.filter((q) => q.ok && q.lam <= lam).at(-1)
  return ult ? [ult.u[0], ult.u[1]] : [0, 0]
}

/** redondea λ a la grilla i/n, i = 1..n */
export function lamEnGrilla(lam: number, n: number): number {
  return Math.min(n, Math.max(1, Math.round(lam * n))) / n
}

const CLAVE_BIENVENIDA = 'thp-bienvenida-vista'

/** la bienvenida se muestra solo la primera vez (localStorage, puede no estar disponible) */
function bienvenidaPendiente(): boolean {
  try {
    return typeof window !== 'undefined' && window.localStorage.getItem(CLAVE_BIENVENIDA) !== '1'
  } catch {
    return true
  }
}

export const useApp = create<AppState>()((set, get) => {
  const modelo0 = construirModelo(INICIAL.params)

  /** recalcula modelo (si cambian parámetros), estado y, si corresponde, el camino NR */
  const recalcular = (cambios: Partial<AppState>, reconstruir: boolean, rehacerCamino = reconstruir) => {
    const s = { ...get(), ...cambios }
    const modelo = reconstruir ? construirModelo(s.params) : s.modelo
    const estado = calcularEstados(modelo, s.u4, s.limitarFy, s.b)
    const camino = rehacerCamino ? calcularCamino(modelo, s) : s.camino
    set({ ...cambios, modelo, estado, camino })
  }

  /** cambios que solo afectan al camino NR */
  const rehacerCamino = (cambios: Partial<AppState>) => {
    const s = { ...get(), ...cambios }
    set({ ...cambios, camino: calcularCamino(s.modelo, s) })
  }

  return {
    ...INICIAL,
    modelo: modelo0,
    estado: calcularEstados(modelo0, INICIAL.u4, INICIAL.limitarFy, INICIAL.b),
    camino: calcularCamino(modelo0, INICIAL),
    bienvenida: bienvenidaPendiente(),
    nudoTocado: false,

    setParam: (clave, valor) => {
      if (!Number.isFinite(valor) || get().params[clave] === valor) return
      recalcular({ params: { ...get().params, [clave]: valor } }, true)
    },

    setNgdl: (ngdl) => {
      const { params, u4, pushoverComp } = get()
      if (params.ngdl === ngdl) return
      const nuevoU4 = ceros(ngdl)
      nuevoU4[0] = u4[0] ?? 0 // conserva ux, uy
      nuevoU4[1] = u4[1] ?? 0
      recalcular(
        {
          params: { ...params, ngdl },
          u4: nuevoU4,
          pushoverComp: ngdl === 2 && pushoverComp === 2 ? 1 : pushoverComp,
        },
        true,
      )
    },

    setEscala: (escala) => {
      if (Number.isFinite(escala) && escala > 0) set({ escala })
    },

    setU4: (u4) => recalcular({ u4: [...u4] }, false),

    setU4Comp: (k, valor) => {
      if (!Number.isFinite(valor)) return
      const u4 = [...get().u4]
      if (k >= u4.length) return
      u4[k] = valor
      recalcular({ u4 }, false)
    },

    resetU4: () => recalcular({ u4: ceros(get().params.ngdl) }, false),

    setLimitarFy: (limitarFy) => recalcular({ limitarFy }, false, true),

    setB: (b) => {
      if (!Number.isFinite(b) || b < 0 || b > 1 || b === get().b) return
      recalcular({ b }, false, true)
    },

    setFref: (k, valor) => {
      if (!Number.isFinite(valor) || get().Fref[k] === valor) return
      const Fref: [number, number] = [...get().Fref]
      Fref[k] = valor
      rehacerCamino({ Fref })
    },

    setTol: (tol) => {
      if (Number.isFinite(tol) && tol > 0 && tol !== get().tol) rehacerCamino({ tol })
    },

    setNPasos: (n) => {
      const nPasos = Math.min(200, Math.max(1, Math.round(n)))
      if (!Number.isFinite(nPasos) || nPasos === get().nPasos) return
      rehacerCamino({ nPasos, lam: lamEnGrilla(get().lam, nPasos) })
    },

    setMetodo: (metodo) => {
      if (metodo === get().metodo) return
      rehacerCamino({ metodo, maxIt: MAXIT_DEFECTO[metodo] })
    },

    setMaxIt: (n) => {
      const maxIt = Math.min(20000, Math.max(1, Math.round(n)))
      if (Number.isFinite(maxIt) && maxIt !== get().maxIt) rehacerCamino({ maxIt })
    },

    setLam: (lam) => {
      if (Number.isFinite(lam)) set({ lam: lamEnGrilla(lam, get().nPasos) })
    },

    setRango: (k, valor) => {
      if (!Number.isFinite(valor) || valor <= 0) return
      const rango: [number, number] = [...get().rango]
      rango[k] = valor
      set({ rango })
    },

    setCampoOn: (campoOn) => set({ campoOn }),

    irASolucion: () => {
      const { camino, lam } = get()
      const p = pasoDeLam(camino, lam)
      if (!p?.ok) return false
      recalcular({ u4: [...p.u] }, false)
      return true
    },

    setPushoverOn: (pushoverOn) => set({ pushoverOn }),
    setPushoverComp: (pushoverComp) => set({ pushoverComp }),
    setEleSel: (eleSel) => set({ eleSel }),
    setVista: (vista) => set({ vista }),
    setPanelIzq: (panelIzq) => set({ panelIzq }),
    setDatosAbiertos: (datosAbiertos) => set({ datosAbiertos }),
    setBienvenida: (bienvenida) => {
      if (!bienvenida) {
        try {
          window.localStorage.setItem(CLAVE_BIENVENIDA, '1')
        } catch {
          // sin almacenamiento: se volverá a mostrar en la próxima visita
        }
      }
      set({ bienvenida })
    },
    marcarNudoTocado: () => {
      if (!get().nudoTocado) set({ nudoTocado: true })
    },
  }
})

// sincroniza la URL (como máximo cada 200 ms, para no saturar el historial al arrastrar)
let timer: ReturnType<typeof setTimeout> | undefined
useApp.subscribe((st) => {
  clearTimeout(timer)
  timer = setTimeout(() => escribirURL(st), 200)
})
