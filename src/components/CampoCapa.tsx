// Capa del campo ‖R(ux, uy)‖ sobre el plot (2 GDL).
// Cada punto (ux, uy) del espacio de desplazamientos se dibuja donde quedaría el nudo 4:
//   posición = coord₄ + escala·u   → la caja del campo se mueve con la escala visual.
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { campoResidual } from '../engine/index.ts'
import type { CampoResidual, PasoNR } from '../engine/index.ts'
import { viridis } from '../lib/colormap.ts'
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

/** campo ‖R‖ en la grilla y su imagen (log10, piso 1e-3·max) */
export function useImagenCampo(info: InfoCampo): ImagenCampo | null {
  const s = useApp(
    useShallow((st) => ({
      modelo: st.modelo,
      Fref: st.Fref,
      limitarFy: st.limitarFy,
      b: st.b,
    })),
  )
  return useMemo(() => {
    if (!info.activo) return null
    const c: CampoResidual = campoResidual(
      s.modelo,
      info.lam,
      s.Fref,
      info.centro,
      info.rango,
      N_CAMPO,
      s.limitarFy,
      s.b,
    )
    const todos = c.z.flat()
    const zMax = Math.max(...todos)
    const zMin = Math.min(...todos)
    const piso = Math.max(1e-3 * zMax, 1e-12)
    const l0 = Math.log10(piso)
    const l1 = Math.log10(Math.max(zMax, piso * 10))
    const lienzo = document.createElement('canvas')
    lienzo.width = N_CAMPO
    lienzo.height = N_CAMPO
    const ctx = lienzo.getContext('2d')
    if (!ctx) return null
    const img = ctx.createImageData(N_CAMPO, N_CAMPO)
    for (let i = 0; i < N_CAMPO; i++) {
      for (let j = 0; j < N_CAMPO; j++) {
        const t = (Math.log10(Math.max(c.z[i][j], piso)) - l0) / (l1 - l0)
        const [r, g, b] = viridis(t)
        const k = 4 * ((N_CAMPO - 1 - i) * N_CAMPO + j) // fila superior = uy mayor
        img.data[k] = r
        img.data[k + 1] = g
        img.data[k + 2] = b
        img.data[k + 3] = 255
      }
    }
    ctx.putImageData(img, 0, 0)
    return { url: lienzo.toDataURL(), zMin, zMax, piso }
  }, [info.activo, info.lam, info.centro, info.rango, s.modelo, s.Fref, s.limitarFy, s.b])
}

/** imagen del campo + caja + camino de iteraciones + ★ (dentro del <svg>) */
export function CampoSVG({
  info,
  imagen,
  coord4,
  escala,
  k,
}: {
  info: InfoCampo
  imagen: ImagenCampo
  coord4: P
  escala: number
  k: number
}) {
  const [x0, x1, y0, y1] = info.caja
  // medio píxel de grilla a cada lado: los puntos de la grilla quedan en el centro de cada celda
  const hx = (x1 - x0) / (N_CAMPO - 1) / 2
  const hy = (y1 - y0) / (N_CAMPO - 1) / 2
  const aPlot = (u: number[]): P => [coord4[0] + escala * u[0], coord4[1] + escala * u[1]]
  const iters = info.paso?.iters.map(aPlot) ?? []
  const estrella = info.paso?.ok ? aPlot(info.paso.u) : null

  return (
    <g pointerEvents="none">
      <image
        href={imagen.url}
        x={x0 - hx}
        y={-(y1 + hy)}
        width={x1 - x0 + 2 * hx}
        height={y1 - y0 + 2 * hy}
        preserveAspectRatio="none"
        opacity={0.55}
      />
      <rect
        x={x0}
        y={-y1}
        width={x1 - x0}
        height={y1 - y0}
        fill="none"
        stroke="#7c3aed"
        strokeOpacity={0.6}
        strokeDasharray="4 3"
        vectorEffect="non-scaling-stroke"
      />
      {/* iteraciones de Newton del paso λ: u₀ → u₁ → … */}
      {iters.length > 1 && (
        <polyline
          points={iters.map(([x, y]) => `${x},${-y}`).join(' ')}
          fill="none"
          stroke="white"
          strokeWidth={1.5}
          strokeDasharray="3 2"
          vectorEffect="non-scaling-stroke"
        />
      )}
      {iters.map(([x, y], i) => (
        <circle
          key={i}
          cx={x}
          cy={-y}
          r={1.1 * k}
          fill={i === 0 ? '#e2e8f0' : 'white'}
          stroke="#071b2b"
          strokeWidth={0.8}
          vectorEffect="non-scaling-stroke"
        />
      ))}
      {estrella && <Estrella p={estrella} r={3 * k} />}
    </g>
  )
}

function Estrella({ p, r }: { p: P; r: number }) {
  const v: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : 0.45 * r
    v.push(`${p[0] + rr * Math.cos(a)},${-p[1] + rr * Math.sin(a)}`)
  }
  return (
    <polygon
      points={v.join(' ')}
      fill="#facc15"
      stroke="#071b2b"
      strokeWidth={1}
      vectorEffect="non-scaling-stroke"
    />
  )
}
