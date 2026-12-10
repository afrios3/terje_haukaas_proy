// Panel izquierdo, pestaña "Newton": convergencia ‖R‖ por iteración y tabla de pasos λ.
import type { ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import type { PasoNR } from '../engine/index.ts'
import { csv, descargar } from '../lib/exportar.ts'
import { fmt } from '../lib/format.ts'
import { useApp } from '../store.ts'
import { Card, MiniButton } from './ui.tsx'

const W = 320
const H = 200
const M = { l: 44, r: 10, t: 10, b: 30 }

/**
 * ‖R‖ (escala log) en cada iterado de todos los pasos, uno a continuación de otro.
 * El paso λ seleccionado va en morado; la línea discontinua es TOL.
 */
function ConvergenciaChart({ camino, lam, tol }: { camino: PasoNR[]; lam: number; tol: number }) {
  const puntos: { x: number; y: number; paso: number }[] = []
  camino.forEach((p, i) => p.normas.forEach((n) => puntos.push({ x: puntos.length, y: n, paso: i })))
  if (puntos.length === 0) return null
  const piso = Math.min(tol, 1e-12) / 10
  const ly = (v: number) => Math.log10(Math.max(v, piso))
  const yMin = Math.floor(Math.min(ly(tol) - 1, ...puntos.map((p) => ly(p.y))))
  const yMax = Math.ceil(Math.max(ly(tol) + 1, ...puntos.map((p) => ly(p.y))))
  const xMax = Math.max(1, puntos.length - 1)
  const sx = (x: number) => M.l + (x / xMax) * (W - M.l - M.r)
  const sy = (v: number) => H - M.b - ((ly(v) - yMin) / (yMax - yMin)) * (H - M.t - M.b)
  const pasoY = Math.max(1, Math.ceil((yMax - yMin) / 6))
  const decadas: number[] = []
  for (let e = yMin; e <= yMax; e += pasoY) decadas.push(e)
  const sel = camino.findIndex((p) => Math.abs(p.lam - lam) < 1e-9)

  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full select-none">
      {decadas.map((e) => (
        <g key={e}>
          <line x1={M.l} x2={W - M.r} y1={sy(10 ** e)} y2={sy(10 ** e)} stroke="#e2e8f0" />
          <text x={M.l - 4} y={sy(10 ** e) + 3} fontSize={9} textAnchor="end" fill="#64748b">
            1e{e}
          </text>
        </g>
      ))}
      {/* inicio de cada paso */}
      {camino.map((_, i) => {
        const x0 = puntos.findIndex((q) => q.paso === i)
        return (
          <line
            key={`s${i}`}
            x1={sx(x0)}
            x2={sx(x0)}
            y1={M.t}
            y2={H - M.b}
            stroke={i === sel ? '#c4b5fd' : '#f1f5f9'}
          />
        )
      })}
      <line
        x1={M.l}
        x2={W - M.r}
        y1={sy(tol)}
        y2={sy(tol)}
        stroke="#16a34a"
        strokeDasharray="4 3"
      />
      <text x={W - M.r - 2} y={sy(tol) - 3} fontSize={9} textAnchor="end" fill="#16a34a">
        TOL
      </text>
      {camino.map((_, i) => {
        const ps = puntos.filter((q) => q.paso === i)
        return (
          <polyline
            key={`p${i}`}
            points={ps.map((q) => `${sx(q.x)},${sy(q.y)}`).join(' ')}
            fill="none"
            stroke={i === sel ? '#7c3aed' : '#94a3b8'}
            strokeWidth={i === sel ? 2 : 1.2}
          />
        )
      })}
      {puntos.map((q) => (
        <circle
          key={q.x}
          cx={sx(q.x)}
          cy={sy(q.y)}
          r={q.paso === sel ? 2.6 : 1.6}
          fill={q.y < tol ? '#16a34a' : q.paso === sel ? '#7c3aed' : '#94a3b8'}
        />
      ))}
      <text x={(M.l + W - M.r) / 2} y={H - 6} fontSize={10} textAnchor="middle" fill="#334155">
        iteración acumulada (pasos λ consecutivos)
      </text>
      <text
        transform={`translate(11 ${(M.t + H - M.b) / 2}) rotate(-90)`}
        fontSize={10}
        textAnchor="middle"
        fill="#334155"
      >
        ‖R‖ [T]
      </text>
    </svg>
  )
}

export function NewtonDetalle({ tabs }: { tabs?: ReactNode }) {
  const s = useApp(
    useShallow((st) => ({
      ngdl: st.params.ngdl,
      camino: st.camino,
      lam: st.lam,
      tol: st.tol,
      metodo: st.metodo,
      setLam: st.setLam,
    })),
  )

  const exportar = () =>
    descargar(
      'camino_newton.csv',
      csv([
        ['lambda', 'iteraciones', 'ux [cm]', 'uy [cm]', '||R|| final [T]', 'converge'],
        ...s.camino.map((p) => [
          p.lam,
          p.iters.length - 1,
          p.u[0],
          p.u[1],
          p.normas.at(-1) ?? NaN,
          p.ok ? 'si' : `no (${p.motivo})`,
        ]),
      ]),
      'text/csv',
    )

  return (
    <Card
      title="Newton-Raphson"
      right={
        s.camino.length > 0 ? (
          <MiniButton onClick={exportar} title="Camino de equilibrio (CSV)">
            CSV
          </MiniButton>
        ) : undefined
      }
    >
      {tabs}
      {s.ngdl !== 2 ? (
        <p className="text-sm text-slate-500">Disponible en 2 GDL.</p>
      ) : (
        <div className="flex flex-col gap-2">
          <ConvergenciaChart camino={s.camino} lam={s.lam} tol={s.tol} />
          <p className="text-xs text-slate-500">
            {s.metodo === 'tangente'
              ? 'K_t: convergencia cuadrática, pocas iteraciones por paso.'
              : 'K₀ (NR modificado): convergencia lineal, muchas iteraciones.'}{' '}
            Clic en una fila para elegir λ.
          </p>
          <div className="max-h-72 overflow-y-auto rounded-lg border border-slate-100">
            <table className="w-full font-mono text-xs">
              <thead className="sticky top-0 bg-slate-50 text-slate-500">
                <tr>
                  <th className="px-1.5 py-1 text-left font-normal">λ</th>
                  <th className="text-right font-normal">it</th>
                  <th className="text-right font-normal">ux</th>
                  <th className="text-right font-normal">uy</th>
                  <th className="pr-1.5 text-right font-normal">‖R‖</th>
                </tr>
              </thead>
              <tbody>
                {s.camino.map((p) => {
                  const sel = Math.abs(p.lam - s.lam) < 1e-9
                  return (
                    <tr
                      key={p.lam}
                      onClick={() => s.setLam(p.lam)}
                      className={`cursor-pointer border-t border-slate-100 ${
                        sel ? 'bg-violet-50 text-violet-800' : 'hover:bg-slate-50'
                      } ${p.ok ? '' : 'text-amber-700'}`}
                    >
                      <td className="px-1.5 py-0.5">{p.lam.toFixed(3)}</td>
                      <td className="text-right">{p.iters.length - 1}</td>
                      <td className="text-right">{fmt(p.u[0], 4)}</td>
                      <td className="text-right">{fmt(p.u[1], 4)}</td>
                      <td className="pr-1.5 text-right">
                        {p.ok ? (p.normas.at(-1) ?? 0).toExponential(1) : p.motivo}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Card>
  )
}
