"""
Genera los valores de referencia para probar el motor TypeScript.

Usa las clases Node / Element de motor.py SIN MODIFICAR y la misma cadena que la GUI:
    ul = get_l_disp(ug) → ub = get_b_disp(ul) → qb = get_b_force(ub, b)   (backbone bilineal)
    → pl = get_l_force(qb) → Fg = get_g_force(pl);  All/Final con el arreglo ID (node.idx).
    Backbone desactivada → b efectivo = 1 (elástico).
Además: Newton-Raphson con control de cargas (tangente e inicial) y muestras de ‖R‖.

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


def b_efectivo(b, limitar):
    return b if limitar else 1.0


def estados(nodos, eles, u4, limitar_fy, b=0.02):
    b_ef = b_efectivo(b, limitar_fy)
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
        qb = np.array(ele.get_b_force(ub, b_ef), dtype=float)
        k = ele.E * ele.A / ele.length
        uy = ele.fy * ele.A / k
        fluye = bool(limitar_fy and abs(ub[0, 0]) > uy)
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


# ------------------------------------------------------------------ Newton-Raphson (2 GDL)
def F_res(eles, u4, b_ef):
    ug = np.array([0.0, 0.0, u4[0], u4[1]]).reshape(-1, 1)
    return sum(e.get_fg_from_ug(ug, b_ef).ravel()[2:4] for e in eles)


def K_t(eles, u4, b_ef):
    ug = np.array([0.0, 0.0, u4[0], u4[1]]).reshape(-1, 1)
    K = np.zeros((2, 2))
    for e in eles:
        ub = e.get_b_disp(e.get_l_disp(ug))[0, 0]
        k = e.E * e.A / e.length
        kt = k if abs(ub) <= e.fy * e.A / k else b_ef * k
        Tbg = e.get_Tbl() @ e.get_Tlg()
        K += (kt * (Tbg.T @ Tbg))[2:4, 2:4]
    return K


def resolver(K, r):
    """Gauss con pivoteo parcial; None si |pivote| < 1e-12·max|K| (mismo criterio que TS)."""
    n = len(r)
    A = np.hstack([K.astype(float), np.asarray(r, float).reshape(-1, 1)])
    escala = np.abs(K).max()
    if not escala > 0:
        return None
    for c in range(n):
        p = c + int(np.argmax(np.abs(A[c:, c])))
        if abs(A[p, c]) < 1e-12 * escala:
            return None
        A[[c, p]] = A[[p, c]]
        for i in range(c + 1, n):
            A[i, c:] -= A[i, c] / A[c, c] * A[c, c:]
    x = np.zeros(n)
    for i in range(n - 1, -1, -1):
        x[i] = (A[i, n] - A[i, i + 1:n] @ x[i + 1:]) / A[i, i]
    return x


def camino(eles, F_ref, limitar, b, n_pasos, tol=1e-6, max_it=50, metodo="tangente"):
    b_ef = b_efectivo(b, limitar)
    F_ref = np.asarray(F_ref, float)
    K0 = K_t(eles, (0.0, 0.0), b_ef) if metodo == "inicial" else None
    u = np.zeros(2)
    pasos = []
    for i in range(1, n_pasos + 1):
        lam = i / n_pasos
        iters, normas, ok, motivo = [u.tolist()], [], False, "maxIt"
        for _ in range(max_it):
            R = lam * F_ref - F_res(eles, u, b_ef)
            nR = float(np.linalg.norm(R))
            normas.append(nR)
            if nR < tol:
                ok = True
                break
            du = resolver(K0 if K0 is not None else K_t(eles, u, b_ef), R)
            if du is None:
                motivo = "singular"
                break
            u = u + du
            iters.append(u.tolist())
        pasos.append(dict(lam=lam, u=u.tolist(), n_iter=len(iters) - 1,
                          norma_final=normas[-1], ok=ok, motivo=None if ok else motivo))
        if not ok:
            break
    return pasos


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

    # backbone con distintos b (2 GDL, geometría base)
    nodos, eles = construir(2, 150.0, -300.0)
    for b in (0.0, 0.02, 0.1):
        for u4 in ([0.1, -0.05], [1.5, -0.75], [5.0, -3.0], [-3.0, 2.0]):
            casos.append(dict(ngdl=2, x4=150.0, y4=-300.0, u4=u4, limitar_fy=True, b=b,
                              esperado=estados(nodos, eles, np.array(u4, float), True, b)))

    # Newton-Raphson
    newton = []
    for F_ref, limitar, b, n, metodo, max_it in [
        ((20.0, -240.0), True, 0.02, 10, "tangente", 50),
        ((20.0, -240.0), True, 0.02, 10, "inicial", 5000),
        ((20.0, -240.0), True, 0.02, 20, "tangente", 50),
        ((20.0, -240.0), False, 0.02, 10, "tangente", 50),
        ((20.0, -300.0), True, 0.0, 20, "tangente", 50),
        ((-30.0, 200.0), True, 0.05, 8, "tangente", 50),
    ]:
        newton.append(dict(F_ref=list(F_ref), limitar_fy=limitar, b=b, n_pasos=n,
                           metodo=metodo, max_it=max_it,
                           pasos=camino(eles, F_ref, limitar, b, n, max_it=max_it, metodo=metodo)))

    # muestras del campo ‖R(ux, uy)‖
    campo = []
    for lam, F_ref, b in [(1.0, (20.0, -240.0), 0.02), (0.5, (20.0, -300.0), 0.0)]:
        for ux, uy in [(0.0, 0.0), (5.692, -3.27), (2.0, -1.0), (-1.0, 3.0)]:
            R = lam * np.asarray(F_ref) - F_res(eles, (ux, uy), b)
            campo.append(dict(lam=lam, F_ref=list(F_ref), b=b, u=[ux, uy],
                              norma=float(np.linalg.norm(R))))

    salida = dict(props=PROPS, coord_apoyos=COORD_APOYOS, casos=casos,
                  newton=newton, campo=campo)
    raiz = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ruta = os.path.join(raiz, "tests", "fixtures", "referencia.json")
    os.makedirs(os.path.dirname(ruta), exist_ok=True)
    with open(ruta, "w", encoding="utf-8") as f:
        json.dump(salida, f, indent=1)
    print(f"{len(casos)} casos, {len(newton)} caminos NR, {len(campo)} muestras de campo → {ruta}")


if __name__ == "__main__":
    main()
