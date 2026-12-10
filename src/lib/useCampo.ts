// Datos del campo ‖R(ux, uy)‖ para la capa del plot (2 GDL): hooks sin componentes,
// separados de CampoCapa.tsx para que Fast Refresh funcione.
// Cada punto (ux, uy) del espacio de desplazamientos se dibuja donde quedaría el nudo 4:
//   posición = coord₄ + escala·u   → la caja del campo se mueve con la escala visual.
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { campoResidual } from '../engine/index.ts'
import type { CampoResidual, PasoNR } from '../engine/index.ts'
import { viridis } from './colormap.ts'
import { centroCampo, pasoDeLam, useApp } from '../store.ts'

type P = [number, number]
export const N_CAMPO = 41

export interface InfoCampo {
  activo: boolean
  centro: P
  rango: P
  /** caja en coordenadas del modelo: [x0, x1, y0, y1] */
  caja: [number, number, number, number]
  paso: PasoNR | undefined
  lam: number
}

/** datos del campo que no dependen de u₄ (no se recalculan al arrastrar) */
export function useInfoCampo(): InfoCampo {
  const s = useApp(
    useShallow((st) => ({
      ngdl: st.params.ngdl,
      campoOn: st.campoOn,
      camino: st.camino,
      lam: st.lam,
      rango: st.rango,
      escala: st.escala,
      modelo: st.modelo,
    })),
  )
  return useMemo(() => {
    const n4 = s.modelo.nodos[s.modelo.nodos.length - 1].coord
    const centro = centroCampo(s.camino, s.lam)
    const caja: InfoCampo['caja'] = [
      n4[0] + s.escala * (centro[0] - s.rango[0]),
      n4[0] + s.escala * (centro[0] + s.rango[0]),
      n4[1] + s.escala * (centro[1] - s.rango[1]),
      n4[1] + s.escala * (centro[1] + s.rango[1]),
    ]
    return {
      activo: s.ngdl === 2 && s.campoOn,
      centro,
      rango: s.rango,
      caja,
      paso: pasoDeLam(s.camino, s.lam),
      lam: s.lam,
    }
  }, [s.ngdl, s.campoOn, s.camino, s.lam, s.rango, s.escala, s.modelo])
}

export interface ImagenCampo {
  url: string
  zMin: number
  zMax: number
  /** piso del mapa log: 1e-3·max */
  piso: number
}

/** imagen (data URL) del campo ‖R‖: log10 con piso 1e-3·máx, fila superior = uy mayor */
export function imagenDeCampo(c: CampoResidual): ImagenCampo | null {
  const n = c.ux.length
  const todos = c.z.flat()
  const zMax = Math.max(...todos)
  const zMin = Math.min(...todos)
  const piso = Math.max(1e-3 * zMax, 1e-12)
  const l0 = Math.log10(piso)
  const l1 = Math.log10(Math.max(zMax, piso * 10))
  const lienzo = document.createElement('canvas')
  lienzo.width = n
  lienzo.height = n
  const ctx = lienzo.getContext('2d')
  if (!ctx) return null
  const img = ctx.createImageData(n, n)
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      const t = (Math.log10(Math.max(c.z[i][j], piso)) - l0) / (l1 - l0)
      const [r, g, b] = viridis(t)
      const k = 4 * ((n - 1 - i) * n + j)
      img.data[k] = r
      img.data[k + 1] = g
      img.data[k + 2] = b
      img.data[k + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return { url: lienzo.toDataURL(), zMin, zMax, piso }
}

/** campo ‖R‖ de la capa del plot principal (grilla N_CAMPO) */
export function useImagenCampo(info: InfoCampo): ImagenCampo | null {
  return useImagen(info.activo, info.lam, info.centro, info.rango, N_CAMPO)
}

/** campo ‖R‖ en una caja cualquiera (zoom del panel izquierdo) */
export function useImagen(
  activo: boolean,
  lam: number,
  centro: P,
  rango: P,
  n: number,
): ImagenCampo | null {
  const s = useApp(
    useShallow((st) => ({
      modelo: st.modelo,
      Fref: st.Fref,
      limitarFy: st.limitarFy,
      b: st.b,
    })),
  )
  return useMemo(() => {
    if (!activo) return null
    return imagenDeCampo(
      campoResidual(s.modelo, lam, s.Fref, centro, rango, n, s.limitarFy, s.b),
    )
  }, [activo, lam, centro, rango, n, s.modelo, s.Fref, s.limitarFy, s.b])
}
