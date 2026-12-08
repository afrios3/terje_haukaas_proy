// Fase 3: resumen numérico. En la fase 4 se reemplaza por el plot SVG interactivo.
import { useShallow } from 'zustand/react/shallow'
import { colorSigno, fmt } from '../lib/format.ts'
import { useApp } from '../store.ts'
import { Card } from './ui.tsx'

export function StructurePanel() {
  const { estado, u4 } = useApp(useShallow((s) => ({ estado: s.estado, u4: s.u4 })))
  const n3 = estado.ngdl === 3
  const fuerzas = [
    { k: 'Fx', v: estado.Ff[0], u: 'T' },
    { k: 'Fy', v: estado.Ff[1], u: 'T' },
    ...(n3 ? [{ k: 'M', v: estado.Ff[2], u: 'T·cm' }] : []),
  ]

  return (
    <Card title="Estructura" className="flex min-h-[420px] flex-col">
      <div className="grid flex-1 place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-400">
        Plot interactivo (fase 4): arrastrar el nudo 4, deformada y fuerzas.
      </div>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <p className="mb-1 text-xs text-slate-500">Fuerza resistente en nudo 4</p>
          <div className="flex flex-wrap gap-2">
            {fuerzas.map((f) => (
              <span key={f.k} className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-sm">
                {f.k} = <b className={colorSigno(f.v)}>{fmt(f.v, 2)}</b> {f.u}
              </span>
            ))}
          </div>
          <p className="mt-2 font-mono text-xs text-slate-500">
            u₄ = [{u4.map((v, k) => fmt(v, k === 2 ? 5 : 4)).join(', ')}]
          </p>
        </div>
        <div>
          <p className="mb-1 text-xs text-slate-500">Fuerza axial por barra</p>
          <ul className="flex flex-col gap-1">
            {estado.elementos.map((e, k) => (
              <li key={k} className="flex items-center justify-between font-mono text-sm">
                <span className="text-slate-500">E{k + 1}</span>
                <span className={colorSigno(e.qb[0])}>N = {fmt(e.qb[0], 2)} T</span>
                {e.fluye ? (
                  <span className="rounded bg-amber-100 px-1.5 text-xs text-amber-700">fluye</span>
                ) : (
                  <span className="w-10" />
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  )
}
