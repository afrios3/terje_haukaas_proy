// Textos de las ventanas "?" de cada bloque (metodología, no campo por campo).
import type { ReactNode } from 'react'

const F = ({ children }: { children: ReactNode }) => (
  <span className="rounded bg-slate-100 px-1 font-mono text-[12px] text-navy">{children}</span>
)

export function AyudaEstructura() {
  return (
    <>
      <p>
        Usted <b>impone el desplazamiento u₄</b> del nudo libre (arrastre el ● naranja o use las
        flechas del teclado) y la app calcula las fuerzas que eso genera.
      </p>
      <p>
        Para cada barra se recorre la cadena de Haukaas: <F>ul = Tlg·ug</F> → <F>ub = Tbl·ul</F> →{' '}
        <F>qb</F> (material) → <F>pl = Tblᵀ·qb</F> → <F>Fg = Tlgᵀ·pl</F>. Las Fg se suman con el
        arreglo ID (All) y se toman los GDL libres (Final): <b>F̃(u)</b>, la fuerza que la
        estructura opone en el nudo 4 (flecha verde). No se ensambla K.
      </p>
      <p className="text-slate-500">
        Rojo tracción, azul compresión, línea discontinua = la barra fluye. Con el campo activo:
        mapa de ‖R‖, ★ solución y flecha morada = residual R.
      </p>
    </>
  )
}

export function AyudaDatos() {
  return (
    <>
      <p>
        Propiedades comunes a las tres barras (A, E, I, fy) y posición del nudo 4. Los nudos 1–3
        son apoyos.
      </p>
      <p>
        <b>2 GDL · armadura</b>: solo fuerza axial (Tbl de 1×2). <b>3 GDL · pórtico</b>: axial y
        flexión (Tbl de 3×6), giros positivos en sentido horario.
      </p>
      <p className="text-slate-500">La escala visual solo amplifica el dibujo de la deformada.</p>
    </>
  )
}

export function AyudaDesplazamiento() {
  return (
    <>
      <p>
        u₄ es la <b>entrada</b> del cálculo (control de desplazamientos); los apoyos tienen u = 0.
      </p>
      <p>
        <b>Backbone bilineal</b> (material de cada barra): <F>N = k·ub</F> hasta{' '}
        <F>Ny = fy·A</F>; después la pendiente es <F>b·k</F> (b = 0 elastoplástico perfecto, b = 1
        elástico). Sin memoria: válido para carga monótona. Apagada, el material es elástico.
      </p>
    </>
  )
}

export function AyudaPushover() {
  return (
    <>
      <p>
        Recorre el camino <F>u = λ·u₄</F> con λ de 0 a 1 y grafica la fuerza resistente en la
        componente elegida. La × marca la primera fluencia de cada barra.
      </p>
      <p className="text-slate-500">
        Es control de desplazamientos: no resuelve equilibrio, solo evalúa F̃(u) a lo largo del
        camino.
      </p>
    </>
  )
}

export function AyudaCampo() {
  return (
    <>
      <p>
        Zoom del mapa <F>‖R(ux, uy)‖</F> en escala logarítmica alrededor de la solución ★ del paso
        λ elegido: el equilibrio está en el <b>valle oscuro</b> (R = 0).
      </p>
      <p>
        ○ u₀ y las flechas son las iteraciones de Newton de ese paso. Arrastre dentro del gráfico
        para mover u₄; si lo suelta cerca de ★ se ajusta a la solución.
      </p>
    </>
  )
}

export function AyudaNewton() {
  return (
    <>
      <p>
        <b>Control de cargas</b>: se busca u tal que <F>R(u) = λ·F_ref − F̃(u) = 0</F> para λ =
        1/n, 2/n, …, 1, partiendo de la solución del paso anterior.
      </p>
      <p>
        En cada iteración <F>Δu = K⁻¹·R</F>, <F>u ← u + Δu</F>, hasta <F>‖R‖ &lt; TOL</F>.{' '}
        <b>K_t</b>: rigidez tangente <F>Σ Tbgᵀ·k_t·Tbg</F> (k_t = k o b·k), pocas iteraciones.{' '}
        <b>K₀</b>: rigidez inicial (NR modificado), muchas más.
      </p>
      <p className="text-slate-500">
        Si K queda singular (todas las barras fluyen con b = 0: mecanismo) no hay equilibrio y el
        camino se detiene. <b>Ir a ★</b> o la tecla S llevan u₄ a la solución del λ elegido.
      </p>
    </>
  )
}

export function AyudaEstados() {
  return (
    <>
      <p>
        <b>Tabla</b>: u y F del elemento elegido en Básico, Local y Global, y de la estructura en
        All y Final. <b>Diagramas</b>: los mismos valores como flechas por GDL.
      </p>
      <p>
        <b>Backbones</b>: N(ub) de cada barra con el estado actual (●) y el camino de Newton
        (color = λ). <b>Newton</b>: convergencia ‖R‖ por iteración y tabla de pasos (clic = elegir
        λ).
      </p>
    </>
  )
}
