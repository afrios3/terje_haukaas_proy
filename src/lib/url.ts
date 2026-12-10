// Estado en la URL: #/?A=25&E=2038.9&I=1000&fy=3.5&g=2&x4=150&y4=-300&esc=20&u=0.3,-1&lim=1&b=0.02
//   &F=20,-240&tol=1e-6&np=20&m=t&it=50&lam=1&rg=4,4&cr=1&po=1&c=1&e=0&v=t&pi=p&da=1
// Copiando el enlace, otra persona abre exactamente el mismo estado.

import type { MetodoNR, ModelParams, NGdl } from '../engine/index.ts'

export interface EstadoURL {
  params: ModelParams
  escala: number
  u4: number[]
  limitarFy: boolean
  b: number
  Fref: [number, number]
  tol: number
  nPasos: number
  metodo: MetodoNR
  maxIt: number
  lam: number
  rango: [number, number]
  campoOn: boolean
  pushoverOn: boolean
  pushoverComp: 0 | 1 | 2
  eleSel: number
  vista: 'tabla' | 'diagramas' | 'backbones' | 'newton'
  panelIzq: 'pushover' | 'campo'
  datosAbiertos: boolean
}

const num = (v: string | null, def: number) => {
  if (v === null || v.trim() === '') return def
  const n = Number(v)
  return Number.isFinite(n) ? n : def
}

export function leerURL(def: EstadoURL): EstadoURL {
  if (typeof window === 'undefined') return def
  const h = window.location.hash
  const i = h.indexOf('?')
  if (i < 0) return def
  const q = new URLSearchParams(h.slice(i + 1))
  const ngdl: NGdl = q.get('g') === '3' ? 3 : q.get('g') === '2' ? 2 : def.params.ngdl
  const pos = (v: number, d: number) => (v > 0 ? v : d)
  const params: ModelParams = {
    A: pos(num(q.get('A'), def.params.A), def.params.A),
    E: pos(num(q.get('E'), def.params.E), def.params.E),
    I: Math.max(0, num(q.get('I'), def.params.I)),
    fy: pos(num(q.get('fy'), def.params.fy), def.params.fy),
    ngdl,
    x4: num(q.get('x4'), def.params.x4),
    y4: num(q.get('y4'), def.params.y4),
  }
  const u = (q.get('u') ?? '').split(',').map((s) => num(s, 0))
  const u4 = Array.from({ length: ngdl }, (_, k) => u[k] ?? 0)
  const par = (clave: string, d: [number, number], positivo = false): [number, number] => {
    const v = (q.get(clave) ?? '').split(',').map((t, k) => num(t, d[k] ?? 0))
    const ok = (x: number | undefined, dd: number) =>
      x === undefined || (positivo && !(x > 0)) ? dd : x
    return [ok(v[0], d[0]), ok(v[1], d[1])]
  }
  const entero = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)))
  const metodo: MetodoNR = q.get('m') === 'i' ? 'inicial' : q.get('m') === 't' ? 'tangente' : def.metodo
  const nPasos = entero(num(q.get('np'), def.nPasos), 1, 200)
  const lam = Math.min(nPasos, Math.max(1, Math.round(num(q.get('lam'), def.lam) * nPasos))) / nPasos
  const b = num(q.get('b'), def.b)
  const c = num(q.get('c'), def.pushoverComp)
  const comp: 0 | 1 | 2 = c === 0 ? 0 : c === 2 && ngdl === 3 ? 2 : 1
  return {
    params,
    escala: pos(num(q.get('esc'), def.escala), def.escala),
    u4,
    limitarFy: q.get('lim') !== null ? q.get('lim') === '1' : def.limitarFy,
    b: b >= 0 && b <= 1 ? b : def.b,
    Fref: par('F', def.Fref),
    tol: pos(num(q.get('tol'), def.tol), def.tol),
    nPasos,
    metodo,
    maxIt: entero(num(q.get('it'), def.maxIt), 1, 20000),
    lam,
    rango: par('rg', def.rango, true),
    campoOn: q.get('cr') !== null ? q.get('cr') === '1' : def.campoOn,
    pushoverOn: q.get('po') !== null ? q.get('po') === '1' : def.pushoverOn,
    pushoverComp: comp,
    eleSel: Math.min(2, Math.max(0, Math.round(num(q.get('e'), def.eleSel)))),
    vista:
      q.get('v') === 'd'
        ? 'diagramas'
        : q.get('v') === 'b'
          ? 'backbones'
          : q.get('v') === 'n'
            ? 'newton'
            : q.get('v') === 't'
              ? 'tabla'
              : def.vista,
    panelIzq: q.get('pi') === 'c' ? 'campo' : q.get('pi') === 'p' ? 'pushover' : def.panelIzq,
    datosAbiertos: q.get('da') !== null ? q.get('da') === '1' : def.datosAbiertos,
  }
}

const r = (v: number, d = 6) => String(+v.toFixed(d))

export function escribirURL(s: EstadoURL) {
  if (typeof window === 'undefined') return
  const q = new URLSearchParams({
    A: r(s.params.A),
    E: r(s.params.E),
    I: r(s.params.I),
    fy: r(s.params.fy),
    g: String(s.params.ngdl),
    x4: r(s.params.x4),
    y4: r(s.params.y4),
    esc: r(s.escala),
    u: s.u4.map((v) => r(v, 7)).join(','),
    lim: s.limitarFy ? '1' : '0',
    b: r(s.b),
    F: s.Fref.map((v) => r(v)).join(','),
    tol: String(s.tol),
    np: String(s.nPasos),
    m: s.metodo === 'inicial' ? 'i' : 't',
    it: String(s.maxIt),
    lam: r(s.lam),
    rg: s.rango.map((v) => r(v)).join(','),
    cr: s.campoOn ? '1' : '0',
    po: s.pushoverOn ? '1' : '0',
    c: String(s.pushoverComp),
    e: String(s.eleSel),
    v: { tabla: 't', diagramas: 'd', backbones: 'b', newton: 'n' }[s.vista],
    pi: s.panelIzq === 'campo' ? 'c' : 'p',
    da: s.datosAbiertos ? '1' : '0',
  })
  const nueva = `#/?${q.toString()}`
  if (window.location.hash !== nueva) window.history.replaceState(null, '', nueva)
}
