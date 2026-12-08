import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  Element,
  Node,
  calcularEstados,
  construirModelo,
  curvaPushover,
  matMul,
  matVec,
  transpose,
} from '../src/engine/index.ts'
import type { Mat, NGdl, Vec } from '../src/engine/index.ts'

const PROPS = { A: 25, E: 2038.901916, I: 1000, fy: 3.5 }
const TOL = 1e-9

function cerca(a: Vec | Mat, b: Vec | Mat, tol = TOL) {
  const fa = (a as number[]).flat(2) as number[]
  const fb = (b as number[]).flat(2) as number[]
  expect(fa.length).toBe(fb.length)
  fa.forEach((v, k) => {
    const escala = Math.max(1, Math.abs(fb[k]))
    expect(Math.abs(v - fb[k]) / escala).toBeLessThan(tol)
  })
}

// ------------------------------------------------------------------ Haukaas
describe('Matrices de transformación (Haukaas)', () => {
  // elemento central de la Fig. 3: nudos 2 y 3, gdl 4..9 de 12
  const n2 = new Node(2, [0, 3], 3)
  const n3 = new Node(3, [3, 6], 3)
  const e = new Element(n2, n3, { E: 1, A: 1, I: 1 })

  it('Ec. (16): arreglo ID = gdl 4..9', () => {
    expect(e.idx).toEqual([3, 4, 5, 6, 7, 8])
  })

  it('Ec. (14): Tbg = Tbl·Tlg', () => {
    const cx = Math.cos(e.theta)
    const cy = Math.sin(e.theta)
    const L = e.length
    const ref = [
      [-cx, -cy, 0, cx, cy, 0],
      [cy / L, -cx / L, 1, -cy / L, cx / L, 0],
      [cy / L, -cx / L, 0, -cy / L, cx / L, 1],
    ]
    cerca(matMul(e.getTbl(), e.getTlg()), ref)
  })

  it('cuerpo rígido (giro horario positivo) → ub = 0', () => {
    const a = 0.01
    const L = e.length
    cerca(matVec(e.getTbl(), [0, 0, -a, 0, a * L, -a]), [0, 0, 0])
  })

  it('armadura: Tbl = [-1, 1], Tlg 2x4', () => {
    const t = new Element(new Node(1, [0, 0], 2), new Node(2, [4, 3], 2), { E: 1, A: 1 })
    expect(t.getTbl()).toEqual([[-1, 1]])
    cerca(t.getTlg(), [
      [0.8, 0.6, 0, 0],
      [0, 0, 0.8, 0.6],
    ])
  })
})

// ------------------------------------------------------------------ equilibrio
describe('Equilibrio y simetría', () => {
  for (const ngdl of [2, 3] as NGdl[]) {
    it(`${ngdl} GDL: Σ Fx = Σ Fy = 0 en All`, () => {
      const m = construirModelo({ ...PROPS, ngdl, x4: 150, y4: -300 })
      const u4 = ngdl === 2 ? [0.5, -0.3] : [0.5, -0.3, 0.002]
      const est = calcularEstados(m, u4, false)
      const sx = m.nodos.reduce((s, n) => s + est.Fa[n.idx[0]], 0)
      const sy = m.nodos.reduce((s, n) => s + est.Fa[n.idx[1]], 0)
      expect(Math.abs(sx)).toBeLessThan(1e-9)
      expect(Math.abs(sy)).toBeLessThan(1e-9)
    })

    it(`${ngdl} GDL: Ff = Kf·uf (rigidez ensamblada solo para verificar)`, () => {
      const m = construirModelo({ ...PROPS, ngdl, x4: 200, y4: -250 })
      const u4 = ngdl === 2 ? [0.2, -0.1] : [0.2, -0.1, 0.001]
      const est = calcularEstados(m, u4, false)
      const n = est.ndofAll
      const K: Mat = Array.from({ length: n }, () => new Array<number>(n).fill(0))
      for (const e of m.elementos) {
        const T = matMul(e.getTbl(), e.getTlg())
        const Kg = matMul(matMul(transpose(T), e.getStiffness()), T)
        e.idx.forEach((a, i) => e.idx.forEach((b, j) => (K[a][b] += Kg[i][j])))
      }
      const Kf = est.libres.map((a) => est.libres.map((b) => K[a][b]))
      cerca(est.Ff, matVec(Kf, u4), 1e-9)
    })
  }

  it('límite fy·A: |N| ≤ fy·A y marca fluencia', () => {
    const m = construirModelo({ ...PROPS, ngdl: 2, x4: 150, y4: -300 })
    const est = calcularEstados(m, [0.3, -1.0], true)
    for (const e of est.elementos) {
      expect(Math.abs(e.qb[0])).toBeLessThanOrEqual(e.Ny + 1e-12)
    }
    expect(est.elementos.some((e) => e.fluye)).toBe(true)
  })

  it('pushover: empieza en 0 y termina en el estado actual', () => {
    const m = construirModelo({ ...PROPS, ngdl: 2, x4: 150, y4: -300 })
    const u4 = [0.3, -1.0]
    const po = curvaPushover(m, u4, 1, 50, true)
    expect(po.u[0]).toBeCloseTo(0, 12) // 0·(-1) = -0 en JS; toBe(0) distingue -0 de +0
    expect(po.F[0]).toBeCloseTo(0, 12)
    expect(po.u.at(-1)).toBeCloseTo(-1.0, 12)
    expect(po.F.at(-1)).toBeCloseTo(calcularEstados(m, u4, true).Ff[1], 9)
  })
})

// ------------------------------------------------------------------ contra Python
interface Caso {
  ngdl: NGdl
  x4: number
  y4: number
  u4: number[]
  limitar_fy: boolean
  esperado: {
    ua: number[]
    Fa: number[]
    libres: number[]
    uf: number[]
    Ff: number[]
    elementos: {
      idx: number[]
      L: number
      theta: number
      Tbl: Mat
      Tlg: Mat
      kb: Mat
      ug: Vec
      ul: Vec
      ub: Vec
      qb: Vec
      pl: Vec
      fg: Vec
      fluye: boolean
    }[]
  }
}

const RUTA = new URL('./fixtures/referencia.json', import.meta.url)
const hayReferencia = existsSync(RUTA)

describe.skipIf(!hayReferencia)('Motor TS = motor.py (referencia.json)', () => {
  const ref = hayReferencia
    ? (JSON.parse(readFileSync(RUTA, 'utf-8')) as { props: typeof PROPS; casos: Caso[] })
    : { props: PROPS, casos: [] as Caso[] }

  for (const c of ref.casos) {
    const nombre = `${c.ngdl} GDL, nudo4=(${c.x4}, ${c.y4}), u4=[${c.u4}], fy ${c.limitar_fy ? 'sí' : 'no'}`
    it(nombre, () => {
      const m = construirModelo({ ...ref.props, ngdl: c.ngdl, x4: c.x4, y4: c.y4 })
      const est = calcularEstados(m, c.u4, c.limitar_fy)
      const esp = c.esperado

      est.elementos.forEach((e, k) => {
        const p = esp.elementos[k]
        expect(e.idx).toEqual(p.idx)
        cerca([e.ele.length, e.ele.theta], [p.L, p.theta])
        cerca(e.ele.getTbl(), p.Tbl)
        cerca(e.ele.getTlg(), p.Tlg)
        cerca(e.ele.getStiffness(), p.kb)
        for (const campo of ['ug', 'ul', 'ub', 'qb', 'pl', 'fg'] as const) cerca(e[campo], p[campo])
        expect(e.fluye).toBe(p.fluye)
      })
      cerca(est.ua, esp.ua)
      cerca(est.Fa, esp.Fa)
      expect(est.libres).toEqual(esp.libres)
      cerca(est.uf, esp.uf)
      cerca(est.Ff, esp.Ff)
    })
  }
})
