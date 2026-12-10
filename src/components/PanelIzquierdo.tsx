// Panel izquierdo inferior: pestañas Pushover | Campo ‖R‖ (zoom del campo del plot).
import { useShallow } from 'zustand/react/shallow'
import { useApp } from '../store.ts'
import { CampoZoom } from './CampoZoom.tsx'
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
          { value: 'campo' as const, label: 'Campo ‖R‖' },
        ]}
        value={panel}
        onChange={setPanel}
      />
    </div>
  )
  return panel === 'pushover' ? <PushoverPanel tabs={tabs} /> : <CampoZoom tabs={tabs} />
}
