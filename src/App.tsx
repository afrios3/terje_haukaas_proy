import { Header } from './components/Header.tsx'
import { InputPanel } from './components/InputPanel.tsx'
import { PushoverPanel } from './components/PushoverPanel.tsx'
import { StatePanel } from './components/StatePanel.tsx'
import { StructurePanel } from './components/StructurePanel.tsx'

export default function App() {
  return (
    <div className="min-h-screen">
      <Header />
      <main className="mx-auto grid max-w-[1800px] gap-4 p-4 lg:grid-cols-[300px_minmax(0,1fr)_400px]">
        {/* izquierda: entradas + pushover */}
        <aside className="flex flex-col gap-4">
          <InputPanel />
          <PushoverPanel />
        </aside>

        {/* centro: estructura */}
        <div className="flex flex-col gap-4">
          <StructurePanel />
        </div>

        {/* derecha: estados */}
        <aside>
          <StatePanel />
        </aside>
      </main>
    </div>
  )
}
