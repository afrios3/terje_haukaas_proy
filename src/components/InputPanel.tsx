import { useShallow } from 'zustand/react/shallow'
import type { ParamNumerico } from '../store.ts'
import { useApp } from '../store.ts'
import { Card, MiniButton, NumberField, Segmented, Toggle } from './ui.tsx'
import { AyudaDatos, AyudaDesplazamiento } from './TextosAyuda.tsx'

const CAMPOS: { clave: ParamNumerico; label: string; unit: string; min?: number }[] = [
  { clave: 'A', label: 'A', unit: 'cm²', min: 1e-9 },
  { clave: 'E', label: 'E', unit: 'T/cm²', min: 1e-9 },
  { clave: 'I', label: 'I', unit: 'cm⁴', min: 0 },
  { clave: 'fy', label: 'fy', unit: 'T/cm²', min: 1e-9 },
  { clave: 'x4', label: 'x₄', unit: 'cm' },
  { clave: 'y4', label: 'y₄', unit: 'cm' },
]

export function InputPanel() {
  const s = useApp(
    useShallow((st) => ({
      params: st.params,
      escala: st.escala,
      u4: st.u4,
      limitarFy: st.limitarFy,
      b: st.b,
      setB: st.setB,
      setParam: st.setParam,
      setNgdl: st.setNgdl,
      setEscala: st.setEscala,
      setU4Comp: st.setU4Comp,
      resetU4: st.resetU4,
      setLimitarFy: st.setLimitarFy,
      abierto: st.datosAbiertos,
      setAbierto: st.setDatosAbiertos,
    })),
  )
  const { params } = s
  const nombresU = ['ux', 'uy', 'θ']
  const unidadesU = ['cm', 'cm', 'rad']

  return (
    <div className="flex flex-col gap-3">
      <Card
        title="Datos"
        ayuda={<AyudaDatos />}
        right={
          <MiniButton
            onClick={() => s.setAbierto(!s.abierto)}
            title={s.abierto ? 'Minimizar datos' : 'Mostrar datos'}
          >
            {s.abierto ? '▾ Minimizar' : '▸ Editar'}
          </MiniButton>
        }
      >
        {s.abierto ? (
          <div className="flex flex-col gap-3">
            <Segmented
              options={[
                { value: 2, label: '2 GDL · armadura' },
                { value: 3, label: '3 GDL · pórtico' },
              ]}
              value={params.ngdl}
              onChange={s.setNgdl}
            />
            <div className="grid grid-cols-2 gap-x-3 gap-y-2">
              {CAMPOS.map((c) => (
                <NumberField
                  key={`${c.clave}-${params[c.clave]}`}
                  stacked
                  label={c.label}
                  unit={c.unit}
                  min={c.min}
                  value={params[c.clave]}
                  onCommit={(v) => s.setParam(c.clave, v)}
                />
              ))}
              <NumberField
                key={`esc-${s.escala}`}
                stacked
                label="Escala visual"
                unit="×"
                min={1e-9}
                value={s.escala}
                onCommit={s.setEscala}
              />
            </div>
          </div>
        ) : (
          <p className="font-mono text-xs leading-5 text-slate-600">
            {params.ngdl === 2 ? 'Armadura 2 GDL' : 'Pórtico 3 GDL'} · A = {params.A} · E = {params.E}
            {params.ngdl === 3 && <> · I = {params.I}</>} · fy = {params.fy} · nudo 4 = ({params.x4},{' '}
            {params.y4}) · escala {s.escala}×
          </p>
        )}
      </Card>

      <Card
        title="Desplazamiento u₄"
        ayuda={<AyudaDesplazamiento />}
        right={
          <MiniButton onClick={s.resetU4} title="u₄ = 0">
            Reiniciar
          </MiniButton>
        }
      >
        <div className="flex flex-col gap-2">
          <div className={`grid gap-x-3 gap-y-2 ${s.u4.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
            {s.u4.map((v, k) => (
              <NumberField
                key={`u${k}-${v}`}
                stacked
                label={nombresU[k]}
                unit={unidadesU[k]}
                value={v}
                onCommit={(nv) => s.setU4Comp(k, nv)}
              />
            ))}
          </div>
          <div className="flex flex-col gap-2 border-t border-slate-100 pt-1">
            <Toggle
              label="Backbone bilineal"
              hint="N = k·ub hasta fy·A, luego pendiente b·k (monótona)"
              checked={s.limitarFy}
              onChange={s.setLimitarFy}
            />
            {s.limitarFy && (
              <NumberField
                key={`b-${s.b}`}
                label="Endurecimiento b"
                unit="0 – 1"
                min={0}
                value={s.b}
                onCommit={(v) => s.setB(Math.min(1, v))}
              />
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
