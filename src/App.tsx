import { Bienvenida } from './components/Bienvenida.tsx'
import { Header } from './components/Header.tsx'
import { InputPanel } from './components/InputPanel.tsx'
import { NewtonPanel } from './components/NewtonPanel.tsx'
import { PanelIzquierdo } from './components/PanelIzquierdo.tsx'
import { StatePanel } from './components/StatePanel.tsx'
import { StructurePanel } from './components/StructurePanel.tsx'
import { useApp } from './store.ts'

export default function App() {
  const vista = useApp((s) => s.vista)
  // con "Diagramas" la columna derecha se ensancha para que los 5 esquemas entren en una vista
  const columnas =
    vista === 'diagramas'
      ? 'lg:grid-cols-[300px_minmax(0,1fr)_400px] xl:grid-cols-[370px_minmax(0,1fr)_560px]'
      : 'lg:grid-cols-[300px_minmax(0,1fr)_400px] xl:grid-cols-[370px_minmax(0,1fr)_400px]'

  return (
    <div className="flex min-h-screen flex-col lg:h-screen">
      <Header />
      <Bienvenida />
      {/* en pantallas grandes la app ocupa la ventana y cada columna se desplaza por separado */}
      <main
        className={`mx-auto grid w-full max-w-[1900px] flex-1 gap-3 p-3 lg:min-h-0 ${columnas}`}
      >
        <aside className="flex flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          <InputPanel />
          <PanelIzquierdo />
        </aside>

        {/* centro: el plot llena la altura disponible; si la ventana es baja, la columna
            se desplaza en vez de encoger el plot por debajo de su contenido (sin superposición) */}
        <div className="flex flex-col gap-3 lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          <StructurePanel />
          <NewtonPanel />
        </div>

        <aside className="lg:min-h-0 lg:overflow-y-auto lg:pr-1">
          <StatePanel />
        </aside>
      </main>
    </div>
  )
}
