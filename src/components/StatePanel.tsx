// Panel derecho: pestañas "Tabla" y "Diagramas".
import { useShallow } from 'zustand/react/shallow'
import type { Estado, NGdl } from '../engine/index.ts'
import { colorSigno, fmt } from '../lib/format.ts'
import { useApp } from '../store.ts'
import { BackbonesView } from './BackbonesView.tsx'
import { DofDiagrams } from './DofDiagrams.tsx'
import { NewtonPasos } from './NewtonPasos.tsx'
import { componerSVG, csv, descargar, descargarPNG, descargarSVG } from '../lib/exportar.ts'
import { Card, MiniButton, Segmented } from './ui.tsx'
import { AyudaEstados } from './TextosAyuda.tsx'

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
      modelo: st.modelo,
      eleSel: st.eleSel,
      vista: st.vista,
      setEleSel: st.setEleSel,
      setVista: st.setVista,
    })),
  )
  const exportarCSV = () => {
    const est = s.estado
    const e = est.elementos[s.eleSel]
    const et = etiquetas(est.ngdl)
    const filas: (string | number)[][] = [['bloque', 'gdl', 'u [cm|rad]', 'F [T|T·cm]']]
    et.bu.forEach((g, i) => filas.push([`BASICO E${s.eleSel + 1}`, `${g}/${et.bf[i]}`, e.ub[i], e.qb[i]]))
    et.l.forEach((g, i) => filas.push([`LOCAL E${s.eleSel + 1}`, g, e.ul[i], e.pl[i]]))
    et.g.forEach((g, i) => filas.push([`GLOBAL E${s.eleSel + 1}`, g, e.ug[i], e.fg[i]]))
    est.ua.forEach((u, d) =>
      filas.push(['ALL', `${d + 1} N${Math.floor(d / est.ngdl) + 1}-${et.nudo[d % est.ngdl]}`, u, est.Fa[d]]),
    )
    est.libres.forEach((_, j) => filas.push(['FINAL', `${j + 1} N4-${et.nudo[j]}`, est.uf[j], est.Ff[j]]))
    descargar(`estados_E${s.eleSel + 1}.csv`, csv(filas), 'text/csv')
  }

  const exportarDiagramas = (tipo: 'svg' | 'png') => {
    const cont = document.querySelector<HTMLElement>('[data-diagramas]')
    if (!cont) return
    const datos = componerSVG(cont)
    if (tipo === 'svg') descargarSVG(`diagramas_E${s.eleSel + 1}.svg`, datos)
    else descargarPNG(`diagramas_E${s.eleSel + 1}.png`, datos)
  }

  return (
    <Card
      title="Estados"
      ayuda={<AyudaEstados />}
      right={
        <div className="flex gap-1.5">
          <MiniButton onClick={exportarCSV} title="Valores de los 5 estados (CSV)">
            CSV
          </MiniButton>
          {s.vista === 'diagramas' && (
            <>
              <MiniButton onClick={() => exportarDiagramas('svg')} title="Diagramas como SVG">
                SVG
              </MiniButton>
              <MiniButton onClick={() => exportarDiagramas('png')} title="Diagramas como PNG">
                PNG
              </MiniButton>
            </>
          )}
        </div>
      }
    >
      <div className="mb-3 flex flex-col gap-2">
        <Segmented
          options={[0, 1, 2].map((k) => ({ value: k, label: `Elemento ${k + 1}` }))}
          value={s.eleSel}
          onChange={s.setEleSel}
        />
        <Segmented
          options={[
            { value: 'tabla' as const, label: 'Tabla' },
            { value: 'diagramas' as const, label: 'Diagramas' },
            { value: 'backbones' as const, label: 'Backbones' },
            { value: 'newton' as const, label: 'Newton' },
          ]}
          value={s.vista}
          onChange={s.setVista}
        />
      </div>
      {s.vista === 'tabla' && <Tabla estado={s.estado} k={s.eleSel} />}
      {s.vista === 'diagramas' && <DofDiagrams modelo={s.modelo} estado={s.estado} k={s.eleSel} />}
      {s.vista === 'backbones' && <BackbonesView />}
      {s.vista === 'newton' && <NewtonPasos />}
    </Card>
  )
}
