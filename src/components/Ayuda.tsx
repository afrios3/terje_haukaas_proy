// Botón "?" con una ventana flotante de ayuda (posición fija: no la recortan las columnas
// con scroll). Se cierra con Escape, clic fuera, scroll o cambio de tamaño.
import { useEffect, useRef, useState } from 'react'
import type { ReactNode } from 'react'

const ANCHO = 352

export function Ayuda({ titulo, children }: { titulo: ReactNode; children: ReactNode }) {
  // se abre hacia abajo; si queda poco espacio, hacia arriba (anclada con bottom)
  const [pos, setPos] = useState<{ x: number; top?: number; bottom?: number; alto: number } | null>(
    null,
  )
  const boton = useRef<HTMLButtonElement>(null)
  const panel = useRef<HTMLDivElement>(null)

  const abrir = () => {
    const r = boton.current?.getBoundingClientRect()
    if (!r) return
    const x = Math.max(8, Math.min(r.left - 8, window.innerWidth - ANCHO - 8))
    const abajo = window.innerHeight - r.bottom - 12
    const arriba = r.top - 12
    if (abajo >= 320 || abajo >= arriba) setPos({ x, top: r.bottom + 6, alto: abajo })
    else setPos({ x, bottom: window.innerHeight - r.top + 6, alto: arriba })
  }

  useEffect(() => {
    if (!pos) return
    const cerrar = () => setPos(null)
    const fuera = (e: MouseEvent) => {
      const t = e.target as Node
      if (!panel.current?.contains(t) && !boton.current?.contains(t)) cerrar()
    }
    const tecla = (e: KeyboardEvent) => e.key === 'Escape' && cerrar()
    const scroll = (e: Event) => {
      if (!panel.current?.contains(e.target as Node)) cerrar()
    }
    document.addEventListener('mousedown', fuera)
    document.addEventListener('keydown', tecla)
    window.addEventListener('scroll', scroll, true)
    window.addEventListener('resize', cerrar)
    return () => {
      document.removeEventListener('mousedown', fuera)
      document.removeEventListener('keydown', tecla)
      window.removeEventListener('scroll', scroll, true)
      window.removeEventListener('resize', cerrar)
    }
  }, [pos])

  return (
    <>
      <button
        ref={boton}
        type="button"
        onClick={() => (pos ? setPos(null) : abrir())}
        aria-label="Ayuda de este bloque"
        aria-expanded={pos !== null}
        className={`flex h-5 w-5 items-center justify-center rounded-full border text-[11px] font-semibold outline-none focus-visible:ring-2 focus-visible:ring-blue-200 ${
          pos
            ? 'border-navy bg-navy text-white'
            : 'border-slate-300 text-slate-500 hover:border-navy hover:text-navy'
        }`}
      >
        ?
      </button>
      {pos && (
        <div
          ref={panel}
          role="dialog"
          style={{ left: pos.x, top: pos.top, bottom: pos.bottom, width: ANCHO, maxHeight: pos.alto }}
          className="fixed z-50 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 text-left text-sm leading-relaxed font-normal tracking-normal text-slate-700 normal-case shadow-xl"
        >
          <p className="mb-2 text-xs font-semibold tracking-wide text-navy uppercase">{titulo}</p>
          <div className="flex flex-col gap-2">{children}</div>
        </div>
      )}
    </>
  )
}
