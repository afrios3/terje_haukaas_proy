// Estado global de la aplicación (Zustand).
// El modelo y los estados se recalculan dentro de las acciones, así todos los
// componentes leen el mismo resultado sin volver a calcularlo.

import { create } from 'zustand'
import { calcularEstados, construirModelo } from './engine/index.ts'
import type { Estado, Modelo, ModelParams, NGdl } from './engine/index.ts'
import { escribirURL, leerURL } from './lib/url.ts'

export type Vista = 'tabla' | 'diagramas'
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

interface AppState {
  params: ModelParams
  escala: number // amplificación visual de los desplazamientos
  u4: number[] // [ux, uy] o [ux, uy, θ] del nudo 4
  limitarFy: boolean
  pushoverOn: boolean
  pushoverComp: 0 | 1 | 2 // 0 ux, 1 uy, 2 θ
  eleSel: number // 0..2
  vista: Vista

  modelo: Modelo
  estado: Estado

  setParam: (clave: ParamNumerico, valor: number) => void
  setNgdl: (ngdl: NGdl) => void
  setEscala: (escala: number) => void
  setU4: (u4: number[]) => void
  setU4Comp: (k: number, valor: number) => void
  resetU4: () => void
  setLimitarFy: (on: boolean) => void
  setPushoverOn: (on: boolean) => void
  setPushoverComp: (comp: 0 | 1 | 2) => void
  setEleSel: (k: number) => void
  setVista: (v: Vista) => void
}

const ceros = (ngdl: NGdl) => new Array<number>(ngdl).fill(0)

// estado inicial: valores por defecto, reemplazados por los de la URL si existen
const INICIAL = leerURL({
  params: DEFAULT_PARAMS,
  escala: 20,
  u4: ceros(DEFAULT_PARAMS.ngdl),
  limitarFy: true,
  pushoverOn: true,
  pushoverComp: 1,
  eleSel: 0,
  vista: 'tabla',
})

export const useApp = create<AppState>()((set, get) => {
  const modelo0 = construirModelo(INICIAL.params)

  /** recalcula modelo (si cambian parámetros) y estado */
  const recalcular = (cambios: Partial<AppState>, reconstruir: boolean) => {
    const s = { ...get(), ...cambios }
    const modelo = reconstruir ? construirModelo(s.params) : s.modelo
    const estado = calcularEstados(modelo, s.u4, s.limitarFy)
    set({ ...cambios, modelo, estado })
  }

  return {
    ...INICIAL,
    modelo: modelo0,
    estado: calcularEstados(modelo0, INICIAL.u4, INICIAL.limitarFy),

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

    setLimitarFy: (limitarFy) => recalcular({ limitarFy }, false),

    setPushoverOn: (pushoverOn) => set({ pushoverOn }),
    setPushoverComp: (pushoverComp) => set({ pushoverComp }),
    setEleSel: (eleSel) => set({ eleSel }),
    setVista: (vista) => set({ vista }),
  }
})

// sincroniza la URL (como máximo cada 200 ms, para no saturar el historial al arrastrar)
let timer: ReturnType<typeof setTimeout> | undefined
useApp.subscribe((st) => {
  clearTimeout(timer)
  timer = setTimeout(() => escribirURL(st), 200)
})
