import { useState } from 'react'
import type { ReactNode } from 'react'
import { useApp } from '../store.ts'
import { MiniButton } from './ui.tsx'

const ENLACES: { href: string; texto: string; titulo: string; icono: ReactNode }[] = [
  {
    href: 'https://civil-terje.sites.olt.ubc.ca/files/2023/08/Computational-Stiffness-Method.pdf',
    texto: 'Fuente (Haukaas)',
    titulo: 'T. Haukaas — Computational Stiffness Method (PDF, UBC)',
    icono: (
      <path d="M4 2h6l4 4v8a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1zm6 0v4h4M5.5 9h5M5.5 11.5h5" />
    ),
  },
  {
    href: 'https://github.com/afrios3/terje_haukaas_proy',
    texto: 'Repositorio',
    titulo: 'Código fuente (GitHub)',
    icono: <path d="M6 4L2 8l4 4M10 4l4 4-4 4" />,
  },
  {
    href: 'https://www.instagram.com/griss.utpl/',
    texto: 'GRISS',
    titulo: 'Grupo GRISS · UTPL en Instagram',
    icono: (
      <path d="M8 14s-5-3.2-5-7a3 3 0 0 1 5-2.2A3 3 0 0 1 13 7c0 3.8-5 7-5 7z" />
    ),
  },
]

function Enlace({ href, texto, titulo, icono }: (typeof ENLACES)[number]) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={titulo}
      className="flex items-center gap-1.5 rounded-md border border-slate-200 px-2 py-0.5 text-xs text-slate-600 outline-none hover:border-slate-300 hover:bg-slate-50 hover:text-navy focus-visible:ring-2 focus-visible:ring-blue-200"
    >
      <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        {icono}
      </svg>
      <span className="hidden md:inline">{texto}</span>
    </a>
  )
}

export function Header() {
  const [copiado, setCopiado] = useState(false)
  const abrirBienvenida = useApp((s) => s.setBienvenida)

  const copiarEnlace = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href)
    } catch {
      // http sin TLS: el portapapeles puede no estar disponible → selección manual
      window.prompt('Copie el enlace:', window.location.href)
    }
    setCopiado(true)
    setTimeout(() => setCopiado(false), 1500)
  }

  return (
    <header className="shrink-0 border-b border-slate-200 bg-white">
      <div className="mx-auto flex max-w-[1900px] items-center justify-between gap-4 px-4 py-2.5">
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
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => abrirBienvenida(true)}
            title="Qué es y cómo se usa"
            className="flex items-center gap-1.5 rounded-md bg-navy px-2.5 py-1 text-xs font-medium text-white outline-none hover:bg-navy/90 focus-visible:ring-2 focus-visible:ring-blue-300"
          >
            <span className="flex h-4 w-4 items-center justify-center rounded-full border border-white/70 text-[10px]">
              ?
            </span>
            Ayuda
          </button>
          {ENLACES.map((e) => (
            <Enlace key={e.href} {...e} />
          ))}
          <MiniButton onClick={copiarEnlace} title="El enlace guarda parámetros y u₄">
            {copiado ? '✓ Enlace copiado' : 'Copiar enlace'}
          </MiniButton>
          <span className="hidden text-xs text-slate-400 xl:block">Análisis no lineal · UTPL</span>
        </div>
      </div>
    </header>
  )
}
