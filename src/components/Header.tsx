export function Header() {
  return (
    <header className="border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1800px] items-center justify-between gap-4 px-4 py-3">
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 32 32" className="h-8 w-8 text-navy" aria-hidden>
            <path
              d="M3 6h26M6 6l10 20M16 6v20M26 6L16 26"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
            <circle cx="16" cy="26" r="3" fill="#f97316" stroke="currentColor" strokeWidth="1.5" />
          </svg>
          <div>
            <h1 className="text-lg leading-tight font-semibold text-navy">
              Método de Rigidez Computacional
            </h1>
            <p className="text-xs text-slate-500">
              Básico · Local · Global · All · Final — T. Haukaas
            </p>
          </div>
        </div>
        <span className="hidden text-xs text-slate-400 sm:block">Análisis no lineal · UTPL</span>
      </div>
    </header>
  )
}
