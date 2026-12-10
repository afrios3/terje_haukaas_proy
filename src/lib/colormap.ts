// Mapa de color tipo viridis (oscuro = ‖R‖ pequeño, cerca del equilibrio).
const PARADAS: [number, number, number][] = [
  [68, 1, 84],
  [72, 40, 120],
  [62, 74, 137],
  [49, 104, 142],
  [38, 130, 142],
  [31, 158, 137],
  [53, 183, 121],
  [109, 205, 89],
  [180, 222, 44],
  [253, 231, 37],
]

/** color para t ∈ [0, 1] */
export function viridis(t: number): [number, number, number] {
  const x = Math.min(1, Math.max(0, t)) * (PARADAS.length - 1)
  const i = Math.min(PARADAS.length - 2, Math.floor(x))
  const f = x - i
  const a = PARADAS[i]
  const b = PARADAS[i + 1]
  return [0, 1, 2].map((k) => Math.round(a[k] + f * (b[k] - a[k]))) as [number, number, number]
}

/** gradiente CSS para la barra de colores */
export const GRADIENTE_VIRIDIS = `linear-gradient(to right, ${PARADAS.map((c) => `rgb(${c.join(',')})`).join(', ')})`
