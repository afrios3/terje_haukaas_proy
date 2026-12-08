// Álgebra lineal mínima para matrices pequeñas (≤ 12×12).
// Matrices como arreglos de filas: Mat[fila][columna].

export type Vec = number[]
export type Mat = number[][]

export function zeros(n: number): Vec {
  return new Array<number>(n).fill(0)
}

export function zerosMat(filas: number, cols: number): Mat {
  return Array.from({ length: filas }, () => zeros(cols))
}

/** A·x */
export function matVec(A: Mat, x: Vec): Vec {
  return A.map((fila) => fila.reduce((s, a, j) => s + a * x[j], 0))
}

/** Aᵀ·x (sin construir la transpuesta) */
export function matTVec(A: Mat, x: Vec): Vec {
  const out = zeros(A[0].length)
  for (let i = 0; i < A.length; i++) {
    for (let j = 0; j < A[i].length; j++) out[j] += A[i][j] * x[i]
  }
  return out
}

/** A·B */
export function matMul(A: Mat, B: Mat): Mat {
  return A.map((fila) =>
    B[0].map((_, j) => fila.reduce((s, a, k) => s + a * B[k][j], 0)),
  )
}

export function transpose(A: Mat): Mat {
  return A[0].map((_, j) => A.map((fila) => fila[j]))
}
