// Pestaña "Diagramas": esquemas Basic / Local / Global / All / Final (Haukaas, Fig. 3).
// Las flechas son estáticas (traslaciones rectas, giros en sentido horario positivo);
// en cada actualización solo cambian el valor (3 decimales) y el color:
//   rojo positivo · azul negativo · gris ≈ 0.

import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { RefObject } from 'react'
import type { Estado, Modelo, NGdl } from '../engine/index.ts'
import { fmt } from '../lib/format.ts'

type P = [number, number]

interface Def {
  tipo: 't' | 'r'
  p: P
  num: number
  d?: P // traslación: vector de la flecha
  atras?: boolean // la flecha termina en el nudo (en vez de salir de él)
  lado?: 1 | -1 // giro: etiqueta a la derecha o izquierda
  ancla?: 'start' | 'end' // traslación vertical: etiqueta hacia un lado (evita choques entre nudos)
}

interface Esquema {
  barras: [P, P][]
  apoyos: P[]
  nudos: { p: P; nombre: string; dir: P }[]
  flechas: Def[]
  caja: [number, number, number, number] // x0, y0, x1, y1 (y hacia arriba)
  d: number
  r: number
  fs: number
}

const EX: P = [1, 0]
const EY: P = [0, 1]
const mul = (v: P, s: number): P => [v[0] * s, v[1] * s]
const add = (a: P, b: P): P => [a[0] + b[0], a[1] + b[1]]
// Escala de dibujo: los esquemas se definen con barras de largo 1 y se dibujan ×U, para que
// las letras no queden con tamaños diminutos (algunos navegadores imponen un mínimo).
const U = 100
const sv = ([x, y]: P): P => [x * U, -y * U] // a coordenadas SVG

function color(v: number) {
  if (v > 1e-6) return '#dc2626'
  if (v < -1e-6) return '#2563eb'
  return '#94a3b8'
}

/**
 * Flechas x, y (y giro) de un nudo. Para no tapar las barras, si las barras salen
 * del nudo hacia +x (o +y) la flecha correspondiente se dibuja llegando al nudo.
 * dirBarras: suma de los vectores unitarios nudo → otro extremo de cada barra.
 */
function flechasNudo(
  p: P,
  ngdl: NGdl,
  nums: number[],
  d: number,
  dirBarras: P,
  lado: 1 | -1 = -1,
  anclaY?: 'start' | 'end',
): Def[] {
  const out: Def[] = [
    { tipo: 't', p, num: nums[0], d: mul(EX, d), atras: dirBarras[0] > 0.3 },
    { tipo: 't', p, num: nums[1], d: mul(EY, d), atras: dirBarras[1] > 0.3, ancla: anclaY },
  ]
  if (ngdl === 3) out.push({ tipo: 'r', p, num: nums[2], lado })
  return out
}

// ------------------------------------------------------------------ esquemas (estáticos)
function esquemasElemento(ngdl: NGdl, theta: number): Record<'basic' | 'local' | 'global', Esquema> {
  const d = 0.22
  const r = 0.09
  const fs = 0.062
  const i: P = [0, 0]
  const j: P = [1, 0]

  const basic: Esquema = {
    barras: [[i, j]],
    apoyos: [],
    nudos: [],
    flechas:
      ngdl === 2
        ? [{ tipo: 't', p: j, num: 1, d: mul(EX, d) }]
        : [
            { tipo: 't', p: j, num: 1, d: mul(EX, d) },
            { tipo: 'r', p: i, num: 2, lado: -1 },
            { tipo: 'r', p: j, num: 3, lado: 1 },
          ],
    caja: [-0.55, -0.3, 1.65, 0.3],
    d,
    r,
    fs,
  }

  const local: Esquema = {
    barras: [[i, j]],
    apoyos: [],
    nudos: [],
    flechas:
      ngdl === 2
        ? [
            { tipo: 't', p: i, num: 1, d: mul(EX, d), atras: true },
            { tipo: 't', p: j, num: 2, d: mul(EX, d) },
          ]
        : [...flechasNudo(i, 3, [1, 2, 3], d, [1, 0], -1), ...flechasNudo(j, 3, [4, 5, 6], d, [-1, 0], 1)],
    caja: [-0.75, -0.3, 1.7, 0.42],
    d,
    r,
    fs,
  }

  const jg: P = [Math.cos(theta), Math.sin(theta)]
  const x0 = Math.min(0, jg[0])
  const x1 = Math.max(0, jg[0])
  const y0 = Math.min(0, jg[1])
  const y1 = Math.max(0, jg[1])
  const global: Esquema = {
    barras: [[i, jg]],
    apoyos: [],
    nudos: [],
    flechas: [
      ...flechasNudo(i, ngdl, [1, 2, 3], d, jg, -1),
      ...flechasNudo(jg, ngdl, [ngdl + 1, ngdl + 2, ngdl + 3], d, mul(jg, -1), 1),
    ],
    caja: [x0 - 0.75, y0 - 0.38, x1 + 0.7, y1 + 0.4],
    d,
    r,
    fs,
  }
  return { basic, local, global }
}

function esquemasEstructura(modelo: Modelo, ngdl: NGdl): Record<'all' | 'final', Esquema> {
  const c = modelo.nodos.map((n) => n.coord)
  const xs = c.map((p) => p[0])
  const ys = c.map((p) => p[1])
  const span = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys), 1)
  const pts: P[] = c.map((p) => [(p[0] - Math.min(...xs)) / span, (p[1] - Math.min(...ys)) / span])
  const libre = pts.length - 1
  const barras = pts.slice(0, libre).map((p): [P, P] => [p, pts[libre]])
  const d = 0.14
  const r = 0.055
  const fs = 0.048
  const caja: Esquema['caja'] = [
    Math.min(...pts.map((p) => p[0])) - 0.42,
    Math.min(...pts.map((p) => p[1])) - 0.26,
    Math.max(...pts.map((p) => p[0])) + 0.45,
    Math.max(...pts.map((p) => p[1])) + 0.24,
  ]
  // suma de direcciones unitarias de las barras que llegan a cada nudo
  const dirs: P[] = pts.map(() => [0, 0])
  for (let a = 0; a < libre; a++) {
    const b = libre
    const v: P = [pts[b][0] - pts[a][0], pts[b][1] - pts[a][1]]
    const L = Math.hypot(v[0], v[1]) || 1
    dirs[a] = add(dirs[a], mul(v, 1 / L))
    dirs[b] = add(dirs[b], mul(v, -1 / L))
  }
  const nudos = modelo.nodos.map((n, k) => ({ p: pts[k], nombre: `N${n.name}`, dir: dirs[k] }))

  const all: Esquema = {
    barras,
    apoyos: [],
    nudos,
    // nudos de los extremos: etiqueta vertical hacia afuera, para no chocar con el vecino
    flechas: modelo.nodos.flatMap((n, k) =>
      flechasNudo(
        pts[k],
        ngdl,
        n.idx.map((x) => x + 1),
        d,
        dirs[k],
        -1,
        pts[k][0] < 0.25 ? 'end' : pts[k][0] > 0.75 ? 'start' : undefined,
      ),
    ),
    caja,
    d,
    r,
    fs,
  }
  const final: Esquema = {
    barras,
    apoyos: pts.slice(0, libre),
    nudos: [nudos[libre]],
    flechas: flechasNudo(pts[libre], ngdl, [1, 2, 3], d, dirs[libre], -1),
    caja,
    d,
    r,
    fs,
  }
  return { all, final }
}

// ------------------------------------------------------------------ dibujo
function Punta({ fin, dir, h, w, fill }: { fin: P; dir: P; h: number; w: number; fill: string }) {
  const L = Math.hypot(dir[0], dir[1]) || 1
  const u: P = [dir[0] / L, dir[1] / L]
  const n: P = [-u[1], u[0]]
  const b = add(fin, mul(u, -h))
  const tri = [fin, add(b, mul(n, w)), add(b, mul(n, -w))].map((p) => sv(p).join(',')).join(' ')
  return <polygon points={tri} fill={fill} />
}

function Flecha({ def, valor, e, fs }: { def: Def; valor: number; e: Esquema; fs: number }) {
  const c = color(valor)
  const v = Math.abs(valor) < 5e-4 ? 0 : valor
  const texto = `${def.num}: ${fmt(v, 3)}`
  const h = e.d * 0.28
  const w = e.d * 0.13
  const sw = e.d * 0.05 * U

  if (def.tipo === 't' && def.d) {
    const ini = def.atras ? add(def.p, mul(def.d, -1)) : def.p
    const fin = def.atras ? def.p : add(def.p, def.d)
    const base = add(fin, mul(def.d, -h / e.d))
    const sgn = def.atras ? -1 : 1
    const etiqueta = add(def.p, mul(def.d, sgn * 1.18))
    const dx = sgn * def.d[0]
    const dy = sgn * def.d[1]
    const anchor = def.ancla ?? (dx > 1e-9 ? 'start' : dx < -1e-9 ? 'end' : 'middle')
    const baseline = dy > 1e-9 ? 'auto' : dy < -1e-9 ? 'hanging' : 'middle'
    const [tx, ty] = sv(etiqueta)
    return (
      <g>
        <line x1={sv(ini)[0]} y1={sv(ini)[1]} x2={sv(base)[0]} y2={sv(base)[1]} stroke={c} strokeWidth={sw} />
        <Punta fin={fin} dir={def.d} h={h} w={w} fill={c} />
        <text x={tx} y={ty} fontSize={fs} fill={c} textAnchor={anchor} dominantBaseline={baseline} className="font-mono">
          {texto}
        </text>
      </g>
    )
  }

  // giro horario: arco de 150° a −50°
  const angs = Array.from({ length: 22 }, (_, k) => ((150 - (200 * k) / 21) * Math.PI) / 180)
  const arco = angs.map((a): P => add(def.p, [e.r * Math.cos(a), e.r * Math.sin(a)]))
  const fin = arco[arco.length - 1]
  const dir: P = [fin[0] - arco[arco.length - 3][0], fin[1] - arco[arco.length - 3][1]]
  const lado = def.lado ?? 1
  const [tx, ty] = sv(add(def.p, [0.45 * lado * e.r, -1.4 * e.r]))
  return (
    <g>
      <polyline
        points={arco.slice(0, -2).map((p) => sv(p).join(',')).join(' ')}
        fill="none"
        stroke={c}
        strokeWidth={sw}
      />
      <Punta fin={fin} dir={dir} h={h * 0.8} w={w * 0.9} fill={c} />
      <text x={tx} y={ty} fontSize={fs} fill={c} textAnchor={lado > 0 ? 'start' : 'end'} dominantBaseline="hanging" className="font-mono">
        {texto}
      </text>
    </g>
  )
}

function Apoyo({ p, ngdl, s }: { p: P; ngdl: NGdl; s: number }) {
  const [x, y] = sv(p)
  if (ngdl === 2) {
    return <polygon points={`${x},${y} ${x - s},${y - 1.5 * s} ${x + s},${y - 1.5 * s}`} fill="#071b2b" />
  }
  return (
    <g stroke="#071b2b">
      <line x1={x - 1.6 * s} y1={y} x2={x + 1.6 * s} y2={y} strokeWidth={s * 0.5} />
      {[-1.2, -0.4, 0.4, 1.2].map((t) => (
        <line key={t} x1={x + t * s} y1={y} x2={x + (t + 0.5) * s} y2={y - 0.7 * s} strokeWidth={s * 0.15} />
      ))}
    </g>
  )
}

/** pixeles por unidad SVG del dibujo ya renderizado (para letras de tamaño fijo en pantalla) */
function usePxPorUnidad(ref: RefObject<SVGSVGElement | null>, vbW: number, vbH: number) {
  const [px, setPx] = useState<number | null>(null)
  useLayoutEffect(() => {
    const svg = ref.current
    if (!svg) return
    const medir = () => {
      const r = svg.getBoundingClientRect()
      if (r.width > 0 && r.height > 0) setPx(Math.min(r.width / vbW, r.height / vbH))
    }
    const ro = new ResizeObserver(medir) // también avisa al empezar a observar
    ro.observe(svg)
    return () => ro.disconnect()
  }, [ref, vbW, vbH])
  return px
}

const LETRA_PX = 10.5 // tamaño de las etiquetas en pantalla (esquemas del elemento)
const LETRA_PX_ESTRUCTURA = 9.5 // ALL / FINAL: más nudos en el mismo ancho

function Diagrama({
  titulo,
  sub,
  e,
  valores,
  ngdl,
  maxAlto,
  letraPx = LETRA_PX,
  className = '',
}: {
  titulo: string
  sub: string
  e: Esquema
  valores: number[]
  ngdl: NGdl
  maxAlto: string
  letraPx?: number
  className?: string
}) {
  const [x0, y0, x1, y1] = e.caja
  const ref = useRef<SVGSVGElement>(null)
  const vbW = (x1 - x0) * U
  const vbH = (y1 - y0) * U
  const px = usePxPorUnidad(ref, vbW, vbH)
  const fs = px ? letraPx / px : e.fs * U
  return (
    <figure className={`rounded-xl border border-slate-200 bg-white px-2 pt-1.5 pb-1 ${className}`}>
      <figcaption className="mb-1 flex items-baseline justify-between px-1">
        <span className="text-xs font-semibold tracking-wide text-navy">{titulo}</span>
        <span className="font-mono text-[11px] text-slate-400">{sub}</span>
      </figcaption>
      <svg
        ref={ref}
        viewBox={`${x0 * U} ${-y1 * U} ${vbW} ${vbH}`}
        className={`mx-auto block h-auto w-[calc(100%-1.5rem)] overflow-visible ${maxAlto}`}
      >
        {e.barras.map(([a, b], k) => (
          <line
            key={k}
            x1={sv(a)[0]}
            y1={sv(a)[1]}
            x2={sv(b)[0]}
            y2={sv(b)[1]}
            stroke="#0f172a"
            strokeWidth={e.d * 0.12 * U}
            strokeLinecap="round"
          />
        ))}
        {e.apoyos.map((p, k) => (
          <Apoyo key={k} p={p} ngdl={ngdl} s={e.d * 0.35 * U} />
        ))}
        {e.nudos.map((n) => {
          const arriba = n.dir[1] < 0 // barras hacia abajo → nombre arriba a la izquierda
          return (
            <text
              key={n.nombre}
              x={sv(n.p)[0] - e.d * 0.3 * U}
              y={sv(n.p)[1] - (arriba ? e.d * 0.3 * U : 0)}
              fontSize={fs * 0.9}
              fill="#94a3b8"
              textAnchor="end"
              dominantBaseline={arriba ? 'auto' : 'middle'}
            >
              {n.nombre}
            </text>
          )
        })}
        {e.flechas.map((f, k) => (
          <Flecha key={k} def={f} valor={valores[k] ?? 0} e={e} fs={fs} />
        ))}
      </svg>
    </figure>
  )
}

export function DofDiagrams({ modelo, estado, k }: { modelo: Modelo; estado: Estado; k: number }) {
  const ngdl = estado.ngdl
  const ele = modelo.elementos[k]
  const el = useMemo(() => esquemasElemento(ngdl, ele.theta), [ngdl, ele.theta])
  const st = useMemo(() => esquemasEstructura(modelo, ngdl), [modelo, ngdl])
  const e = estado.elementos[k]

  return (
    <div className="flex flex-col gap-2">
      <p className="text-xs text-slate-500">
        Elemento {k + 1} · fuerzas en T y T·cm ·{' '}
        <span className="text-red-600">+</span> / <span className="text-blue-600">−</span>
      </p>
      {/* xl: 2 columnas (Basic|Local, Global|Final) y All a todo el ancho → los 5 en una vista */}
      <div data-diagramas className="grid gap-2 xl:grid-cols-2">
        <Diagrama titulo="BASIC" sub="qb" e={el.basic} valores={e.qb} ngdl={ngdl} maxAlto="max-h-24" />
        <Diagrama titulo="LOCAL" sub="pl" e={el.local} valores={e.pl} ngdl={ngdl} maxAlto="max-h-28" />
        <Diagrama
          titulo="GLOBAL"
          sub={`Fg · θ = ${fmt(ele.thetaDegrees, 1)}°`}
          e={el.global}
          valores={e.fg}
          ngdl={ngdl}
          maxAlto="max-h-[180px]"
        />
        <Diagrama
          titulo="FINAL"
          sub="Ff"
          e={st.final}
          valores={estado.Ff}
          ngdl={ngdl}
          maxAlto="max-h-[180px]"
          letraPx={LETRA_PX_ESTRUCTURA}
        />
        <Diagrama
          titulo="ALL"
          sub="Fa (con reacciones)"
          e={st.all}
          valores={estado.Fa}
          ngdl={ngdl}
          maxAlto="max-h-[270px]"
          letraPx={LETRA_PX_ESTRUCTURA}
          className="xl:col-span-2"
        />
      </div>
    </div>
  )
}
