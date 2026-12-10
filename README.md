# Método de Rigidez Computacional — Básico · Local · Global · All · Final

Herramienta web interactiva para estudiar el método de rigidez computacional
(T. Haukaas, *Computational Stiffness Method*, UBC) y el análisis no lineal por
Newton-Raphson en una estructura de tres barras que convergen en un nudo libre (nudo 4),
como armadura (2 GDL por nudo) o pórtico (3 GDL por nudo).

**En línea:** https://afrios3.github.io/terje_haukaas_proy/

Curso *Análisis No Lineal* · UTPL · grupo GRISS.

## Qué se puede hacer

### Transformaciones (2 y 3 GDL)
- **Datos**: A, E, I, fy, posición del nudo 4, escala visual, armadura o pórtico.
- **Plot interactivo**: arrastrar el nudo 4 impone u₄; teclado (flechas: u₄ ±0.01 cm,
  `[` `]`: θ₄ ±0.001 rad, Shift = paso fino) y rueda del ratón para θ₄. Deformada recta
  (armadura) o con funciones de Hermite (pórtico); rojo tracción, azul compresión,
  discontinua si la barra fluye.
- **Estados** (derecha): *Tabla* con u y F en Básico, Local, Global, All y Final;
  *Diagramas* con flechas por GDL; *Backbones* con N(ub) de cada barra.
- **Pushover**: camino proporcional 0 → u₄ (control de desplazamientos), con la primera
  fluencia de cada barra.

### Material
- **Backbone bilineal** en la fuerza axial: N = k·ub hasta Ny = fy·A, luego pendiente b·k
  (b = 0 elastoplástico perfecto, b = 1 elástico). Sin memoria: carga monótona.

### Análisis no lineal (2 GDL)
- **Residual** R(u) = λ·F_ref − F̃(u), con F̃ obtenido sin ensamblar K
  (Global → Básico → Global y arreglo ID).
- **Newton-Raphson con control de cargas**: λ = i/n, Δu = K⁻¹·R con K_t = Σ Tbgᵀ·k_t·Tbg
  (tangente) o K₀ (NR modificado); TOL, n y máx. iteraciones editables. Si K queda singular
  (mecanismo) o no converge, el camino se detiene y se avisa.
- **Campo ‖R(ux, uy)‖** sobre el plot (log10, piso 1e-3·máx) en una caja ±Δux, ±Δuy
  alrededor de la solución ★, con las iteraciones del paso λ y la flecha de R.
  El arrastre queda dentro de la caja y, al soltar a menos de 12 px de ★, u₄ salta a la
  solución (también con **Ir a ★** o la tecla **S**).
- **Campo ‖R‖ · detalle** (pestaña izquierda): zoom ×1–×8 de la caja del plot con grilla
  81×81, iteraciones del paso λ con flechas, ★ y u₄; arrastrar dentro mueve u₄ (snap a ★).
- **Vista Newton** (derecha): convergencia ‖R‖ por iteración, tabla de pasos
  (clic = elegir λ) y CSV del camino de equilibrio.
- **Datos** se puede minimizar para dar más espacio al pushover y al detalle del campo.

### Compartir
- **Exportar**: CSV (estados, pushover, camino de Newton), SVG/PNG (plot y diagramas).
- **Enlace**: el estado completo queda en la URL (`Copiar enlace`).

## Motor de cálculo

`src/engine/` es un port de las clases `Node` / `Element` de `scripts/motor.py`.
Para cada elemento:

```
ul = Tlg·ug → ub = Tbl·ul → qb = backbone(ub) → pl = Tblᵀ·qb → Fg = Tlgᵀ·pl
```

y Global → All → Final usa el arreglo ID (`node.idx`): `Fa[idx] += Fg`,
`Ff = Fa[libres]`. Convención de Haukaas: giros positivos en sentido horario.
La única matriz que se arma es K_t (2×2) para el paso de Newton.

Validación (`tests/engine.test.ts`, 105 pruebas): referencia de Python
(`tests/fixtures/referencia.json`, generada con `scripts/generar_referencia.py`:
72 estados, 6 caminos de Newton-Raphson y 8 muestras de ‖R‖), Ec. (14) y (16) de Haukaas,
cuerpo rígido, equilibrio, `Ff = Kf·uf`, K_t contra derivada numérica, y el caso del curso
F_ref = (20, −240), b = 0.02 → u(λ=1) = (5.6920, −3.2702) cm (K₀: 766 y 828 iteraciones
en λ = 0.9 y 1.0).

Costo típico en el navegador: campo 41×41 ≈ 5 ms; camino de Newton < 1 ms (K_t) y
≈ 6 ms (K₀, 20 pasos), por eso todo se calcula en el hilo principal.

## Uso

```bash
npm install
npm run dev          # http://localhost:8800 (todas las interfaces)
npm test             # pruebas del motor (una vez)
npm run test:watch   # pruebas en modo observador
npm run lint
npm run build        # versión estática en dist/
npm run preview      # sirve dist/ en el puerto 8800
```

Después de cambiar `scripts/motor.py`, regenerar la referencia:

```bash
python3 scripts/generar_referencia.py
```

Despliegue: GitHub Actions (`.github/workflows/deploy.yml`) publica `dist/` en GitHub Pages
en cada push a `master`.

## Estructura

```
src/
  engine/        linalg, node, element (backbone), analysis (estados, pushover,
                 residual, K_t, Newton-Raphson, campo ‖R‖)
  components/    InputPanel, StructureCanvas + CampoCapa, NewtonPanel, PanelIzquierdo
                 (PushoverPanel | CampoZoom), StatePanel (Tabla | DofDiagrams |
                 BackbonesView | NewtonPasos), Header, ui
  lib/           formato, ejes, colores, exportación, estado en la URL, useCampo
  store.ts       estado global (Zustand)
scripts/         motor.py y generador de referencia
tests/           pruebas del motor y referencia de Python
```

## Referencia

T. Haukaas, *Computational Stiffness Method*, The University of British Columbia,
actualizado el 24 de agosto de 2023.
https://civil-terje.sites.olt.ubc.ca/files/2023/08/Computational-Stiffness-Method.pdf

Stack: Vite, React, TypeScript, Tailwind CSS, Zustand, Vitest.
