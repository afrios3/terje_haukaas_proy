// Pushover: camino proporcional u(λ) = λ·u4, λ ∈ [0, 1]. Se puede encender y apagar;
// apagado no se calcula ni se dibuja nada.
import { useMemo } from 'react'
import type { ReactNode } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { curvaPushover } from '../engine/index.ts'
import { COLORES_FLUENCIA, fmt } from '../lib/format.ts'
import { useApp } from '../store.ts'
import { PushoverChart } from './PushoverChart.tsx'
import { csv, descargar } from '../lib/exportar.ts'
import { Card, MiniButton, Segmented, Toggle } from './ui.tsx'
import { AyudaPushover } from './TextosAyuda.tsx'

const ETIQUETA_U = ['ux₄ [cm]', 'uy₄ [cm]', 'θ₄ [rad]']
const ETIQUETA_F = ['Fx [T]', 'Fy [T]', 'M [T·cm]']

export function PushoverPanel({ tabs }: { tabs?: ReactNode }) {
  const s = useApp(
    useShallow((st) => ({
      modelo: st.modelo,
      u4: st.u4,
      limitarFy: st.limitarFy,
      b: st.b,
      on: st.pushoverOn,
      comp: st.pushoverComp,
      ngdl: st.params.ngdl,
      setOn: st.setPushoverOn,
      setComp: st.setPushoverComp,
    })),
  )

  // solo se calcula si está encendido
  const curva = useMemo(
    () => (s.on ? curvaPushover(s.modelo, s.u4, s.comp, 150, s.limitarFy, s.b) : null),
    [s.on, s.modelo, s.u4, s.comp, s.limitarFy, s.b],
  )

  const comps = [
    { value: 0 as const, label: 'ux' },
    { value: 1 as const, label: 'uy' },
    ...(s.ngdl === 3 ? [{ value: 2 as const, label: 'θ' }] : []),
  ]
  const fluencias = curva ? [...curva.primera.keys()].sort((a, b) => a - b) : []

  return (
    <Card
      title="Pushover"
      ayuda={<AyudaPushover />}
      right={
        curva ? (
          <MiniButton
            title="Curva u–F (CSV)"
            onClick={() =>
              descargar(
                'pushover.csv',
                csv([
                  [ETIQUETA_U[s.comp], ETIQUETA_F[s.comp]],
                  ...curva.u.map((u, k) => [u, curva.F[k]]),
                ]),
                'text/csv',
              )
            }
          >
            CSV
          </MiniButton>
        ) : (
          <span className="text-xs text-slate-400">0 → u₄</span>
        )
      }
    >
      {tabs}
      <Toggle label="Calcular pushover" checked={s.on} onChange={s.setOn} />
      {s.on && curva && (
        <div className="mt-2 flex flex-col gap-2">
          <Segmented options={comps} value={s.comp} onChange={s.setComp} />
          <PushoverChart
            u={curva.u}
            F={curva.F}
            primera={curva.primera}
            etiquetaU={ETIQUETA_U[s.comp]}
            etiquetaF={ETIQUETA_F[s.comp]}
          />
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500">
            <span>
              <span className="text-orange-500">●</span> actual: {fmt(curva.u.at(-1) ?? 0, 4)} /{' '}
              {fmt(curva.F.at(-1) ?? 0, 2)}
            </span>
            {fluencias.length === 0 ? (
              <span>sin fluencia</span>
            ) : (
              fluencias.map((k) => (
                <span key={k}>
                  <b style={{ color: COLORES_FLUENCIA[k] }}>×</b> fluye E{k + 1}
                </span>
              ))
            )}
          </div>
          {!s.limitarFy && (
            <p className="text-xs text-amber-600">Backbone desactivada: respuesta elástica.</p>
          )}
        </div>
      )}
    </Card>
  )
}
