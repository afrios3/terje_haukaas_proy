// Cálculo de estados Básico → Local → Global → All → Final, pushover y deformada.
// Port de las funciones de gui_armadura.py (construir_modelo, calcular_estados,
// curva_pushover, curva_deformada).
//
// Cálculo eficiente (Haukaas, "Stiffness Matrix Assembly"): no se ensambla ninguna
// matriz de rigidez. Para cada elemento:
//   ul = Tlg ug → ub = Tbl ul → qb = kb ub → pl = Tblᵀ qb → Fg = Tlgᵀ pl
// y Global → All → Final se hace con el arreglo ID (node.idx):
//   Fa[idx] += Fg,   Ff = Fa[gdl libres]

import { Element } from './element.ts'
import type { Vec } from './linalg.ts'
import { zeros } from './linalg.ts'
import type { NGdl } from './node.ts'
import { Node } from './node.ts'

export const COORD_APOYOS: [number, number][] = [
  [0, 0],
  [150, 0],
  [300, 0],
]
export const NUDO_LIBRE = 4

export interface ModelParams {
  A: number // cm²
  E: number // T/cm²
  I: number // cm⁴
  fy: number // T/cm²
  ngdl: NGdl
  x4: number // cm
  y4: number // cm
}

export interface Modelo {
  nodos: Node[]
  elementos: Element[]
}

export interface EstadoElemento {
  ele: Element
  idx: number[]
  ug: Vec
  ul: Vec
  ub: Vec
  qb: Vec
  pl: Vec
  fg: Vec
  fluye: boolean
  Ny: number
}

export interface Estado {
  ngdl: NGdl
  ndofAll: number
  ua: Vec
  Fa: Vec
  libres: number[]
  fijos: number[]
  uf: Vec
  Ff: Vec
  elementos: EstadoElemento[]
}

/** Crea nudos (1-3 apoyos, 4 libre) y los 3 elementos apoyo → nudo 4. */
export function construirModelo(p: ModelParams): Modelo {
  const nodos = COORD_APOYOS.map((c, k) => new Node(k + 1, c, p.ngdl))
  const nudo4 = new Node(NUDO_LIBRE, [p.x4, p.y4], p.ngdl)
  nodos.push(nudo4)
  const elementos = nodos
    .slice(0, 3)
    .map((n, k) => new Element(n, nudo4, { name: k + 1, A: p.A, E: p.E, I: p.I, fy: p.fy }))
  return { nodos, elementos }
}

/**
 * Recorre Global → Local → Básico → Local → Global por elemento (solo kb)
 * y arma All / Final con el arreglo ID.
 * limitarFy: |N| ≤ fy·A sobre la componente axial qb[0] (sin memoria, carga monótona).
 */
export function calcularEstados(modelo: Modelo, u4: Vec, limitarFy = true): Estado {
  const { nodos, elementos } = modelo
  const ngdl = nodos[0].ngdl
  const nudo4 = nodos[nodos.length - 1]

  const ndofAll = nodos.reduce((s, n) => s + n.ngdl, 0)
  const ua = zeros(ndofAll)
  nudo4.idx.forEach((d, k) => (ua[d] = u4[k] ?? 0)) // apoyos con u = 0
  const Fa = zeros(ndofAll)

  const porElemento: EstadoElemento[] = elementos.map((ele) => {
    const idx = ele.idx // arreglo ID (base 0)
    const ug = idx.map((d) => ua[d]) // Global  (Tga ua, sin matriz)
    const ul = ele.getLDisp(ug) // Local   = Tlg ug
    const ub = ele.getBDisp(ul) // Básico  = Tbl ul
    const qb = ele.getBForce(ub) // Básico  = kb ub
    const Ny = ele.fy * ele.A
    const fluye = limitarFy && Math.abs(qb[0]) > Ny
    if (fluye) qb[0] = Math.sign(qb[0]) * Ny
    const pl = ele.getLForce(qb) // Local   = Tblᵀ qb
    const fg = ele.getGForce(pl) // Global  = Tlgᵀ pl
    idx.forEach((d, k) => (Fa[d] += fg[k])) // All = Σ Tgaᵀ Fg (ID array)
    return { ele, idx, ug, ul, ub, qb, pl, fg, fluye, Ny }
  })

  const libres = [...nudo4.idx] // Final = Tafᵀ (·), sin matriz
  const fijos = Array.from({ length: ndofAll }, (_, k) => k).filter((k) => !libres.includes(k))
  return {
    ngdl,
    ndofAll,
    ua,
    Fa,
    libres,
    fijos,
    uf: libres.map((d) => ua[d]),
    Ff: libres.map((d) => Fa[d]),
    elementos: porElemento,
  }
}

export interface Pushover {
  u: Vec
  F: Vec
  /** primera fluencia por elemento (índice 0..2): [u, F] */
  primera: Map<number, [number, number]>
}

/** Camino proporcional u(λ) = λ·u4, λ ∈ [0, 1]. comp: 0 ux, 1 uy, 2 θ. */
export function curvaPushover(
  modelo: Modelo,
  u4: Vec,
  comp: number,
  n = 80,
  limitarFy = true,
): Pushover {
  const u: Vec = []
  const F: Vec = []
  const primera = new Map<number, [number, number]>()
  for (let i = 0; i < n; i++) {
    const lam = n === 1 ? 1 : i / (n - 1)
    const est = calcularEstados(
      modelo,
      u4.map((v) => lam * v),
      limitarFy,
    )
    u.push(lam * u4[comp])
    F.push(est.Ff[comp])
    est.elementos.forEach((e, k) => {
      if (e.fluye && !primera.has(k)) primera.set(k, [u[u.length - 1], F[F.length - 1]])
    })
  }
  return { u, F, primera }
}

/**
 * Puntos de la barra deformada (coordenadas globales).
 * 2 GDL: recta. 3 GDL: axial lineal + Hermite (giro horario positivo → dv/dx = -θ).
 */
export function curvaDeformada(e: EstadoElemento, escala: number, n = 30): [number, number][] {
  const ele = e.ele
  const [xi, yi] = ele.nodeI.coord
  const [xj, yj] = ele.nodeJ.coord
  if (ele.ngdl === 2) {
    const ug = e.ug
    return [
      [xi + escala * ug[0], yi + escala * ug[1]],
      [xj + escala * ug[2], yj + escala * ug[3]],
    ]
  }
  const L = ele.length
  const c = Math.cos(ele.theta)
  const s = Math.sin(ele.theta)
  const ul = e.ul
  const [uaI, vI, thI] = [ul[0], ul[1], -ul[2]]
  const [uaJ, vJ, thJ] = [ul[3], ul[4], -ul[5]]
  const pts: [number, number][] = []
  for (let k = 0; k < n; k++) {
    const x = k / (n - 1)
    const v =
      (1 - 3 * x ** 2 + 2 * x ** 3) * vI +
      L * (x - 2 * x ** 2 + x ** 3) * thI +
      (3 * x ** 2 - 2 * x ** 3) * vJ +
      L * (-(x ** 2) + x ** 3) * thJ
    const ua = (1 - x) * uaI + x * uaJ
    const xl = x * L + escala * ua
    const yl = escala * v
    pts.push([xi + xl * c - yl * s, yi + xl * s + yl * c])
  }
  return pts
}
