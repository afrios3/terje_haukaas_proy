// Capa del campo ‖R(ux, uy)‖ sobre el plot (2 GDL): imagen, caja, iteraciones y ★.
// Los datos vienen de lib/useCampo.ts.
import { N_CAMPO } from '../lib/useCampo.ts'
import type { ImagenCampo, InfoCampo } from '../lib/useCampo.ts'

type P = [number, number]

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
