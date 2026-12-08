/** Número con d decimales, sin "-0.000". */
export function fmt(v: number, d = 3): string {
  const r = Math.abs(v) < 0.5 * 10 ** -d ? 0 : v
  return r.toFixed(d)
}

/** Clase de color por signo: positivo rojo, negativo azul, cero gris. */
export function colorSigno(v: number, tol = 1e-6): string {
  if (v > tol) return 'text-red-600'
  if (v < -tol) return 'text-blue-600'
  return 'text-slate-400'
}

/** color de la marca de primera fluencia por barra (E1, E2, E3) */
export const COLORES_FLUENCIA = ['#dc2626', '#16a34a', '#a16207']
