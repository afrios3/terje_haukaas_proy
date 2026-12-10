// Panel izquierdo, pestaña "Campo ‖R‖": zoom del campo del plot principal con más detalle
// (grilla 81×81) en el espacio de desplazamientos (ux, uy) del nudo 4.
// Muestra las iteraciones de Newton del paso λ (flechas), la solución ★ y u₄ (●).
// Arrastrar dentro del gráfico mueve u₄; al soltar a menos de 12 px de ★ se ajusta a ella.
import { useMemo, useRef, useState } from 'react'
import type { ReactNode, PointerEvent as RPointerEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { norma, residual } from '../engine/index.ts'
import { GRADIENTE_VIRIDIS } from '../lib/colormap.ts'
import { etiquetaTick, ticks } from '../lib/ejes.ts'
import { fmt } from '../lib/format.ts'
import { useImagen } from '../lib/useCampo.ts'
import { centroCampo, pasoDeLam, useApp } from '../store.ts'
import { Card, MiniButton, Segmented } from './ui.tsx'
import { AyudaCampo } from './TextosAyuda.tsx'

type P = [number, number]
const N_ZOOM = 81
const W = 330
const H = 330
const M = { l: 46, r: 10, t: 10, b: 32 }
const SNAP_PX = 12

export function CampoZoom({ tabs }: { tabs?: ReactNode }) {
  const s = useApp(
    useShallow((st) => ({
      ngdl: st.params.ngdl,
      modelo: st.modelo,
      camino: st.camino,
      lam: st.lam,
      rango: st.rango,
      Fref: st.Fref,
      limitarFy: st.limitarFy,
      b: st.b,
      u4: st.u4,
      setU4: st.setU4,
      irASolucion: st.irASolucion,
    })),
  )
  const [zoom, setZoom] = useState<1 | 2 | 4 | 8>(2)
  const svgRef = useRef<SVGSVGElement>(null)
  const arrastrando = useRef(false)

  const activo = s.ngdl === 2
  const centro = useMemo(() => centroCampo(s.camino, s.lam), [s.camino, s.lam])
  const rz = useMemo<P>(() => [s.rango[0] / zoom, s.rango[1] / zoom], [s.rango, zoom])
  const imagen = useImagen(activo, s.lam, centro, rz, N_ZOOM)
  const paso = pasoDeLam(s.camino, s.lam)

  // ejes (mismo rango que la imagen)
  const [ux0, ux1] = [centro[0] - rz[0], centro[0] + rz[0]]
  const [uy0, uy1] = [centro[1] - rz[1], centro[1] + rz[1]]
  const sx = (v: number) => M.l + ((v - ux0) / (ux1 - ux0)) * (W - M.l - M.r)
  const sy = (v: number) => H - M.b - ((v - uy0) / (uy1 - uy0)) * (H - M.t - M.b)
  const tx = ticks(ux0, ux1, 4).filter((v) => v >= ux0 - 1e-12 && v <= ux1 + 1e-12)
  const ty = ticks(uy0, uy1, 4).filter((v) => v >= uy0 - 1e-12 && v <= uy1 + 1e-12)
  const dentro = (u: number[]) => u[0] >= ux0 && u[0] <= ux1 && u[1] >= uy0 && u[1] <= uy1
  const recorte = (u: number[]): P => [
    Math.min(ux1, Math.max(ux0, u[0])),
    Math.min(uy1, Math.max(uy0, u[1])),
  ]

  const R4 = activo ? norma(residual(s.modelo, s.u4, s.lam, s.Fref, s.limitarFy, s.b)) : 0

  // ------------------------------------------------------------ arrastre en el zoom
  const aU = (e: RPointerEvent): P | null => {
    const ctm = svgRef.current?.getScreenCTM()
    if (!ctm) return null
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    const ux = ux0 + ((q.x - M.l) / (W - M.l - M.r)) * (ux1 - ux0)
    const uy = uy0 + ((H - M.b - q.y) / (H - M.t - M.b)) * (uy1 - uy0)
    return recorte([ux, uy])
  }
  const mover = (e: RPointerEvent<SVGSVGElement>) => {
    const u = aU(e)
    if (u) s.setU4([+u[0].toFixed(6), +u[1].toFixed(6)])
  }
  const onDown = (e: RPointerEvent<SVGSVGElement>) => {
    arrastrando.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    mover(e)
  }
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    if (arrastrando.current) mover(e)
  }
  const onUp = (e: RPointerEvent<SVGSVGElement>) => {
    if (!arrastrando.current) return
    arrastrando.current = false
    e.currentTarget.releasePointerCapture(e.pointerId)
    const ctm = svgRef.current?.getScreenCTM()
    const st = useApp.getState()
    const p = pasoDeLam(st.camino, st.lam)
    if (!ctm || !p?.ok) return
    const px = Math.hypot(ctm.a, ctm.b)
    const d = Math.hypot(sx(st.u4[0]) - sx(p.u[0]), sy(st.u4[1]) - sy(p.u[1])) * px
    if (d < SNAP_PX) st.irASolucion()
  }

  const iters = paso?.iters ?? []

  return (
    <Card
      title="Campo ‖R‖ · detalle"
      ayuda={<AyudaCampo />}
      right={
        activo && paso?.ok ? (
          <MiniButton onClick={s.irASolucion} title="u₄ = solución ★ (tecla S en el plot)">
            Ir a ★
          </MiniButton>
        ) : undefined
      }
    >
      {tabs}
      {!activo ? (
        <p className="text-sm text-slate-500">Disponible en 2 GDL.</p>
      ) : (
        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
            <span>Zoom respecto de la caja del plot</span>
            <div className="w-40">
              <Segmented
                options={[1, 2, 4, 8].map((z) => ({ value: z as 1 | 2 | 4 | 8, label: `×${z}` }))}
                value={zoom}
                onChange={setZoom}
              />
            </div>
          </div>
          <svg
            ref={svgRef}
            viewBox={`0 0 ${W} ${H}`}
            className="w-full cursor-crosshair touch-none select-none"
            onPointerDown={onDown}
            onPointerMove={onMove}
            onPointerUp={onUp}
            onPointerCancel={onUp}
            aria-label="Detalle del campo ‖R‖: arrastre para mover u₄"
          >
            <defs>
              <marker id="flechaIter" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" fill="white" stroke="#071b2b" strokeWidth={1} />
              </marker>
              <clipPath id="clipZoom">
                <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} />
              </clipPath>
            </defs>
            {imagen && (
              <image
                href={imagen.url}
                x={M.l}
                y={M.t}
                width={W - M.l - M.r}
                height={H - M.t - M.b}
                preserveAspectRatio="none"
              />
            )}
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="none" stroke="#7c3aed" strokeOpacity={0.6} />
            {tx.map((v) => (
              <g key={`x${v}`}>
                <line x1={sx(v)} x2={sx(v)} y1={M.t} y2={H - M.b} stroke="white" strokeOpacity={0.25} />
                <text x={sx(v)} y={H - M.b + 11} fontSize={9} textAnchor="middle" fill="#64748b">
                  {etiquetaTick(v, tx)}
                </text>
              </g>
            ))}
            {ty.map((v) => (
              <g key={`y${v}`}>
                <line x1={M.l} x2={W - M.r} y1={sy(v)} y2={sy(v)} stroke="white" strokeOpacity={0.25} />
                <text x={M.l - 4} y={sy(v) + 3} fontSize={9} textAnchor="end" fill="#64748b">
                  {etiquetaTick(v, ty)}
                </text>
              </g>
            ))}
            <text x={(M.l + W - M.r) / 2} y={H - 4} fontSize={10} textAnchor="middle" fill="#334155">
              ux₄ [cm]
            </text>
            <text transform={`translate(11 ${(M.t + H - M.b) / 2}) rotate(-90)`} fontSize={10} textAnchor="middle" fill="#334155">
              uy₄ [cm]
            </text>

            <g clipPath="url(#clipZoom)">
              {/* iteraciones u₀ → u₁ → … con flechas */}
              {iters.slice(1).map((u, i) => (
                <line
                  key={`it${i}`}
                  x1={sx(iters[i][0])}
                  y1={sy(iters[i][1])}
                  x2={sx(u[0])}
                  y2={sy(u[1])}
                  stroke="white"
                  strokeWidth={1.6}
                  markerEnd="url(#flechaIter)"
                />
              ))}
              {iters.map((u, i) => (
                <circle
                  key={`pt${i}`}
                  cx={sx(u[0])}
                  cy={sy(u[1])}
                  r={i === 0 ? 3.5 : 2.4}
                  fill={i === 0 ? 'none' : 'white'}
                  stroke={i === 0 ? 'white' : '#071b2b'}
                  strokeWidth={1.2}
                />
              ))}
              {paso?.ok && <Estrella x={sx(paso.u[0])} y={sy(paso.u[1])} r={8} />}
            </g>
            {/* u₄ actual (si queda fuera del zoom se dibuja en el borde, semitransparente) */}
            <circle
              cx={sx(recorte(s.u4)[0])}
              cy={sy(recorte(s.u4)[1])}
              r={5}
              fill="#f97316"
              fillOpacity={dentro(s.u4) ? 1 : 0.45}
              stroke="#071b2b"
              strokeWidth={1.2}
              pointerEvents="none"
            />
          </svg>

          {imagen && (
            <div className="flex items-center gap-2 text-[11px] text-slate-500">
              <span className="font-mono">≤{imagen.piso.toExponential(0)}</span>
              <div className="h-2 flex-1 rounded-sm" style={{ background: GRADIENTE_VIRIDIS }} />
              <span className="font-mono">{imagen.zMax.toExponential(1)}</span>
              <span>T</span>
            </div>
          )}
          <p className="font-mono text-xs text-slate-600">
            λ = {s.lam.toFixed(3)} · u₄ = ({fmt(s.u4[0], 4)}, {fmt(s.u4[1], 4)}) · ‖R(u₄)‖ ={' '}
            {R4.toExponential(2)} T
          </p>
          {paso?.ok ? (
            <p className="font-mono text-xs text-slate-600">
              <span className="text-yellow-500">★</span> ({fmt(paso.u[0], 4)}, {fmt(paso.u[1], 4)}) ·{' '}
              {paso.iters.length - 1} iter. desde <span className="text-slate-400">○</span> u₀
            </p>
          ) : (
            <p className="text-xs text-amber-700">
              Sin equilibrio para λ = {s.lam.toFixed(3)}
              {imagen && ` · mín ‖R‖ en el zoom ≈ ${imagen.zMin.toExponential(2)} T`}
            </p>
          )}
          <p className="text-xs text-slate-400">
            Arrastre dentro del gráfico para mover u₄; suelte cerca de ★ para ajustar.
          </p>
        </div>
      )}
    </Card>
  )
}

function Estrella({ x, y, r }: { x: number; y: number; r: number }) {
  const v: string[] = []
  for (let i = 0; i < 10; i++) {
    const a = (Math.PI / 5) * i - Math.PI / 2
    const rr = i % 2 === 0 ? r : 0.45 * r
    v.push(`${x + rr * Math.cos(a)},${y + rr * Math.sin(a)}`)
  }
  return <polygon points={v.join(' ')} fill="#facc15" stroke="#071b2b" strokeWidth={1} />
}
