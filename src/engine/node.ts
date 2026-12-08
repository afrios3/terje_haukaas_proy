// Port de la clase Node (motor.py).

export type NGdl = 2 | 3

export class Node {
  readonly name: number // numeración desde 1
  readonly ngdl: NGdl // gdl por nudo: 2 armadura, 3 pórtico
  readonly coord: [number, number]
  readonly idx: number[] // índices (base 0) de los gdl de la estructura

  constructor(name: number, coord: [number, number], ngdl: NGdl = 3) {
    if (ngdl !== 2 && ngdl !== 3) {
      throw new Error(`ngdl=${ngdl} no soportado (2: armadura, 3: pórtico)`)
    }
    this.name = name
    this.ngdl = ngdl
    this.coord = [coord[0], coord[1]]
    this.idx = this.getIndex()
  }

  // nudo 1 -> [0, 1] (2 gdl) o [0, 1, 2] (3 gdl); nudo 2 -> [2, 3] o [3, 4, 5]; ...
  private getIndex(): number[] {
    const start = (this.name - 1) * this.ngdl
    return Array.from({ length: this.ngdl }, (_, k) => start + k)
  }
}
