import { existsSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import {
  Element,
  Node,
  calcularEstados,
  caminoEquilibrio,
  campoResidual,
  construirModelo,
  curvaPushover,
  fResistente,
  kTangente,
  norma,
  residual,
  resolver,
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

  it('backbone b = 0: |N| ≤ fy·A y marca fluencia', () => {
    const m = construirModelo({ ...PROPS, ngdl: 2, x4: 150, y4: -300 })
    const est = calcularEstados(m, [0.3, -1.0], true, 0)
    for (const e of est.elementos) {
      expect(Math.abs(e.qb[0])).toBeLessThanOrEqual(e.Ny + 1e-12)
    }
    expect(est.elementos.some((e) => e.fluye)).toBe(true)
  })

  it('backbone b = 1 equivale a elástico', () => {
    const m = construirModelo({ ...PROPS, ngdl: 2, x4: 150, y4: -300 })
    cerca(calcularEstados(m, [2, -3], true, 1).Ff, calcularEstados(m, [2, -3], false).Ff)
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
  b?: number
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
    const nombre = `${c.ngdl} GDL, nudo4=(${c.x4}, ${c.y4}), u4=[${c.u4}], backbone ${c.limitar_fy ? `b=${c.b ?? 0.02}` : 'no'}`
    it(nombre, () => {
      const m = construirModelo({ ...ref.props, ngdl: c.ngdl, x4: c.x4, y4: c.y4 })
      const est = calcularEstados(m, c.u4, c.limitar_fy, c.b ?? 0.02)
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

// ------------------------------------------------------------------ no lineal
describe('Residual y Newton-Raphson', () => {
  const m = construirModelo({ ...PROPS, ngdl: 2, x4: 150, y4: -300 })

  it('F̃(u) = Ff de calcularEstados y R = λF − F̃', () => {
    for (const u of [[0.5, -0.3], [5, -3], [-2, 1]]) {
      cerca(fResistente(m, u), calcularEstados(m, u).Ff)
      const R = residual(m, u, 0.7, [20, -240])
      cerca(R, [0.7 * 20, 0.7 * -240].map((f, k) => f - fResistente(m, u)[k]))
    }
  })

  it('K_t elástica = [[60.788, 0], [0, 413.062]]', () => {
    cerca(kTangente(m, [0, 0]), [[60.78831044840755, 0], [0, 413.06173479363014]], 1e-9)
  })

  it('K_t = derivada numérica de F̃ (fuera de los quiebres)', () => {
    const u = [3, -2]
    const h = 1e-6
    const K = kTangente(m, u)
    for (let j = 0; j < 2; j++) {
      const up = [...u]
      up[j] += h
      const um = [...u]
      um[j] -= h
      const Fp = fResistente(m, up)
      const Fm = fResistente(m, um)
      for (let i = 0; i < 2; i++) expect(K[i][j]).toBeCloseTo((Fp[i] - Fm[i]) / (2 * h), 4)
    }
  })

  it('resolver: solución y singularidad', () => {
    cerca(resolver([[2, 1], [1, 3]], [3, 5])!, [0.8, 1.4])
    expect(resolver([[0, 0], [0, 0]], [1, 1])).toBeNull()
    expect(resolver([[1, 2], [2, 4]], [1, 1])).toBeNull()
  })

  it('camino F=(20,−240), b=0.02: u(λ=1) = (5.6920, −3.2702), 2 iteraciones en λ=0.9', () => {
    const p = caminoEquilibrio(m, [20, -240], { nPasos: 10 })
    expect(p).toHaveLength(10)
    expect(p.every((s) => s.ok)).toBe(true)
    expect(p[8].iters.length - 1).toBe(2)
    expect(p[9].u[0]).toBeCloseTo(5.692, 3)
    expect(p[9].u[1]).toBeCloseTo(-3.2702, 3)
    expect(norma(residual(m, p[9].u, 1, [20, -240]))).toBeLessThan(1e-6)
  })

  it('NR modificado (K inicial): 766 y 828 iteraciones en λ = 0.9 y 1.0', () => {
    const p = caminoEquilibrio(m, [20, -240], { nPasos: 10, metodo: 'inicial', maxIt: 5000 })
    expect(p[8].iters.length - 1).toBe(766)
    expect(p[9].iters.length - 1).toBe(828)
  })

  it('b = 0, F=(20,−300): sin equilibrio, el camino se detiene (singular)', () => {
    const p = caminoEquilibrio(m, [20, -300], { nPasos: 20, b: 0 })
    expect(p.at(-1)!.ok).toBe(false)
    expect(p.at(-1)!.motivo).toBe('singular')
    expect(p.at(-1)!.lam).toBeCloseTo(0.75, 12)
  })

  it('campo: grilla n×n, centro y valor = ‖R‖', () => {
    const c = campoResidual(m, 1, [20, -240], [1, -1], [2, 3], 5)
    expect(c.ux).toHaveLength(5)
    expect(c.z).toHaveLength(5)
    cerca([c.ux[0], c.ux[4], c.uy[0], c.uy[4]], [-1, 3, -4, 2])
    expect(c.z[2][2]).toBeCloseTo(norma(residual(m, [1, -1], 1, [20, -240])), 12)
  })
})

interface CaminoRef {
  F_ref: number[]
  limitar_fy: boolean
  b: number
  n_pasos: number
  metodo: 'tangente' | 'inicial'
  max_it: number
  pasos: { lam: number; u: number[]; n_iter: number; norma_final: number; ok: boolean; motivo: string | null }[]
}
interface CampoRef {
  lam: number
  F_ref: number[]
  b: number
  u: number[]
  norma: number
}

describe.skipIf(!hayReferencia)('Newton y campo TS = Python (referencia.json)', () => {
  const ref = hayReferencia
    ? (JSON.parse(readFileSync(RUTA, 'utf-8')) as { props: typeof PROPS; newton?: CaminoRef[]; campo?: CampoRef[] })
    : { props: PROPS }
  const m = construirModelo({ ...ref.props, ngdl: 2, x4: 150, y4: -300 })

  for (const c of ref.newton ?? []) {
    it(`NR ${c.metodo}, F=[${c.F_ref}], b=${c.limitar_fy ? c.b : 'elástico'}, ${c.n_pasos} pasos`, () => {
      const p = caminoEquilibrio(m, c.F_ref, {
        limitarFy: c.limitar_fy,
        b: c.b,
        nPasos: c.n_pasos,
        metodo: c.metodo,
        maxIt: c.max_it,
      })
      expect(p).toHaveLength(c.pasos.length)
      p.forEach((s, k) => {
        const e = c.pasos[k]
        expect(s.lam).toBeCloseTo(e.lam, 12)
        expect(s.ok).toBe(e.ok)
        expect(s.iters.length - 1).toBe(e.n_iter)
        cerca(s.u, e.u, 1e-7)
        if (!e.ok) expect(s.motivo).toBe(e.motivo)
      })
    })
  }

  for (const c of ref.campo ?? []) {
    it(`‖R‖ en u=[${c.u}], λ=${c.lam}, b=${c.b}`, () => {
      expect(norma(residual(m, c.u, c.lam, c.F_ref, true, c.b))).toBeCloseTo(c.norma, 8)
    })
  }
})
