import { useShallow } from 'zustand/react/shallow'
import type { ParamNumerico } from '../store.ts'
import { useApp } from '../store.ts'
import { Card, NumberField, Segmented, Toggle } from './ui.tsx'

const CAMPOS: { clave: ParamNumerico; label: string; unit: string; min?: number }[] = [
  { clave: 'A', label: 'A', unit: 'cm²', min: 1e-9 },
  { clave: 'E', label: 'E', unit: 'T/cm²', min: 1e-9 },
  { clave: 'I', label: 'I', unit: 'cm⁴', min: 0 },
  { clave: 'fy', label: 'fy', unit: 'T/cm²', min: 1e-9 },
]

export function InputPanel() {
  const s = useApp(
    useShallow((st) => ({
      params: st.params,
      escala: st.escala,
      u4: st.u4,
      limitarFy: st.limitarFy,
      setParam: st.setParam,
      setNgdl: st.setNgdl,
      setEscala: st.setEscala,
      setU4Comp: st.setU4Comp,
      resetU4: st.resetU4,
      setLimitarFy: st.setLimitarFy,
    })),
  )
  const { params } = s
  const nombresU = ['ux', 'uy', 'θ']
  const unidadesU = ['cm', 'cm', 'rad']

  return (
    <div className="flex flex-col gap-4">
      <Card title="Material y sección">
        <div className="flex flex-col gap-2">
          {CAMPOS.map((c) => (
            <NumberField
              key={`${c.clave}-${params[c.clave]}`}
              label={c.label}
              unit={c.unit}
              min={c.min}
              value={params[c.clave]}
              onCommit={(v) => s.setParam(c.clave, v)}
            />
          ))}
        </div>
      </Card>

      <Card title="Modelo">
        <div className="flex flex-col gap-3">
          <div>
            <p className="mb-1 text-xs text-slate-500">GDL por nudo</p>
            <Segmented
              options={[
                { value: 2, label: '2 · armadura' },
                { value: 3, label: '3 · pórtico' },
              ]}
              value={params.ngdl}
              onChange={s.setNgdl}
            />
          </div>
          <p className="text-xs text-slate-500">Posición del nudo 4 (libre)</p>
          <NumberField
            key={`x4-${params.x4}`}
            label="x₄"
            unit="cm"
            value={params.x4}
            onCommit={(v) => s.setParam('x4', v)}
          />
          <NumberField
            key={`y4-${params.y4}`}
            label="y₄"
            unit="cm"
            value={params.y4}
            onCommit={(v) => s.setParam('y4', v)}
          />
          <NumberField
            key={`esc-${s.escala}`}
            label="Escala visual"
            unit="×"
            min={1e-9}
            value={s.escala}
            onCommit={s.setEscala}
          />
        </div>
      </Card>

      <Card
        title="Desplazamiento u₄"
        right={
          <button
            type="button"
            onClick={s.resetU4}
            className="rounded-md px-2 py-0.5 text-xs text-slate-500 hover:bg-slate-100 hover:text-navy"
          >
            Reiniciar
          </button>
        }
      >
        <div className="flex flex-col gap-2">
          {s.u4.map((v, k) => (
            <NumberField
              key={`u${k}-${v}`}
              label={nombresU[k]}
              unit={unidadesU[k]}
              value={v}
              onCommit={(nv) => s.setU4Comp(k, nv)}
            />
          ))}
          <div className="mt-1 border-t border-slate-100 pt-2">
            <Toggle
              label="Limitar N a fy·A"
              hint="|N| ≤ fy·A en cada barra (carga monótona)"
              checked={s.limitarFy}
              onChange={s.setLimitarFy}
            />
          </div>
        </div>
      </Card>
    </div>
  )
}
