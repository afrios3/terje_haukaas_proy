// Port de la clase Element (motor.py). Mismos nombres de métodos que en Python:
//   get_Tbl → getTbl, get_l_disp → getLDisp, get_b_force → getBForce, ...
// Convención Haukaas (Computational Stiffness Method): giros positivos en sentido horario.

import type { Mat, Vec } from './linalg.ts'
import { matTVec, matVec } from './linalg.ts'
import type { NGdl, Node } from './node.ts'

export interface ElementProps {
  name?: number
  E: number
  A: number
  I?: number // solo se usa con ngdl = 3
  fy?: number
}

export class Element {
  readonly name: number
  readonly nodeI: Node
  readonly nodeJ: Node
  readonly ngdl: NGdl
  readonly E: number
  readonly A: number
  readonly I: number
  readonly fy: number
  readonly length: number
  readonly theta: number // rad
  readonly thetaDegrees: number

  constructor(nodeI: Node, nodeJ: Node, props: ElementProps) {
    if (nodeI.ngdl !== nodeJ.ngdl) {
      throw new Error('node_i y node_j deben tener el mismo ngdl')
    }
    this.name = props.name ?? 0
    this.nodeI = nodeI
    this.nodeJ = nodeJ
    this.ngdl = nodeI.ngdl
    this.E = props.E
    this.A = props.A
    this.I = props.I ?? 0
    this.fy = props.fy ?? 1.0

    const dx = nodeJ.coord[0] - nodeI.coord[0]
    const dy = nodeJ.coord[1] - nodeI.coord[1]
    this.length = Math.hypot(dx, dy)
    this.theta = Math.atan2(dy, dx)
    this.thetaDegrees = (this.theta * 180) / Math.PI
  }

  /** gdl de la estructura que usa el elemento: [xi, yi, (θi), xj, yj, (θj)] — arreglo ID */
  get idx(): number[] {
    return [...this.nodeI.idx, ...this.nodeJ.idx]
  }

  // ------------------------------------------------------------ rigidez básica
  /** kb. 2 gdl: (1x1)   3 gdl: (3x3)  — Haukaas Ec. (18) */
  getStiffness(): Mat {
    const { E, A, I, length: L } = this
    if (this.ngdl === 2) return [[(E * A) / L]]
    return [
      [(E * A) / L, 0, 0],
      [0, (4 * E * I) / L, (2 * E * I) / L],
      [0, (2 * E * I) / L, (4 * E * I) / L],
    ]
  }

  // ------------------------------------------------------------ transformaciones
  /** Básico <- Local.  2 gdl: (1x2)   3 gdl: (3x6)  — Haukaas Ec. (10) */
  getTbl(): Mat {
    if (this.ngdl === 2) return [[-1, 1]]
    const L = this.length
    return [
      [-1, 0, 0, 1, 0, 0],
      [0, -1 / L, 1, 0, 1 / L, 0],
      [0, -1 / L, 0, 0, 1 / L, 1],
    ]
  }

  /** Local <- Global.  2 gdl: (2x4)   3 gdl: (6x6)  — Haukaas Ec. (11) */
  getTlg(): Mat {
    const c = Math.cos(this.theta)
    const s = Math.sin(this.theta)
    if (this.ngdl === 2) {
      return [
        [c, s, 0, 0],
        [0, 0, c, s],
      ]
    }
    return [
      [c, s, 0, 0, 0, 0],
      [-s, c, 0, 0, 0, 0],
      [0, 0, 1, 0, 0, 0],
      [0, 0, 0, c, s, 0],
      [0, 0, 0, -s, c, 0],
      [0, 0, 0, 0, 0, 1],
    ]
  }

  // ------------------------------------------------------------ desplazamientos
  /** desplazamiento local a partir del global: ul = Tlg·ug */
  getLDisp(ug: Vec): Vec {
    return matVec(this.getTlg(), ug)
  }

  /** desplazamiento básico a partir del local: ub = Tbl·ul */
  getBDisp(ul: Vec): Vec {
    return matVec(this.getTbl(), ul)
  }

  // ------------------------------------------------------------ fuerzas
  /**
   * fuerza básica qb = kb·ub con backbone bilineal en la componente axial (como motor.py):
   * |ub| > uy → N = sign(ub)·(Ny + b·k·(|ub| − uy)),  k = E·A/L, Ny = fy·A, uy = Ny/k.
   * b = 0 elastoplástico perfecto, b = 1 elástico. Sin memoria (carga monótona).
   */
  getBForce(ub: Vec, b = 0.02): Vec {
    const qb = matVec(this.getStiffness(), ub)
    const k = (this.E * this.A) / this.length
    const Ny = this.fy * this.A
    const uy = Ny / k
    const u = ub[0]
    if (Math.abs(u) > uy) qb[0] = Math.sign(u) * (Ny + b * k * (Math.abs(u) - uy))
    return qb
  }

  /** cadena completa Global → Básico → Global: Fg = Tlgᵀ Tblᵀ qb(Tbl Tlg ug) */
  getFgFromUg(ug: Vec, b = 0.02): Vec {
    return this.getGForce(this.getLForce(this.getBForce(this.getBDisp(this.getLDisp(ug)), b)))
  }

  /** fuerza local a partir de la básica: pl = Tblᵀ·qb */
  getLForce(qb: Vec): Vec {
    return matTVec(this.getTbl(), qb)
  }

  /** fuerza global a partir de la local: Fg = Tlgᵀ·pl */
  getGForce(pl: Vec): Vec {
    return matTVec(this.getTlg(), pl)
  }
}
