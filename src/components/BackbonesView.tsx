// Panel derecho, vista "Backbones": N(ub) de cada barra con el punto actual (●)
// y los estados del camino de Newton (color = λ, ◯ = λ seleccionado).
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { bEfectivo, calcularEstados, kAxial } from '../engine/index.ts'
import type { Element } from '../engine/index.ts'
import { viridis } from '../lib/colormap.ts'
import { etiquetaTick, ticks } from '../lib/ejes.ts'
import { fmt } from '../lib/format.ts'
import { useApp } from '../store.ts'

const W = 320
const H = 165
const M = { l: 44, r: 10, t: 8, b: 28 }

type Pt = { u: number; N: number; lam?: number }

function curvaBackbone(ele: Element, uMax: number, bEf: number): Pt[] {
  const uy = (ele.fy * ele.A) / kAxial(ele)
  const xs = [-uMax, -uy, 0, uy, uMax].filter((x, i, a) => i === 0 || x > a[i - 1])
  return xs.map((u) => {
    const ub = new Array<number>(ele.ngdl === 2 ? 1 : 3).fill(0)
    ub[0] = u
    return { u, N: ele.getBForce(ub, bEf)[0] }
  })
}

function GraficoBackbone({
  ele,
  k,
  actual,
  camino,
  lamSel,
  bEf,
  sel,
  fluye,
}: {
  ele: Element
  k: number
  actual: Pt
  camino: Pt[]
  lamSel: number
  bEf: number
  sel: boolean
  fluye: boolean
}) {
  const kAx = kAxial(ele)
  const Ny = ele.fy * ele.A
  const uy = Ny / kAx
  const uMax = Math.max(2.5 * uy, 1.15 * Math.max(Math.abs(actual.u), ...camino.map((p) => Math.abs(p.u))))
  const curva = curvaBackbone(ele, uMax, bEf)
  const tx = ticks(-uMax, uMax)
  const Ns = [...curva, actual, ...camino].map((p) => p.N)
  const ty = ticks(Math.min(-Ny, ...Ns), Math.max(Ny, ...Ns), 4)
  const [x0, x1] = [tx[0], tx[tx.length - 1]]
  const [y0, y1] = [ty[0], ty[ty.length - 1]]
  const sx = (v: number) => M.l + ((v - x0) / (x1 - x0)) * (W - M.l - M.r)
  const sy = (v: number) => H - M.b - ((v - y0) / (y1 - y0)) * (H - M.t - M.b)
  const pSel = camino.find((p) => p.lam !== undefined && Math.abs(p.lam - lamSel) < 1e-9)

  return (
    <div className={`rounded-xl border p-2 ${sel ? 'border-violet-300 bg-violet-50/30' : 'border-slate-100'}`}>
      <p className="flex items-baseline justify-between text-xs">
        <span className="font-semibold text-navy">
          E{k + 1}{' '}
          <span className={fluye ? 'text-amber-700' : 'text-slate-400'}>{fluye ? 'fluye' : 'elástico'}</span>
        </span>
        <span className="font-mono text-[11px] text-slate-500">
          k = {fmt(kAx, 2)} · Ny = {fmt(Ny, 2)} · uy = {fmt(uy, 4)}
        </span>
      </p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none">
        {tx.map((v) => (
          <g key={`x${v}`}>
            <line x1={sx(v)} x2={sx(v)} y1={M.t} y2={H - M.b} stroke={Math.abs(v) < 1e-12 ? '#94a3b8' : '#f1f5f9'} />
            <text x={sx(v)} y={H - M.b + 11} fontSize={9} textAnchor="middle" fill="#64748b">
              {etiquetaTick(v, tx)}
            </text>
          </g>
        ))}
        {ty.map((v) => (
          <g key={`y${v}`}>
            <line x1={M.l} x2={W - M.r} y1={sy(v)} y2={sy(v)} stroke={Math.abs(v) < 1e-12 ? '#94a3b8' : '#f1f5f9'} />
            <text x={M.l - 4} y={sy(v) + 3} fontSize={9} textAnchor="end" fill="#64748b">
              {etiquetaTick(v, ty)}
            </text>
          </g>
        ))}
        {[Ny, -Ny].map((n) => (
          <line key={n} x1={M.l} x2={W - M.r} y1={sy(n)} y2={sy(n)} stroke="#f59e0b" strokeDasharray="4 3" />
        ))}
        <polyline
          points={curva.map((p) => `${sx(p.u)},${sy(p.N)}`).join(' ')}
          fill="none"
          stroke="#071b2b"
          strokeWidth={2}
        />
        {camino.length > 1 && (
          <polyline
            points={camino.map((p) => `${sx(p.u)},${sy(p.N)}`).join(' ')}
            fill="none"
            stroke="#a78bfa"
            strokeWidth={1}
          />
        )}
        {camino.map((p, i) => {
          const [r, g, b] = viridis(p.lam ?? 0)
          return <circle key={i} cx={sx(p.u)} cy={sy(p.N)} r={2.6} fill={`rgb(${r},${g},${b})`} />
        })}
        {pSel && <circle cx={sx(pSel.u)} cy={sy(pSel.N)} r={5.5} fill="none" stroke="#7c3aed" strokeWidth={1.8} />}
        <circle cx={sx(actual.u)} cy={sy(actual.N)} r={4.2} fill="#f97316" stroke="#071b2b" strokeWidth={1.2} />
        <text x={(M.l + W - M.r) / 2} y={H - 4} fontSize={10} textAnchor="middle" fill="#334155">
          ub = Δ [cm]
        </text>
        <text transform={`translate(11 ${(M.t + H - M.b) / 2}) rotate(-90)`} fontSize={10} textAnchor="middle" fill="#334155">
          N [T]
        </text>
      </svg>
    </div>
  )
}

export function BackbonesView() {
  const s = useApp(
    useShallow((st) => ({
      modelo: st.modelo,
      estado: st.estado,
      camino: st.camino,
      lam: st.lam,
      limitarFy: st.limitarFy,
      b: st.b,
      eleSel: st.eleSel,
    })),
  )
  const bEf = bEfectivo(s.b, s.limitarFy)

  // estados de cada barra en los pasos convergidos del camino de Newton
  const caminoBarras = useMemo(() => {
    const porBarra: Pt[][] = s.modelo.elementos.map(() => [])
    for (const p of s.camino) {
      if (!p.ok) continue
      const est = calcularEstados(s.modelo, p.u, s.limitarFy, s.b)
      est.elementos.forEach((e, k) => porBarra[k].push({ u: e.ub[0], N: e.qb[0], lam: p.lam }))
    }
    return porBarra
  }, [s.modelo, s.camino, s.limitarFy, s.b])

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-slate-500">
        Backbone {s.limitarFy ? `bilineal · b = ${s.b}` : 'desactivada (elástica)'} ·{' '}
        <span className="text-orange-500">●</span> estado actual ·{' '}
        {s.camino.length > 0 ? (
          <>
            puntos: camino de Newton (color = λ) · <span className="text-violet-600">◯</span> λ ={' '}
            {s.lam.toFixed(3)}
          </>
        ) : (
          'camino de Newton solo en 2 GDL'
        )}
      </p>
      {s.modelo.elementos.map((ele, k) => {
        const e = s.estado.elementos[k]
        return (
          <GraficoBackbone
            key={k}
            ele={ele}
            k={k}
            actual={{ u: e.ub[0], N: e.qb[0] }}
            camino={caminoBarras[k]}
            lamSel={s.lam}
            bEf={bEf}
            sel={k === s.eleSel}
            fluye={e.fluye}
          />
        )
      })}
    </div>
  )
}
