// Panel izquierdo inferior: pestañas Pushover | Newton.
import { useShallow } from 'zustand/react/shallow'
import { useApp } from '../store.ts'
import { NewtonDetalle } from './NewtonDetalle.tsx'
import { PushoverPanel } from './PushoverPanel.tsx'
import { Segmented } from './ui.tsx'

export function PanelIzquierdo() {
  const { panel, setPanel } = useApp(
    useShallow((st) => ({ panel: st.panelIzq, setPanel: st.setPanelIzq })),
  )
  const tabs = (
    <div className="mb-2">
      <Segmented
        options={[
          { value: 'pushover' as const, label: 'Pushover' },
          { value: 'newton' as const, label: 'Newton ‖R‖' },
        ]}
        value={panel}
        onChange={setPanel}
      />
    </div>
  )
  return panel === 'pushover' ? <PushoverPanel tabs={tabs} /> : <NewtonDetalle tabs={tabs} />
}
