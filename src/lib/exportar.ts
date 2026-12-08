// Exportación: CSV, SVG y PNG (sin dependencias).

export function descargar(nombre: string, contenido: Blob | string, tipo = 'text/plain') {
  const blob = typeof contenido === 'string' ? new Blob([contenido], { type: tipo }) : contenido
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

/** CSV con separador ";" y punto decimal (se abre bien en Excel en español). */
export function csv(filas: (string | number)[][]): string {
  return (
    '﻿' +
    filas
      .map((f) => f.map((c) => (typeof c === 'number' ? String(c) : `"${c.replace(/"/g, '""')}"`)).join(';'))
      .join('\r\n')
  )
}

const FUENTE = 'Inter, ui-sans-serif, system-ui, Segoe UI, Roboto, Arial, sans-serif'
const MONO = 'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace'

/** Copia del SVG con tamaño explícito, fondo blanco y fuentes en línea. */
function prepararSVG(svg: SVGSVGElement): { texto: string; w: number; h: number } {
  const r = svg.getBoundingClientRect()
  const w = Math.round(r.width)
  const h = Math.round(r.height)
  const copia = svg.cloneNode(true) as SVGSVGElement
  copia.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
  copia.setAttribute('width', String(w))
  copia.setAttribute('height', String(h))
  copia.setAttribute('font-family', FUENTE)
  copia.setAttribute('overflow', 'visible') // etiquetas que salen del dibujo (diagramas)
  copia.querySelectorAll('.font-mono').forEach((n) => n.setAttribute('font-family', MONO))
  const vb = svg.viewBox.baseVal
  const fondo = document.createElementNS('http://www.w3.org/2000/svg', 'rect')
  fondo.setAttribute('x', String(vb.x))
  fondo.setAttribute('y', String(vb.y))
  fondo.setAttribute('width', String(vb.width))
  fondo.setAttribute('height', String(vb.height))
  fondo.setAttribute('fill', 'white')
  copia.insertBefore(fondo, copia.firstChild)
  return { texto: new XMLSerializer().serializeToString(copia), w, h }
}

/** Une varios SVG de un contenedor en uno solo, respetando su posición en pantalla. */
export function componerSVG(contenedor: HTMLElement, titulos = true): { texto: string; w: number; h: number } {
  const base = contenedor.getBoundingClientRect()
  const partes: string[] = []
  contenedor.querySelectorAll('svg').forEach((svg) => {
    const r = svg.getBoundingClientRect()
    const { texto } = prepararSVG(svg as SVGSVGElement)
    const x = r.left - base.left
    const y = r.top - base.top
    partes.push(texto.replace('<svg', `<svg x="${x}" y="${y}"`))
  })
  if (titulos) {
    contenedor.querySelectorAll('figcaption').forEach((c) => {
      const r = c.getBoundingClientRect()
      partes.push(
        `<text x="${r.left - base.left + 4}" y="${r.top - base.top + 11}" font-size="11" font-weight="600" fill="#071b2b" font-family="${FUENTE}">${(c.firstElementChild?.textContent ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`,
      )
    })
  }
  const w = Math.round(base.width)
  const h = Math.round(base.height)
  return {
    texto: `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}"><rect width="${w}" height="${h}" fill="white"/>${partes.join('')}</svg>`,
    w,
    h,
  }
}

export function svgDeElemento(svg: SVGSVGElement) {
  return prepararSVG(svg)
}

export function descargarSVG(nombre: string, s: { texto: string }) {
  descargar(nombre, s.texto, 'image/svg+xml')
}

/** Rasteriza el SVG en un canvas (×escala) y descarga PNG. */
export function descargarPNG(nombre: string, s: { texto: string; w: number; h: number }, escala = 2) {
  const img = new Image()
  const url = URL.createObjectURL(new Blob([s.texto], { type: 'image/svg+xml' }))
  img.onload = () => {
    const canvas = document.createElement('canvas')
    canvas.width = s.w * escala
    canvas.height = s.h * escala
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.scale(escala, escala)
    ctx.drawImage(img, 0, 0, s.w, s.h)
    URL.revokeObjectURL(url)
    canvas.toBlob((b) => b && descargar(nombre, b))
  }
  img.src = url
}
