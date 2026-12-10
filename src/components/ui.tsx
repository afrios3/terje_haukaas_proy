// Componentes básicos de interfaz (estilo: tarjetas blancas, azul marino, Inter).
import { useState } from 'react'
import type { ReactNode } from 'react'
import { Ayuda } from './Ayuda.tsx'

export function Card({
  title,
  right,
  ayuda,
  children,
  className = '',
}: {
  title?: ReactNode
  right?: ReactNode
  /** contenido de la ventana de ayuda "?" junto al título */
  ayuda?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section
      className={`rounded-2xl border border-slate-200 bg-white p-4 shadow-sm ${className}`}
    >
      {(title || right) && (
        <header className="mb-3 flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-wide text-navy uppercase">{title}</h2>
            {ayuda && <Ayuda titulo={title}>{ayuda}</Ayuda>}
          </div>
          {right}
        </header>
      )}
      {children}
    </section>
  )
}

/**
 * Campo numérico que aplica el valor con Enter o al salir del campo.
 * Para que muestre un valor nuevo que viene de fuera, el padre usa key={valor}.
 */
export function NumberField({
  label,
  unit,
  value,
  onCommit,
  min,
  step = 'any',
  stacked = false,
}: {
  label: string
  unit?: string
  value: number
  onCommit: (v: number) => void
  min?: number
  step?: number | 'any'
  stacked?: boolean // etiqueta arriba del campo (formato compacto en 2 columnas)
}) {
  // se muestran como máximo 10 cifras significativas; el valor solo se aplica si se editó
  const inicial = String(+value.toPrecision(10))
  const [draft, setDraft] = useState(inicial)
  const num = Number(draft)
  const invalido = draft.trim() === '' || !Number.isFinite(num) || (min !== undefined && num < min)

  const commit = () => {
    if (invalido) setDraft(inicial)
    else if (draft !== inicial && num !== value) onCommit(num)
  }

  return (
    <label
      className={
        stacked
          ? 'flex flex-col gap-0.5 text-sm'
          : 'grid grid-cols-[1fr_7.5rem] items-center gap-2 text-sm'
      }
    >
      <span className={stacked ? 'text-xs text-slate-600' : 'text-slate-600'}>
        {label} {unit && <span className="text-xs text-slate-400">[{unit}]</span>}
      </span>
      <input
        type="number"
        inputMode="decimal"
        step={step}
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') commit()
          if (e.key === 'Escape') setDraft(inicial)
        }}
        className={`w-full rounded-lg border bg-slate-50 px-2 py-1 text-right font-mono text-sm outline-none focus:bg-white focus:ring-2 ${
          invalido
            ? 'border-red-400 focus:ring-red-200'
            : 'border-slate-200 focus:border-navy focus:ring-blue-100'
        }`}
      />
    </label>
  )
}

export function Toggle({
  label,
  checked,
  onChange,
  hint,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
  hint?: string
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      onClick={() => onChange(!checked)}
      className="flex w-full items-center justify-between gap-3 rounded-md py-1 text-left text-sm outline-none focus-visible:ring-2 focus-visible:ring-blue-200"
    >
      <span>
        <span className="text-slate-700">{label}</span>
        {hint && <span className="block text-xs text-slate-400">{hint}</span>}
      </span>
      <span
        className={`relative h-5 w-9 shrink-0 rounded-full transition-colors ${
          checked ? 'bg-navy' : 'bg-slate-300'
        }`}
      >
        <span
          className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${
            checked ? 'left-4.5' : 'left-0.5'
          }`}
        />
      </span>
    </button>
  )
}

export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[]
  value: T
  onChange: (v: T) => void
}) {
  return (
    <div className="flex rounded-lg bg-slate-100 p-0.5 text-sm">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          onClick={() => onChange(o.value)}
          className={`flex-1 rounded-md px-2 py-1 whitespace-nowrap outline-none transition-colors focus-visible:ring-2 focus-visible:ring-blue-200 ${
            o.value === value
              ? 'bg-white font-medium text-navy shadow-sm'
              : 'text-slate-500 hover:text-slate-700'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** botón pequeño para acciones secundarias (exportar, copiar, reiniciar) */
export function MiniButton({
  children,
  onClick,
  title,
}: {
  children: ReactNode
  onClick: () => void
  title?: string
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className="rounded-md border border-slate-200 px-2 py-0.5 text-xs text-slate-500 outline-none hover:border-slate-300 hover:bg-slate-50 hover:text-navy focus-visible:ring-2 focus-visible:ring-blue-200"
    >
      {children}
    </button>
  )
}
