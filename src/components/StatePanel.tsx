// Panel derecho: pestaña "Tabla" (funcional) y "Diagramas" (fase 5).
import { useShallow } from 'zustand/react/shallow'
import type { Estado, NGdl } from '../engine/index.ts'
import { colorSigno, fmt } from '../lib/format.ts'
import { useApp } from '../store.ts'
import { Card, Segmented } from './ui.tsx'

function etiquetas(ngdl: NGdl) {
  return ngdl === 2
    ? { bu: ['Δ'], bf: ['N'], l: ['u_i', 'u_j'], g: ['X_i', 'Y_i', 'X_j', 'Y_j'], nudo: ['X', 'Y'] }
    : {
        bu: ['Δ', 'θ_i', 'θ_j'],
        bf: ['N', 'M_i', 'M_j'],
        l: ['u_i', 'v_i', 'θ_i', 'u_j', 'v_j', 'θ_j'],
        g: ['X_i', 'Y_i', 'θ_i', 'X_j', 'Y_j', 'θ_j'],
        nudo: ['X', 'Y', 'θ'],
      }
}

function Bloque({
  titulo,
  formula,
  filas,
}: {
  titulo: string
  formula: string
  filas: { gdl: string; u: number; f: number; fijo?: boolean }[]
}) {
  return (
    <div>
      <p className="mb-1 flex items-baseline justify-between">
        <span className="text-xs font-semibold tracking-wide text-navy">{titulo}</span>
        <span className="font-mono text-[11px] text-slate-400">{formula}</span>
      </p>
      <table className="w-full font-mono text-xs">
        <thead className="text-slate-400">
          <tr>
            <th className="py-0.5 text-left font-normal">gdl</th>
            <th className="text-right font-normal">u [cm|rad]</th>
            <th className="text-right font-normal">F [T|T·cm]</th>
          </tr>
        </thead>
        <tbody>
          {filas.map((r, k) => (
            <tr key={k} className="border-t border-slate-100">
              <td className="py-0.5 text-slate-600">
                {r.gdl}
                {r.fijo && <span className="ml-1 text-[10px] text-slate-400">fijo</span>}
              </td>
              <td className="text-right">{fmt(r.u, 5)}</td>
              <td className={`text-right ${colorSigno(r.f)}`}>{fmt(r.f, 3)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function Tabla({ estado, k }: { estado: Estado; k: number }) {
  const e = estado.elementos[k]
  const et = etiquetas(estado.ngdl)
  const nudos = [1, 2, 3, 4]
  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-slate-500">
        Elemento {k + 1}: nudo {e.ele.nodeI.name} → nudo {e.ele.nodeJ.name} · L ={' '}
        {fmt(e.ele.length, 2)} cm · θ = {fmt(e.ele.thetaDegrees, 2)}°
      </p>
      <Bloque
        titulo="BÁSICO"
        formula="ub = Tbl·ul · qb = kb·ub"
        filas={et.bu.map((g, i) => ({ gdl: `${g} / ${et.bf[i]}`, u: e.ub[i], f: e.qb[i] }))}
      />
      <Bloque
        titulo="LOCAL"
        formula="ul = Tlg·ug · pl = Tblᵀ·qb"
        filas={et.l.map((g, i) => ({ gdl: g, u: e.ul[i], f: e.pl[i] }))}
      />
      <Bloque
        titulo="GLOBAL"
        formula="ug = Tga·ua · Fg = Tlgᵀ·pl"
        filas={et.g.map((g, i) => ({ gdl: g, u: e.ug[i], f: e.fg[i] }))}
      />
      <Bloque
        titulo="ALL"
        formula="Fa = Σ Tgaᵀ·Fg (arreglo ID)"
        filas={nudos.flatMap((n) =>
          et.nudo.map((g, j) => {
            const d = (n - 1) * estado.ngdl + j
            return {
              gdl: `${d + 1} N${n}-${g}`,
              u: estado.ua[d],
              f: estado.Fa[d],
              fijo: !estado.libres.includes(d),
            }
          }),
        )}
      />
      <Bloque
        titulo="FINAL"
        formula="Ff = Tafᵀ·Fa"
        filas={estado.libres.map((_, j) => ({
          gdl: `${j + 1} N4-${et.nudo[j]}`,
          u: estado.uf[j],
          f: estado.Ff[j],
        }))}
      />
    </div>
  )
}

export function StatePanel() {
  const s = useApp(
    useShallow((st) => ({
      estado: st.estado,
      eleSel: st.eleSel,
      vista: st.vista,
      setEleSel: st.setEleSel,
      setVista: st.setVista,
    })),
  )
  return (
    <Card title="Estados">
      <div className="mb-4 flex flex-col gap-2">
        <Segmented
          options={[0, 1, 2].map((k) => ({ value: k, label: `Elemento ${k + 1}` }))}
          value={s.eleSel}
          onChange={s.setEleSel}
        />
        <Segmented
          options={[
            { value: 'tabla' as const, label: 'Tabla' },
            { value: 'diagramas' as const, label: 'Diagramas' },
          ]}
          value={s.vista}
          onChange={s.setVista}
        />
      </div>
      {s.vista === 'tabla' ? (
        <Tabla estado={s.estado} k={s.eleSel} />
      ) : (
        <div className="grid h-64 place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-sm text-slate-400">
          Diagramas Basic / Local / Global / All / Final (fase 5)
        </div>
      )}
    </Card>
  )
}
