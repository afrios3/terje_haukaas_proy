// Controles del análisis no lineal (2 GDL): carga de referencia, Newton-Raphson
// con control de cargas (λ = i/n) y selección del paso λ.
import { useShallow } from 'zustand/react/shallow'
import { fmt } from '../lib/format.ts'
import { pasoDeLam, useApp } from '../store.ts'
import { Card, MiniButton, NumberField, Segmented, Toggle } from './ui.tsx'
import { AyudaNewton } from './TextosAyuda.tsx'

export function NewtonPanel() {
  const s = useApp(
    useShallow((st) => ({
      ngdl: st.params.ngdl,
      Fref: st.Fref,
      tol: st.tol,
      nPasos: st.nPasos,
      metodo: st.metodo,
      maxIt: st.maxIt,
      lam: st.lam,
      camino: st.camino,
      campoOn: st.campoOn,
      rango: st.rango,
      setCampoOn: st.setCampoOn,
      setRango: st.setRango,
      setFref: st.setFref,
      setTol: st.setTol,
      setNPasos: st.setNPasos,
      setMetodo: st.setMetodo,
      setMaxIt: st.setMaxIt,
      setLam: st.setLam,
      irASolucion: st.irASolucion,
    })),
  )

  if (s.ngdl !== 2) {
    return (
      <Card title="Newton-Raphson · control de cargas" className="shrink-0" ayuda={<AyudaNewton />}>
        <p className="text-sm text-slate-500">
          El análisis no lineal (residual, Newton-Raphson y campo ‖R‖) está disponible en 2 GDL.
        </p>
      </Card>
    )
  }

  const paso = pasoDeLam(s.camino, s.lam)
  const fallo = s.camino.find((p) => !p.ok)
  const iters = paso ? paso.iters.length - 1 : 0
  const totalIt = s.camino.reduce((t, p) => t + p.iters.length - 1, 0)

  return (
    <Card
      title="Newton-Raphson · control de cargas"
      ayuda={<AyudaNewton />}
      className="shrink-0"
      right={
        <MiniButton
          onClick={s.irASolucion}
          title="Llevar u₄ a la solución ★ del λ seleccionado (tecla S)"
        >
          Ir a ★
        </MiniButton>
      }
    >
      <div className="@container flex flex-col gap-3">
        <div className="grid grid-cols-3 gap-x-3 gap-y-2 @2xl:grid-cols-6">
          <NumberField
            key={`fx-${s.Fref[0]}`}
            stacked
            label="Fx ref"
            unit="T"
            value={s.Fref[0]}
            onCommit={(v) => s.setFref(0, v)}
          />
          <NumberField
            key={`fy-${s.Fref[1]}`}
            stacked
            label="Fy ref"
            unit="T"
            value={s.Fref[1]}
            onCommit={(v) => s.setFref(1, v)}
          />
          <NumberField
            key={`tol-${s.tol}`}
            stacked
            label="TOL ‖R‖"
            unit="T"
            min={1e-15}
            value={s.tol}
            onCommit={s.setTol}
          />
          <NumberField
            key={`np-${s.nPasos}`}
            stacked
            label="Pasos n"
            min={1}
            step={1}
            value={s.nPasos}
            onCommit={s.setNPasos}
          />
          <NumberField
            key={`it-${s.maxIt}`}
            stacked
            label="Máx. iter."
            min={1}
            step={1}
            value={s.maxIt}
            onCommit={s.setMaxIt}
          />
          <div className="flex flex-col gap-0.5">
            <span className="text-xs text-slate-600">Rigidez</span>
            <Segmented
              options={[
                { value: 'tangente', label: 'K_t' },
                { value: 'inicial', label: 'K₀' },
              ]}
              value={s.metodo}
              onChange={s.setMetodo}
            />
          </div>
        </div>

        <div className="grid grid-cols-3 items-end gap-x-3 gap-y-2 @2xl:grid-cols-6">
          <div className="col-span-3 @2xl:col-span-2">
            <Toggle
              label="Campo ‖R(ux, uy)‖"
              hint="log10 alrededor de ★ · iteraciones · snap"
              checked={s.campoOn}
              onChange={s.setCampoOn}
            />
          </div>
          <NumberField
            key={`rx-${s.rango[0]}`}
            stacked
            label="± Δux"
            unit="cm"
            min={1e-9}
            value={s.rango[0]}
            onCommit={(v) => s.setRango(0, v)}
          />
          <NumberField
            key={`ry-${s.rango[1]}`}
            stacked
            label="± Δuy"
            unit="cm"
            min={1e-9}
            value={s.rango[1]}
            onCommit={(v) => s.setRango(1, v)}
          />
        </div>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <label className="flex min-w-56 flex-1 items-center gap-2 text-sm">
            <span className="font-mono text-slate-600">λ = {s.lam.toFixed(3)}</span>
            <input
              type="range"
              min={1}
              max={s.nPasos}
              step={1}
              value={Math.round(s.lam * s.nPasos)}
              onChange={(e) => s.setLam(Number(e.target.value) / s.nPasos)}
              className="flex-1 accent-navy"
              aria-label="Paso de carga λ"
            />
          </label>
          <p className="font-mono text-xs text-slate-600">
            {paso?.ok ? (
              <>
                ★ u = ({fmt(paso.u[0], 4)}, {fmt(paso.u[1], 4)}) cm · {iters} iter · ‖R‖ ={' '}
                {paso.normas.at(-1)!.toExponential(1)}
              </>
            ) : (
              <span className="text-amber-700">
                Sin equilibrio para λ ≥ {fmt(fallo?.lam ?? s.lam, 3)}
                {fallo?.motivo === 'singular' ? ' (K singular: mecanismo)' : ` (no converge en ${s.maxIt} iter.)`}
              </span>
            )}
          </p>
        </div>
        <p className="text-xs text-slate-400">
          R = λ·F_ref − F̃(u) · Δu = K⁻¹·R · {s.camino.filter((p) => p.ok).length}/{s.nPasos} pasos
          convergidos · {totalIt} iteraciones en total
        </p>
      </div>
    </Card>
  )
}
