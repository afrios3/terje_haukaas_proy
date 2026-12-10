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
import type { Mat, Vec } from './linalg.ts'
import { matMul, transpose, zeros, zerosMat } from './linalg.ts'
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

/** b efectivo: con backbone activa el b dado, sin ella elástico (b = 1). */
export function bEfectivo(b: number, limitarFy: boolean): number {
  return limitarFy ? b : 1
}

/** rigidez axial k = E·A/L */
export function kAxial(ele: Element): number {
  return (ele.E * ele.A) / ele.length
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
 * limitarFy: backbone bilineal con endurecimiento b en la axial (sin memoria, carga monótona);
 * desactivado → elástico (b efectivo = 1).
 */
export function calcularEstados(modelo: Modelo, u4: Vec, limitarFy = true, b = 0.02): Estado {
  const bEf = bEfectivo(b, limitarFy)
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
    const qb = ele.getBForce(ub, bEf) // Básico  = backbone(ub)
    const Ny = ele.fy * ele.A
    const fluye = limitarFy && Math.abs(ub[0]) > Ny / kAxial(ele)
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
  b = 0.02,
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
      b,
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

// ============================================================ no lineal: residual y Newton-Raphson

/** F̃(u): fuerza resistente en los GDL libres del nudo 4 (configuración Final). */
export function fResistente(modelo: Modelo, u4: Vec, limitarFy = true, b = 0.02): Vec {
  const bEf = bEfectivo(b, limitarFy)
  const nudo4 = modelo.nodos[modelo.nodos.length - 1]
  const ng = nudo4.ngdl
  const F = zeros(ng)
  for (const ele of modelo.elementos) {
    // nudo i = apoyo (u = 0), nudo j = nudo 4
    const ug = [...zeros(ng), ...u4.slice(0, ng)]
    const fg = ele.getFgFromUg(ug, bEf)
    for (let k = 0; k < ng; k++) F[k] += fg[ng + k]
  }
  return F
}

/** R(u) = λ·F_ref − F̃(u) */
export function residual(modelo: Modelo, u4: Vec, lam: number, Fref: Vec, limitarFy = true, b = 0.02): Vec {
  const Fr = fResistente(modelo, u4, limitarFy, b)
  return Fr.map((f, k) => lam * (Fref[k] ?? 0) - f)
}

export function norma(v: Vec): number {
  return Math.sqrt(v.reduce((s, x) => s + x * x, 0))
}

/**
 * K_t = Σ Tbgᵀ·k_t·Tbg (bloque del nudo 4), Tbg = Tbl·Tlg.
 * k_t = kb con la axial reemplazada por la pendiente de la backbone (k o b·k).
 */
export function kTangente(modelo: Modelo, u4: Vec, limitarFy = true, b = 0.02): Mat {
  const bEf = bEfectivo(b, limitarFy)
  const nudo4 = modelo.nodos[modelo.nodos.length - 1]
  const ng = nudo4.ngdl
  const K = zerosMat(ng, ng)
  for (const ele of modelo.elementos) {
    const ug = [...zeros(ng), ...u4.slice(0, ng)]
    const ub = ele.getBDisp(ele.getLDisp(ug))
    const k = kAxial(ele)
    const uy = (ele.fy * ele.A) / k
    const kt = ele.getStiffness().map((f) => [...f])
    if (Math.abs(ub[0]) > uy) kt[0][0] = bEf * k
    const Tbg = matMul(ele.getTbl(), ele.getTlg())
    const Ke = matMul(matMul(transpose(Tbg), kt), Tbg)
    for (let i = 0; i < ng; i++) for (let j = 0; j < ng; j++) K[i][j] += Ke[ng + i][ng + j]
  }
  return K
}

/**
 * Resuelve K·x = r (eliminación gaussiana con pivoteo parcial).
 * Devuelve null si K es singular: |pivote| < 1e-12·max|K|.
 */
export function resolver(K: Mat, r: Vec): Vec | null {
  const n = r.length
  const A = K.map((f, i) => [...f, r[i]])
  const escala = Math.max(...K.flat().map(Math.abs))
  if (!(escala > 0)) return null
  for (let c = 0; c < n; c++) {
    let p = c
    for (let i = c + 1; i < n; i++) if (Math.abs(A[i][c]) > Math.abs(A[p][c])) p = i
    if (Math.abs(A[p][c]) < 1e-12 * escala) return null
    ;[A[c], A[p]] = [A[p], A[c]]
    for (let i = c + 1; i < n; i++) {
      const m = A[i][c] / A[c][c]
      for (let j = c; j <= n; j++) A[i][j] -= m * A[c][j]
    }
  }
  const x = zeros(n)
  for (let i = n - 1; i >= 0; i--) {
    let s = A[i][n]
    for (let j = i + 1; j < n; j++) s -= A[i][j] * x[j]
    x[i] = s / A[i][i]
  }
  return x
}

export type MetodoNR = 'tangente' | 'inicial'

export interface OpcionesNR {
  limitarFy?: boolean
  b?: number
  /** pasos de carga λ (por defecto i/nPasos, i = 1..nPasos) */
  lams?: number[]
  nPasos?: number
  tol?: number
  maxIt?: number
  /** 'tangente': K_t(u) en cada iteración · 'inicial': NR modificado con K(0) */
  metodo?: MetodoNR
}

export interface PasoNR {
  lam: number
  u: Vec
  /** iteraciones u_0, u_1, … (u_0 = solución del paso anterior) */
  iters: Vec[]
  /** ‖R‖ en cada iterado evaluado */
  normas: number[]
  ok: boolean
  /** 'singular' si K no se pudo invertir, 'maxIt' si no convergió */
  motivo?: 'singular' | 'maxIt'
}

export function lamsUniformes(nPasos: number): number[] {
  return Array.from({ length: nPasos }, (_, i) => (i + 1) / nPasos)
}

/**
 * Newton-Raphson con control de cargas (pseudo-tiempo λ), continuación desde el u anterior.
 * El camino se detiene en el primer paso que no converge (mecanismo / sin equilibrio).
 */
export function caminoEquilibrio(modelo: Modelo, Fref: Vec, op: OpcionesNR = {}): PasoNR[] {
  const limitarFy = op.limitarFy ?? true
  const b = op.b ?? 0.02
  const tol = op.tol ?? 1e-6
  const maxIt = op.maxIt ?? 50
  const metodo = op.metodo ?? 'tangente'
  const lams = op.lams ?? lamsUniformes(op.nPasos ?? 10)
  const ng = modelo.nodos[modelo.nodos.length - 1].ngdl
  const K0 = metodo === 'inicial' ? kTangente(modelo, zeros(ng), limitarFy, b) : null
  let u = zeros(ng)
  const pasos: PasoNR[] = []
  for (const lam of lams) {
    const iters: Vec[] = [[...u]]
    const normas: number[] = []
    let ok = false
    let motivo: PasoNR['motivo'] = 'maxIt'
    for (let it = 0; it < maxIt; it++) {
      const R = residual(modelo, u, lam, Fref, limitarFy, b)
      const nR = norma(R)
      normas.push(nR)
      if (nR < tol) {
        ok = true
        break
      }
      const du = resolver(K0 ?? kTangente(modelo, u, limitarFy, b), R)
      if (!du) {
        motivo = 'singular'
        break
      }
      u = u.map((v, k) => v + du[k])
      iters.push([...u])
    }
    pasos.push(ok ? { lam, u: [...u], iters, normas, ok } : { lam, u: [...u], iters, normas, ok, motivo })
    if (!ok) break
  }
  return pasos
}

export interface CampoResidual {
  ux: number[]
  uy: number[]
  /** z[i][j] = ‖R(ux[j], uy[i])‖ */
  z: number[][]
}

/** ‖R(u)‖ = ‖λ·F_ref − F̃(u)‖ en una grilla n×n centrada en `centro` ± `rango` (2 GDL: ux, uy). */
export function campoResidual(
  modelo: Modelo,
  lam: number,
  Fref: Vec,
  centro: [number, number],
  rango: [number, number],
  n = 41,
  limitarFy = true,
  b = 0.02,
): CampoResidual {
  const lin = (c: number, r: number) =>
    Array.from({ length: n }, (_, k) => (n === 1 ? c : c - r + (2 * r * k) / (n - 1)))
  const ux = lin(centro[0], rango[0])
  const uy = lin(centro[1], rango[1])
  const ng = modelo.nodos[modelo.nodos.length - 1].ngdl
  const z = uy.map((y) =>
    ux.map((x) => {
      const u4 = ng === 2 ? [x, y] : [x, y, 0]
      return norma(residual(modelo, u4, lam, Fref, limitarFy, b))
    }),
  )
  return { ux, uy, z }
}
