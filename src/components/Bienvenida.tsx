// Ventana de bienvenida: se muestra la primera vez y se vuelve a abrir con "Ayuda" (header).
import { useEffect } from 'react'
import logo from '../assets/logo_griss.png'
import { useApp } from '../store.ts'

export function Bienvenida() {
  const abierta = useApp((s) => s.bienvenida)
  const cerrar = useApp((s) => s.setBienvenida)

  useEffect(() => {
    if (!abierta) return
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrar(false)
    document.addEventListener('keydown', tecla)
    return () => document.removeEventListener('keydown', tecla)
  }, [abierta, cerrar])

  if (!abierta) return null
  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-navy/50 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => e.target === e.currentTarget && cerrar(false)}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-bienvenida"
        className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl"
      >
        <img
          src={logo}
          alt="UTPL · GRISS-UTPL, Grupo de Ingeniería Sísmica y Sismología"
          className="mx-auto mb-5 h-auto w-full max-w-md"
        />
        <h2 id="titulo-bienvenida" className="text-lg font-semibold text-navy">
          Método de Rigidez Computacional · Análisis no lineal
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-slate-600">
          Herramienta didáctica para ver, paso a paso, cómo una estructura de tres barras pasa de
          desplazamientos a fuerzas (Básico → Local → Global → All → Final, T. Haukaas) y cómo se
          encuentra el equilibrio no lineal con Newton-Raphson.
        </p>
        <ul className="mt-4 flex flex-col gap-2 text-sm text-slate-700">
          <li className="flex gap-2">
            <span className="mt-0.5 h-3.5 w-3.5 shrink-0 rounded-full border-2 border-navy bg-orange-500" />
            <span>
              <b>Arrastre el nudo 4</b> (círculo naranja) en el plot: usted impone su
              desplazamiento y la app calcula las fuerzas en cada barra.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="shrink-0 rounded border border-slate-300 bg-slate-50 px-1 font-mono text-[10px] leading-4 text-navy">
              ←↑→
            </span>
            <span>
              Flechas del teclado: mueven u₄ con precisión. Tecla <b>S</b>: lleva u₄ a la solución ★.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="relative mt-0.5 h-3.5 w-6 shrink-0 rounded-full bg-slate-300">
              <span className="absolute top-0.5 left-0.5 h-2.5 w-2.5 rounded-full bg-white" />
            </span>
            <span>
              <b>Backbone</b>, <b>Pushover</b> y <b>Campo ‖R‖</b> empiezan apagados: actívelos cuando
              los necesite.
            </span>
          </li>
          <li className="flex gap-2">
            <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full border border-slate-400 text-[10px] font-semibold text-slate-500">
              ?
            </span>
            <span>Cada bloque tiene un botón de ayuda con su explicación.</span>
          </li>
        </ul>
        <div className="mt-6 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-400">
            GRISS-UTPL · Análisis No Lineal · se muestra solo la primera vez (vuelva a verla en
            Ayuda)
          </span>
          <button
            type="button"
            autoFocus
            onClick={() => cerrar(false)}
            className="shrink-0 rounded-lg bg-navy px-4 py-2 text-sm font-medium text-white outline-none hover:bg-navy/90 focus-visible:ring-2 focus-visible:ring-blue-300"
          >
            Comenzar
          </button>
        </div>
      </div>
    </div>
  )
}
