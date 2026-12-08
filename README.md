# Método de Rigidez Computacional — Básico · Local · Global · All · Final

Herramienta web interactiva para estudiar las transformaciones del método de rigidez
computacional (T. Haukaas, *Computational Stiffness Method*, UBC) en una estructura de
tres barras que convergen en un nudo libre (nudo 4), como armadura (2 GDL por nudo) o
pórtico (3 GDL por nudo).

Al arrastrar el nudo 4 se recalculan en tiempo real los vectores de desplazamiento y
fuerza en las cinco configuraciones, la deformada, la fuerza resistente y la curva
pushover.

## Funciones

- **Datos**: A, E, I, fy, posición del nudo 4, escala visual, 2 o 3 GDL por nudo.
- **Plot interactivo** (SVG): arrastre del nudo 4; teclado (flechas: u₄ ±0.01 cm,
  `[` `]`: θ₄ ±0.001 rad, Shift = paso fino); rueda del ratón para θ₄. Deformada recta
  (armadura) o con funciones de forma de Hermite (pórtico). Color por tracción/compresión,
  línea discontinua si la barra fluye.
- **Estados**: pestaña *Tabla* (u y F en Básico, Local, Global, All y Final) y pestaña
  *Diagramas* (flechas por GDL con valor y color según el signo).
- **Pushover**: camino proporcional 0 → u₄, marcas de primera fluencia por barra,
  se puede apagar.
- **Límite fy·A** opcional sobre la fuerza axial (sin memoria, carga monótona).
- **Exportar**: CSV (estados, pushover), SVG/PNG (plot y diagramas).
- **Enlace compartible**: el estado completo queda en la URL (`Copiar enlace`).

## Motor de cálculo

`src/engine/` es un port directo de las clases `Node` / `Element` de `scripts/motor.py`.
No se ensambla ninguna matriz de rigidez; para cada elemento:

```
ul = Tlg·ug → ub = Tbl·ul → qb = kb·ub → pl = Tblᵀ·qb → Fg = Tlgᵀ·pl
```

y el paso Global → All → Final usa el arreglo ID (`node.idx`): `Fa[idx] += Fg`,
`Ff = Fa[libres]`. Convención de Haukaas: giros positivos en sentido horario.

El motor TypeScript se valida contra Python (`tests/fixtures/referencia.json`, 60 casos
generados con `scripts/generar_referencia.py`), más pruebas de las Ec. (14) y (16),
cuerpo rígido, equilibrio y `Ff = Kf·uf`.

## Uso

```bash
npm install
npm run dev        # http://localhost:8800 (todas las interfaces)
npm test           # pruebas del motor (Vitest)
npm run lint
npm run build      # versión estática en dist/
npm run preview    # sirve dist/ en el puerto 8800
```

Para regenerar la referencia después de cambiar `scripts/motor.py`:

```bash
python3 scripts/generar_referencia.py
```

## Estructura

```
src/
  engine/        motor (linalg, node, element, analysis)
  components/    InputPanel, StructureCanvas, StatePanel, DofDiagrams, PushoverPanel/Chart
  lib/           formato, exportación, estado en la URL
  store.ts       estado global (Zustand)
scripts/         motor.py original y generador de referencia
tests/           pruebas del motor
```

## Referencia

T. Haukaas, *Computational Stiffness Method*, The University of British Columbia
(terje.civil.ubc.ca), actualizado el 24 de agosto de 2023.

Stack: Vite, React, TypeScript, Tailwind CSS, Zustand, Vitest.
