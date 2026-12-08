// Fase 3: interruptor y cálculo. El gráfico llega en la fase 6.
import { useMemo } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { curvaPushover } from '../engine/index.ts'
import { fmt } from '../lib/format.ts'
import { useApp } from '../store.ts'
import { Card, Segmented, Toggle } from './ui.tsx'

export function PushoverPanel() {
  const s = useApp(
    useShallow((st) => ({
      modelo: st.modelo,
      u4: st.u4,
      limitarFy: st.limitarFy,
      on: st.pushoverOn,
      comp: st.pushoverComp,
      ngdl: st.params.ngdl,
      setOn: st.setPushoverOn,
      setComp: st.setPushoverComp,
    })),
  )

  // solo se calcula si está encendido
  const curva = useMemo(
    () => (s.on ? curvaPushover(s.modelo, s.u4, s.comp, 150, s.limitarFy) : null),
    [s.on, s.modelo, s.u4, s.comp, s.limitarFy],
  )

  const comps = [
    { value: 0 as const, label: 'ux' },
    { value: 1 as const, label: 'uy' },
    ...(s.ngdl === 3 ? [{ value: 2 as const, label: 'θ' }] : []),
  ]

  return (
    <Card title="Pushover" right={<span className="text-xs text-slate-400">0 → u₄</span>}>
      <Toggle label="Calcular pushover" checked={s.on} onChange={s.setOn} />
      {s.on && curva && (
        <div className="mt-2 flex flex-col gap-2">
          <Segmented options={comps} value={s.comp} onChange={s.setComp} />
          <div className="grid h-32 place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 text-xs text-slate-400">
            Gráfico (fase 6)
          </div>
          <p className="font-mono text-xs text-slate-500">
            {curva.u.length} puntos · final: u = {fmt(curva.u.at(-1) ?? 0, 4)}, F ={' '}
            {fmt(curva.F.at(-1) ?? 0, 2)}
          </p>
          <p className="text-xs text-slate-500">
            Primera fluencia:{' '}
            {curva.primera.size === 0
              ? 'ninguna'
              : [...curva.primera.keys()]
                  .sort()
                  .map((k) => `E${k + 1}`)
                  .join(', ')}
          </p>
        </div>
      )}
    </Card>
  )
}
