// Utilidades de ejes para los gráficos SVG (paso 1-2-5 y etiquetas).

export function ticks(min: number, max: number, n = 5): number[] {
  if (max - min < 1e-12) {
    const d = Math.abs(min) > 1e-12 ? Math.abs(min) * 0.1 : 1
    min -= d
    max += d
  }
  const bruto = (max - min) / n
  const p10 = 10 ** Math.floor(Math.log10(bruto))
  const f = bruto / p10
  const paso = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p10
  const out: number[] = []
  for (let v = Math.floor(min / paso) * paso; v <= max + paso * 1e-6; v += paso) {
    out.push(Math.abs(v) < paso * 1e-9 ? 0 : v)
  }
  if (out[out.length - 1] < max) out.push(out[out.length - 1] + paso)
  return out
}

/** etiqueta con los decimales que pide el paso de la grilla (todas iguales) */
export function etiquetaTick(v: number, lista: number[]): string {
  const paso = lista.length > 1 ? Math.abs(lista[1] - lista[0]) : 1
  const dec = Math.max(0, Math.min(6, -Math.floor(Math.log10(paso) + 1e-9)))
  return v.toFixed(dec)
}
