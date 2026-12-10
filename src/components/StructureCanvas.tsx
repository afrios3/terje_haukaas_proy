// Plot interactivo (SVG): geometría original, deformada, fuerzas y arrastre del nudo 4.
//  - Arrastrar el nudo 4 (●) impone u4 = (posición − original) / escala.
//  - Rueda del ratón sobre el plot: giro θ4 (solo 3 GDL). Shift = paso fino.
//  - Campo ‖R‖ (2 GDL): el arrastre queda dentro de la caja y, al soltar a menos de
//    SNAP_PX píxeles de la solución ★, u4 salta a ella.
// Coordenadas: el modelo usa y hacia arriba; en SVG y crece hacia abajo → svgY = −y.

import { useEffect, useMemo, useRef } from 'react'
import type { KeyboardEvent, PointerEvent as RPointerEvent } from 'react'
import { useShallow } from 'zustand/react/shallow'
import { curvaDeformada } from '../engine/index.ts'
import type { Modelo } from '../engine/index.ts'
import { GRADIENTE_VIRIDIS } from '../lib/colormap.ts'
import { fmt } from '../lib/format.ts'
import { centroCampo, pasoDeLam, useApp } from '../store.ts'
import { useImagenCampo, useInfoCampo } from '../lib/useCampo.ts'
import { CampoSVG } from './CampoCapa.tsx'

type P = [number, number]
const SNAP_PX = 12

const COLOR = {
  traccion: '#dc2626',
  compresion: '#2563eb',
  cero: '#334155',
  fuerza: '#16a34a',
  nudo: '#f97316',
  navy: '#071b2b',
  residual: '#7c3aed',
}

const toSvg = ([x, y]: P): P => [x, -y]
const pts = (ps: P[]) => ps.map((p) => toSvg(p).join(',')).join(' ')

/** paso "bonito" para la grilla: 1, 2, 5 × 10ⁿ */
function pasoBonito(rango: number, n = 6): number {
  const bruto = rango / n
  const p10 = 10 ** Math.floor(Math.log10(bruto))
  const f = bruto / p10
  return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p10
}

/**
 * caja de visualización (depende de la geometría, no de u4);
 * con el campo activo se amplía para contener su caja.
 */
function useVista(modelo: Modelo, caja: [number, number, number, number] | null) {
  return useMemo(() => {
    const xs = modelo.nodos.map((n) => n.coord[0])
    const ys = modelo.nodos.map((n) => n.coord[1])
    const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1)
    const m = 0.32 * span
    let x0 = Math.min(...xs) - m
    let x1 = Math.max(...xs) + m
    let y0 = Math.min(...ys) - m
    let y1 = Math.max(...ys) + m
    if (caja) {
      const mc = 0.05 * span
      x0 = Math.min(x0, caja[0] - mc)
      x1 = Math.max(x1, caja[1] + mc)
      y0 = Math.min(y0, caja[2] - mc)
      y1 = Math.max(y1, caja[3] + mc)
    }
    return { x0, x1, y0, y1, span, k: span / 100, paso: pasoBonito(Math.max(x1 - x0, y1 - y0)) }
  }, [modelo, caja])
}

function Flecha({ p, d, color, k }: { p: P; d: P; color: string; k: number }) {
  const L = Math.hypot(d[0], d[1])
  if (L < 1e-12) return null
  const u: P = [d[0] / L, d[1] / L]
  const fin: P = [p[0] + d[0], p[1] + d[1]]
  const h = 3.2 * k // largo de la punta
  const w = 1.6 * k
  const base: P = [fin[0] - u[0] * h, fin[1] - u[1] * h]
  const n: P = [-u[1], u[0]]
  const tri: P[] = [fin, [base[0] + n[0] * w, base[1] + n[1] * w], [base[0] - n[0] * w, base[1] - n[1] * w]]
  return (
    <g>
      <polyline points={pts([p, base])} stroke={color} strokeWidth={2.5} vectorEffect="non-scaling-stroke" />
      <polygon points={pts(tri)} fill={color} />
    </g>
  )
}

function Apoyo({ p, ngdl, k }: { p: P; ngdl: number; k: number }) {
  const [x, y] = toSvg(p)
  const s = 4 * k
  if (ngdl === 2) {
    // articulado
    return (
      <g>
        <polygon points={`${x},${y} ${x - s},${y - 1.6 * s} ${x + s},${y - 1.6 * s}`} fill={COLOR.navy} />
        <line x1={x - 1.4 * s} y1={y - 1.6 * s} x2={x + 1.4 * s} y2={y - 1.6 * s} stroke={COLOR.navy} strokeWidth={2} vectorEffect="non-scaling-stroke" />
      </g>
    )
  }
  // empotrado (achurado)
  return (
    <g stroke={COLOR.navy} vectorEffect="non-scaling-stroke">
      <line x1={x - 1.5 * s} y1={y} x2={x + 1.5 * s} y2={y} strokeWidth={4} vectorEffect="non-scaling-stroke" />
      {[-1.2, -0.6, 0, 0.6, 1.2].map((t) => (
        <line key={t} x1={x + t * s} y1={y} x2={x + t * s + 0.6 * s} y2={y - 0.8 * s} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      ))}
    </g>
  )
}

function colorN(N: number) {
  return N > 1e-9 ? COLOR.traccion : N < -1e-9 ? COLOR.compresion : COLOR.cero
}

export function StructureCanvas() {
  const s = useApp(
    useShallow((st) => ({
      modelo: st.modelo,
      estado: st.estado,
      u4: st.u4,
      escala: st.escala,
      ngdl: st.params.ngdl,
      setU4: st.setU4,
      lam: st.lam,
      Fref: st.Fref,
      tol: st.tol,
      nudoTocado: st.nudoTocado,
    })),
  )
  const info = useInfoCampo()
  const imagen = useImagenCampo(info)
  const v = useVista(s.modelo, info.activo ? info.caja : null)
  const svgRef = useRef<SVGSVGElement>(null)
  const arrastre = useRef<{ modo: 'nudo' | 'giro' | null; raf: number; pend: P | null }>({
    modo: null,
    raf: 0,
    pend: null,
  })

  const n4 = s.modelo.nodos[s.modelo.nodos.length - 1]
  const pos4: P = [n4.coord[0] + s.escala * s.u4[0], n4.coord[1] + s.escala * s.u4[1]]

  // manija de giro (3 GDL): ángulo visual φ = θ·kG, horario desde la vertical (giro + horario)
  const kG = 5 * s.escala
  const rGiro = 15 * v.k
  const phi = s.ngdl === 3 ? s.u4[2] * kG : 0
  const manija: P = [pos4[0] + rGiro * Math.sin(phi), pos4[1] + rGiro * Math.cos(phi)]

  // ------------------------------------------------------------ arrastre
  const aModelo = (e: RPointerEvent): P | null => {
    const svg = svgRef.current
    const ctm = svg?.getScreenCTM()
    if (!svg || !ctm) return null
    const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(ctm.inverse())
    return [q.x, -q.y]
  }

  const aplicar = () => {
    const a = arrastre.current
    a.raf = 0
    if (!a.pend) return
    const st = useApp.getState()
    const nodo = st.modelo.nodos[st.modelo.nodos.length - 1]
    const u = [...st.u4]
    if (a.modo === 'giro' && u.length === 3) {
      // θ a partir del ángulo de la manija respecto del nudo desplazado
      const cx = nodo.coord[0] + st.escala * u[0]
      const cy = nodo.coord[1] + st.escala * u[1]
      const ang = Math.atan2(a.pend[0] - cx, a.pend[1] - cy) // horario desde la vertical
      u[2] = +(ang / (5 * st.escala)).toFixed(6)
    } else {
      u[0] = +((a.pend[0] - nodo.coord[0]) / st.escala).toFixed(5)
      u[1] = +((a.pend[1] - nodo.coord[1]) / st.escala).toFixed(5)
      if (st.campoOn && st.params.ngdl === 2) {
        // dentro de la caja del campo
        const c = centroCampo(st.camino, st.lam)
        for (const j of [0, 1]) {
          u[j] = Math.min(c[j] + st.rango[j], Math.max(c[j] - st.rango[j], u[j]))
        }
      }
    }
    a.pend = null
    st.setU4(u)
  }

  // el modo se lee del atributo data-modo del círculo (nudo o manija de giro)
  const onDown = (e: RPointerEvent<SVGCircleElement>) => {
    e.preventDefault()
    e.stopPropagation()
    svgRef.current?.focus({ preventScroll: true }) // habilita el teclado
    svgRef.current?.setPointerCapture(e.pointerId)
    useApp.getState().marcarNudoTocado()
    arrastre.current.modo = e.currentTarget.dataset.modo === 'giro' ? 'giro' : 'nudo'
  }
  const onMove = (e: RPointerEvent<SVGSVGElement>) => {
    const a = arrastre.current
    if (!a.modo) return
    a.pend = aModelo(e)
    if (!a.raf) a.raf = requestAnimationFrame(aplicar) // máx. 1 actualización por cuadro
  }
  const onUp = (e: RPointerEvent<SVGSVGElement>) => {
    const a = arrastre.current
    if (a.modo === 'nudo') {
      if (a.raf) {
        cancelAnimationFrame(a.raf)
        aplicar() // último movimiento pendiente antes del snap
      }
      snap()
    }
    a.modo = null
    if (svgRef.current?.hasPointerCapture(e.pointerId)) {
      svgRef.current.releasePointerCapture(e.pointerId)
    }
  }

  /** si el nudo quedó a menos de SNAP_PX píxeles de ★, salta a la solución */
  const snap = () => {
    const st = useApp.getState()
    const ctm = svgRef.current?.getScreenCTM()
    if (!ctm || !st.campoOn || st.params.ngdl !== 2) return
    const p = pasoDeLam(st.camino, st.lam)
    if (!p?.ok) return
    const px = Math.hypot(ctm.a, ctm.b) // píxeles por unidad del modelo
    const d = st.escala * Math.hypot(st.u4[0] - p.u[0], st.u4[1] - p.u[1]) * px
    if (d < SNAP_PX) st.irASolucion()
  }

  // ------------------------------------------------------------ teclado
  // flechas: ux/uy ± 0.01 cm (Shift 0.001) · [ ]: θ ± 0.001 rad (Shift 0.0001) · S: ir a ★
  const onKey = (e: KeyboardEvent<SVGSVGElement>) => {
    const st = useApp.getState()
    const fino = e.shiftKey
    const du = fino ? 0.001 : 0.01
    const dt = fino ? 0.0001 : 0.001
    const mov: Record<string, [number, number]> = {
      ArrowLeft: [0, -du],
      ArrowRight: [0, du],
      ArrowDown: [1, -du],
      ArrowUp: [1, du],
    }
    if (mov[e.key]) {
      st.marcarNudoTocado()
      const [c, d] = mov[e.key]
      st.setU4Comp(c, +(st.u4[c] + d).toFixed(6))
    } else if (st.params.ngdl === 3 && (e.key === '[' || e.key === ']')) {
      st.setU4Comp(2, +(st.u4[2] + (e.key === ']' ? dt : -dt)).toFixed(7))
    } else if (e.key === 's' || e.key === 'S') {
      if (!st.irASolucion()) return
    } else {
      return
    }
    e.preventDefault()
  }

  // ------------------------------------------------------------ rueda → θ4 (listener no pasivo)
  useEffect(() => {
    const svg = svgRef.current
    if (!svg) return
    const onWheel = (e: WheelEvent) => {
      const st = useApp.getState()
      if (st.params.ngdl !== 3) return
      e.preventDefault()
      const paso = e.shiftKey ? 0.0001 : 0.001
      st.setU4Comp(2, +(st.u4[2] + (e.deltaY < 0 ? paso : -paso)).toFixed(6))
    }
    svg.addEventListener('wheel', onWheel, { passive: false })
    return () => svg.removeEventListener('wheel', onWheel)
  }, [])

  // ------------------------------------------------------------ dibujo
  const { x0, x1, y0, y1, k, paso } = v
  const fs = 3.4 * k // tamaño de letra
  const gridX: number[] = []
  const gridY: number[] = []
  for (let x = Math.ceil(x0 / paso) * paso; x <= x1; x += paso) gridX.push(x)
  for (let y = Math.ceil(y0 / paso) * paso; y <= y1; y += paso) gridY.push(y)

  const Ff = s.estado.Ff
  const normaF = Math.hypot(Ff[0], Ff[1])
  const largoF = 0.12 * (x1 - x0)
  const dF: P = normaF > 1e-9 ? [(largoF * Ff[0]) / normaF, (largoF * Ff[1]) / normaF] : [0, 0]

  // residual R = λ·F_ref − F̃(u) (largo relativo a ‖λ·F_ref‖, mínimo 15 %)
  const R: P = [s.lam * s.Fref[0] - Ff[0], s.lam * s.Fref[1] - Ff[1]]
  const normaR = Math.hypot(R[0], R[1])
  const normaLF = s.lam * Math.hypot(s.Fref[0], s.Fref[1])
  const largoR = largoF * Math.min(1, Math.max(0.15, normaLF > 0 ? normaR / normaLF : 1))
  const dR: P = normaR > s.tol ? [(largoR * R[0]) / normaR, (largoR * R[1]) / normaR] : [0, 0]
  const enEquilibrio = info.activo && info.paso?.ok && normaR < Math.max(s.tol, 1e-9) * 10

  return (
    <div className="relative flex min-h-[320px] flex-1 flex-col">
      <svg
        ref={svgRef}
        data-plot="estructura"
        tabIndex={0}
        aria-label="Estructura: arrastre el nudo 4; flechas del teclado mueven u4"
        viewBox={`${x0} ${-y1} ${x1 - x0} ${y1 - y0}`}
        className="min-h-0 w-full flex-1 touch-none rounded-lg outline-none select-none"
        onKeyDown={onKey}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      >
        {/* grilla */}
        <g stroke="#e2e8f0" strokeWidth={1} vectorEffect="non-scaling-stroke">
          {gridX.map((x) => (
            <line key={`gx${x}`} x1={x} y1={-y1} x2={x} y2={-y0} vectorEffect="non-scaling-stroke" />
          ))}
          {gridY.map((y) => (
            <line key={`gy${y}`} x1={x0} y1={-y} x2={x1} y2={-y} vectorEffect="non-scaling-stroke" />
          ))}
        </g>
        <g fill="#94a3b8" fontSize={fs * 0.8}>
          {gridX.map((x) => (
            <text key={`tx${x}`} x={x + 0.8 * k} y={-y0 - 1.2 * k}>
              {Math.round(x)}
            </text>
          ))}
          {gridY.map((y) => (
            <text key={`ty${y}`} x={x0 + 1 * k} y={-y - 0.8 * k}>
              {Math.round(y)}
            </text>
          ))}
        </g>

        {/* campo ‖R‖ (debajo de la estructura) */}
        {info.activo && imagen && (
          <CampoSVG info={info} imagen={imagen} coord4={n4.coord as P} escala={s.escala} k={k} />
        )}

        {/* geometría original */}
        {s.modelo.elementos.map((e) => (
          <polyline
            key={`o${e.name}`}
            points={pts([e.nodeI.coord, e.nodeJ.coord])}
            stroke="#94a3b8"
            strokeWidth={1.2}
            strokeDasharray="6 5"
            fill="none"
            vectorEffect="non-scaling-stroke"
          />
        ))}

        {/* apoyos */}
        {s.modelo.nodos.slice(0, 3).map((n) => (
          <g key={`a${n.name}`}>
            <Apoyo p={n.coord} ngdl={s.ngdl} k={k} />
            <text
              x={n.coord[0]}
              y={-n.coord[1] - 8 * k}
              fontSize={fs}
              fontWeight={600}
              textAnchor="middle"
              fill={COLOR.navy}
            >
              N{n.name}
            </text>
          </g>
        ))}

        {/* deformada */}
        {s.estado.elementos.map((e, i) => {
          const curva = curvaDeformada(e, s.escala, 40) as P[]
          const N = e.qb[0]
          // etiqueta a distinta altura por barra para que no se tapen donde convergen
          const f = [0.3, 0.52, 0.3][i] ?? 0.4
          const midP: P =
            curva.length === 2
              ? [curva[0][0] + f * (curva[1][0] - curva[0][0]), curva[0][1] + f * (curva[1][1] - curva[0][1])]
              : curva[Math.round(f * (curva.length - 1))]
          return (
            <g key={`d${i}`}>
              <polyline
                points={pts(curva)}
                stroke={colorN(N)}
                strokeWidth={3.5}
                strokeDasharray={e.fluye ? '10 6' : undefined}
                strokeLinecap="round"
                fill="none"
                vectorEffect="non-scaling-stroke"
              />
              <g
                transform={`translate(${toSvg(midP).join(',')})`}
                stroke="white"
                strokeWidth={0.9 * k}
                strokeLinejoin="round"
                paintOrder="stroke"
              >
                <text fontSize={fs * 0.85} textAnchor="middle" y={0.9 * k} fill={colorN(N)}>
                  E{i + 1}: N = {fmt(N, 2)} T
                </text>
                {e.fluye && (
                  <text fontSize={fs * 0.75} textAnchor="middle" y={4.9 * k} fill="#b45309">
                    fluye
                  </text>
                )}
              </g>
            </g>
          )
        })}

        {/* fuerza resistente en nudo 4 */}
        <Flecha p={pos4} d={dF} color={COLOR.fuerza} k={k} />
        {info.activo && <Flecha p={pos4} d={dR} color={COLOR.residual} k={k} />}

        {/* pista: pulso alrededor del nudo 4 hasta que el usuario lo mueve */}
        {!s.nudoTocado && (
          <g pointerEvents="none">
            <circle cx={pos4[0]} cy={-pos4[1]} r={3.2 * k} fill="none" stroke={COLOR.nudo} strokeWidth={2} vectorEffect="non-scaling-stroke">
              <animate attributeName="r" values={`${3.2 * k};${9 * k}`} dur="1.4s" repeatCount="indefinite" />
              <animate attributeName="opacity" values="0.9;0" dur="1.4s" repeatCount="indefinite" />
            </circle>
            <text
              x={pos4[0] - 6 * k}
              y={-pos4[1] + 1.2 * k}
              fontSize={fs * 1.2}
              fontWeight={600}
              textAnchor="end"
              fill="#c2410c"
              stroke="white"
              strokeWidth={0.8 * k}
              paintOrder="stroke"
            >
              arrástreme →
            </text>
          </g>
        )}

        {/* nudo 4 arrastrable */}
        <circle
          cx={pos4[0]}
          cy={-pos4[1]}
          r={3.2 * k}
          fill={COLOR.nudo}
          stroke={COLOR.navy}
          strokeWidth={1.5}
          vectorEffect="non-scaling-stroke"
          className="cursor-grab active:cursor-grabbing"
          data-modo="nudo"
          onPointerDown={onDown}
        />

        {/* manija de giro θ4 (solo 3 GDL) */}
        {s.ngdl === 3 && (
          <g>
            <circle
              cx={pos4[0]}
              cy={-pos4[1]}
              r={rGiro}
              fill="none"
              stroke="#7c3aed"
              strokeOpacity={0.35}
              strokeDasharray="3 3"
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
            <line
              x1={pos4[0]}
              y1={-pos4[1]}
              x2={manija[0]}
              y2={-manija[1]}
              stroke="#7c3aed"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
              pointerEvents="none"
            />
            <circle
              cx={manija[0]}
              cy={-manija[1]}
              r={2.2 * k}
              fill="#7c3aed"
              stroke="white"
              strokeWidth={1.5}
              vectorEffect="non-scaling-stroke"
              className="cursor-grab active:cursor-grabbing"
              data-modo="giro"
              onPointerDown={onDown}
            >
              <title>Arrastre para girar θ₄ (giro ×{kG} en pantalla)</title>
            </circle>
          </g>
        )}
        <text x={pos4[0] + 5 * k} y={-pos4[1] + 6 * k} fontSize={fs * 0.85} fill="#c2410c">
          u₄ = ({fmt(s.u4[0], 4)}, {fmt(s.u4[1], 4)}) cm
          {s.ngdl === 3 && (
            <tspan x={pos4[0] + 5 * k} dy={fs}>
              θ₄ = {fmt(s.u4[2], 5)} rad
            </tspan>
          )}
        </text>
      </svg>

      {/* leyenda */}
      <div className="pointer-events-none absolute top-2 right-2 flex flex-col gap-0.5 rounded-lg bg-white/85 px-2 py-1 text-[11px] text-slate-600 shadow-sm">
        <span><b style={{ color: COLOR.traccion }}>━</b> tracción</span>
        <span><b style={{ color: COLOR.compresion }}>━</b> compresión</span>
        <span><b style={{ color: COLOR.fuerza }}>➜</b> F resistente</span>
        {info.activo && (
          <span><b style={{ color: COLOR.residual }}>➜</b> R = λF − F̃ · <span className="font-mono">{normaR.toExponential(2)}</span> T</span>
        )}
        <span className="text-slate-400">escala {s.escala}×</span>
      </div>

      {/* barra de colores del campo y estado del equilibrio */}
      {info.activo && imagen && (
        <div className="pointer-events-none absolute bottom-7 left-2 flex flex-col gap-1 rounded-lg bg-white/85 px-2 py-1 text-[11px] text-slate-600 shadow-sm">
          <span>
            ‖R(u)‖ [T] · λ = {s.lam.toFixed(3)} · log
          </span>
          <div className="h-2 w-40 rounded-sm" style={{ background: GRADIENTE_VIRIDIS }} />
          <div className="flex w-40 justify-between font-mono text-[10px] text-slate-500">
            <span>≤{imagen.piso.toExponential(0)}</span>
            <span>{imagen.zMax.toExponential(1)}</span>
          </div>
          {info.paso?.ok ? (
            <span>
              <b className="text-yellow-500">★</b>{' '}
              {enEquilibrio ? 'u₄ en equilibrio' : 'solución · suelte cerca para ajustar (S)'}
            </span>
          ) : (
            <span className="text-amber-700">
              Sin equilibrio para λ = {s.lam.toFixed(3)} · mín ‖R‖ ≈ {imagen.zMin.toExponential(2)} T
            </span>
          )}
        </div>
      )}
      <p className="mt-1 shrink-0 text-center text-xs text-slate-400">
        Arrastre el nudo 4 (●) · Flechas del teclado: u₄ ±0.01 cm
        {info.activo ? ' · S: ir a ★' : ''}
        {s.ngdl === 3 ? ' · θ₄: manija morada, rueda o [ ]' : ''} · Shift = paso fino
      </p>
    </div>
  )
}
