"""
Genera los valores de referencia para probar el motor TypeScript.

Usa las clases Node / Element de motor.py SIN MODIFICAR y la misma cadena que la GUI:
    ul = get_l_disp(ug) → ub = get_b_disp(ul) → qb = get_b_force(ub)
    (límite |N| ≤ fy·A opcional) → pl = get_l_force(qb) → Fg = get_g_force(pl)
    All/Final con el arreglo ID (node.idx).

Uso (desde la raíz del proyecto, con motor.py en scripts/):
    python3 scripts/generar_referencia.py
Escribe: tests/fixtures/referencia.json
"""
import json
import os
import sys

import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from motor import Node, Element  # noqa: E402

COORD_APOYOS = [(0.0, 0.0), (150.0, 0.0), (300.0, 0.0)]
PROPS = dict(A=25.0, E=2038.901916, I=1000.0, fy=3.50)


def construir(ngdl, x4, y4):
    nodos = [Node(name=k + 1, coord=c, ngdl=ngdl) for k, c in enumerate(COORD_APOYOS)]
    n4 = Node(name=4, coord=(x4, y4), ngdl=ngdl)
    nodos.append(n4)
    eles = [Element(name=k + 1, node_i=n, node_j=n4, **PROPS) for k, n in enumerate(nodos[:3])]
    return nodos, eles


def estados(nodos, eles, u4, limitar_fy):
    n4 = nodos[-1]
    ndof = sum(n.ngdl for n in nodos)
    ua = np.zeros(ndof)
    ua[n4.idx] = u4
    Fa = np.zeros(ndof)
    out = []
    for ele in eles:
        idx = ele.node_i.idx + ele.node_j.idx
        ug = ua[idx].reshape(-1, 1)
        ul = ele.get_l_disp(ug)
        ub = ele.get_b_disp(ul)
        qb = np.array(ele.get_b_force(ub), dtype=float)
        Ny = ele.fy * ele.A
        fluye = bool(limitar_fy and abs(qb[0, 0]) > Ny)
        if fluye:
            qb[0, 0] = np.sign(qb[0, 0]) * Ny
        pl = ele.get_l_force(qb)
        fg = ele.get_g_force(pl)
        Fa[idx] += fg.ravel()
        out.append(dict(
            idx=idx, L=float(ele.length), theta=float(ele.theta),
            Tbl=ele.get_Tbl().tolist(), Tlg=ele.get_Tlg().tolist(),
            kb=ele._get_stiffness().tolist(),
            ug=ug.ravel().tolist(), ul=np.ravel(ul).tolist(), ub=np.ravel(ub).tolist(),
            qb=qb.ravel().tolist(), pl=np.ravel(pl).tolist(), fg=np.ravel(fg).tolist(),
            fluye=fluye,
        ))
    libres = list(n4.idx)
    return dict(ua=ua.tolist(), Fa=Fa.tolist(), libres=libres,
                uf=ua[libres].tolist(), Ff=Fa[libres].tolist(), elementos=out)


def main():
    casos = []
    geometrias = [(150.0, -300.0), (200.0, -250.0), (60.0, -320.0)]
    desplazamientos = {
        2: [[0.0, 0.0], [0.5, -0.3], [1.5, -0.75], [0.3, -1.0], [-2.0, 1.2]],
        3: [[0.0, 0.0, 0.0], [0.5, -0.3, 0.002], [2.0, 0.5, 0.005],
            [0.3, -1.0, 0.0], [-1.0, 0.8, -0.004]],
    }
    for ngdl in (2, 3):
        for x4, y4 in geometrias:
            nodos, eles = construir(ngdl, x4, y4)
            for u4 in desplazamientos[ngdl]:
                for limitar in (False, True):
                    casos.append(dict(
                        ngdl=ngdl, x4=x4, y4=y4, u4=u4, limitar_fy=limitar,
                        esperado=estados(nodos, eles, np.array(u4, float), limitar),
                    ))

    salida = dict(props=PROPS, coord_apoyos=COORD_APOYOS, casos=casos)
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ruta = os.path.join(raiz, "tests", "fixtures", "referencia.json")
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(salida, f, indent=1)
    print(f"{len(casos)} casos escritos en {ruta}")


if __name__ == "__main__":
    main()
