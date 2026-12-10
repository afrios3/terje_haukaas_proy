// Plot interactivo + resumen numérico (Ff, u4, N por barra).
import { useShallow } from 'zustand/react/shallow'
import { colorSigno, fmt } from '../lib/format.ts'
import { useApp } from '../store.ts'
import { StructureCanvas } from './StructureCanvas.tsx'
import { descargarPNG, descargarSVG, svgDeElemento } from '../lib/exportar.ts'
import { Card, MiniButton } from './ui.tsx'
import { AyudaEstructura } from './TextosAyuda.tsx'

export function StructurePanel() {
  const { estado, u4 } = useApp(useShallow((s) => ({ estado: s.estado, u4: s.u4 })))
  const n3 = estado.ngdl === 3
  const fuerzas = [
    { k: 'Fx', v: estado.Ff[0], u: 'T' },
    { k: 'Fy', v: estado.Ff[1], u: 'T' },
    ...(n3 ? [{ k: 'M', v: estado.Ff[2], u: 'T·cm' }] : []),
  ]

  const exportar = (tipo: 'svg' | 'png') => {
    const svg = document.querySelector<SVGSVGElement>('svg[data-plot="estructura"]')
    if (!svg) return
    const datos = svgDeElemento(svg)
    if (tipo === 'svg') descargarSVG('estructura.svg', datos)
    else descargarPNG('estructura.png', datos)
  }

  return (
    <Card
      className="flex flex-col lg:min-h-[32rem] lg:flex-1"
      title="Estructura"
      ayuda={<AyudaEstructura />}
      right={
        <div className="flex gap-1.5">
          <MiniButton onClick={() => exportar('svg')} title="Descargar plot como SVG">
            SVG
          </MiniButton>
          <MiniButton onClick={() => exportar('png')} title="Descargar plot como PNG">
            PNG
          </MiniButton>
        </div>
      }
    >
      <StructureCanvas />

      <div className="mt-3 grid shrink-0 gap-4 sm:grid-cols-2">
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
