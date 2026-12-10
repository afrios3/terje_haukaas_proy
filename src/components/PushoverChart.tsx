// Gráfico fuerza–desplazamiento (pushover) en SVG.
// Curva, punto del estado actual (●), primera fluencia de cada barra (×) y lectura al pasar el ratón.

import { useState } from 'react'
import type { PointerEvent as RPointerEvent } from 'react'
import { etiquetaTick, ticks } from '../lib/ejes.ts'
import { COLORES_FLUENCIA, fmt } from '../lib/format.ts'

const W = 320
const H = 220
const M = { l: 48, r: 10, t: 10, b: 32 }

export function PushoverChart({
  u,
  F,
  primera,
  etiquetaU,
  etiquetaF,
}: {
  u: number[]
  F: number[]
  primera: Map<number, [number, number]>
  etiquetaU: string
  etiquetaF: string
}) {
  const [hover, setHover] = useState<number | null>(null)

  const tx = ticks(Math.min(0, ...u), Math.max(0, ...u))
  const ty = ticks(Math.min(0, ...F), Math.max(0, ...F))
  const [x0, x1] = [tx[0], tx[tx.length - 1]]
  const [y0, y1] = [ty[0], ty[ty.length - 1]]
  const sx = (v: number) => M.l + ((v - x0) / (x1 - x0)) * (W - M.l - M.r)
  const sy = (v: number) => H - M.b - ((v - y0) / (y1 - y0)) * (H - M.t - M.b)

  const linea = u.map((v, k) => `${sx(v)},${sy(F[k])}`).join(' ')
  const ultimo = u.length - 1

  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const ctm = e.currentTarget.getScreenCTM()
    if (!ctm || u.length === 0) return
    const px = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse()).x
    let mejor = 0
    let dist = Infinity
    u.forEach((v, k) => {
      const dd = Math.abs(sx(v) - px)
      if (dd < dist) {
        dist = dd
        mejor = k
      }
    })
    setHover(mejor)
  }

  const h = hover !== null && hover <= ultimo ? hover : null

  return (
    <svg
      viewBox={`0 0 ${W} ${H}`}
      className="w-full select-none"
      onPointerMove={onMove}
      onPointerLeave={() => setHover(null)}
    >
      {/* grilla y ejes */}
      {tx.map((v) => (
        <g key={`x${v}`}>
          <line x1={sx(v)} y1={M.t} x2={sx(v)} y2={H - M.b} stroke={v === 0 ? '#94a3b8' : '#e2e8f0'} />
          <text x={sx(v)} y={H - M.b + 12} fontSize={9} textAnchor="middle" fill="#64748b">
            {etiquetaTick(v, tx)}
          </text>
        </g>
      ))}
      {ty.map((v) => (
        <g key={`y${v}`}>
          <line x1={M.l} y1={sy(v)} x2={W - M.r} y2={sy(v)} stroke={v === 0 ? '#94a3b8' : '#e2e8f0'} />
          <text x={M.l - 4} y={sy(v) + 3} fontSize={9} textAnchor="end" fill="#64748b">
            {etiquetaTick(v, ty)}
          </text>
        </g>
      ))}
      <text x={(M.l + W - M.r) / 2} y={H - 4} fontSize={10} textAnchor="middle" fill="#334155">
        {etiquetaU}
      </text>
      <text
        transform={`translate(11 ${(M.t + H - M.b) / 2}) rotate(-90)`}
        fontSize={10}
        textAnchor="middle"
        fill="#334155"
      >
        {etiquetaF}
      </text>

      {/* curva */}
      <polyline points={linea} fill="none" stroke="#7c3aed" strokeWidth={2} strokeLinejoin="round" />

      {/* primera fluencia por barra */}
      {[...primera.entries()].map(([k, [pu, pf]]) => {
        const cx = sx(pu)
        const cy = sy(pf)
        const s = 4.5
        return (
          <g key={`f${k}`} stroke={COLORES_FLUENCIA[k]} strokeWidth={2.2}>
            <line x1={cx - s} y1={cy - s} x2={cx + s} y2={cy + s} />
            <line x1={cx - s} y1={cy + s} x2={cx + s} y2={cy - s} />
          </g>
        )
      })}

      {/* estado actual */}
      {ultimo >= 0 && (
        <circle cx={sx(u[ultimo])} cy={sy(F[ultimo])} r={4.5} fill="#f97316" stroke="#071b2b" strokeWidth={1.2} />
      )}

      {/* lectura */}
      {h !== null && (
        <g pointerEvents="none">
          <line x1={sx(u[h])} y1={M.t} x2={sx(u[h])} y2={H - M.b} stroke="#7c3aed" strokeDasharray="3 3" />
          <circle cx={sx(u[h])} cy={sy(F[h])} r={3} fill="#7c3aed" />
          <g transform={`translate(${Math.min(sx(u[h]) + 6, W - M.r - 98)} ${M.t + 4})`}>
            <rect width={96} height={28} rx={4} fill="white" stroke="#e2e8f0" />
            <text x={6} y={12} fontSize={9} fill="#334155" className="font-mono">
              u = {fmt(u[h], 4)}
            </text>
            <text x={6} y={23} fontSize={9} fill="#334155" className="font-mono">
              F = {fmt(F[h], 2)}
            </text>
          </g>
        </g>
      )}
    </svg>
  )
}
