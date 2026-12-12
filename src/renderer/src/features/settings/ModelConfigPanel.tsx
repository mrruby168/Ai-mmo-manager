import { useEffect, useState } from 'react'
import {
  chainSlot,
  chainWarnings,
  listModelChoices,
  selectionFromKey,
  selectionKey,
  setChainSlot
} from '@shared/modelConfig'
import type { AiSettings, ModelChain, ProviderView } from '@shared/types'
import { Listbox } from '../../common/Listbox'
import type { ListboxOption } from '../../common/Listbox'
import { ProviderLogo } from '../../common/ProviderLogo'
import { useLock } from '../../state/LockContext'
import { useToast } from '../../state/ToastContext'

interface ModelConfigPanelProps {
  ai: AiSettings
  providers: ProviderView[]
  onChanged: () => void
}

const SLOT_LABELS = ['AI chính', 'AI dự phòng 1', 'AI dự phòng 2'] as const

/**
 * Tab Settings → Model Configuration: chuỗi Chat A1 → A2 → A3 gồm đúng 3 dòng
 * (AI chính, AI dự phòng 1, AI dự phòng 2); lưu ngay khi đổi qua IPC
 * `settings:setModelConfig` với payload `{ chain }`.
 */
export function ModelConfigPanel({ ai, providers, onChanged }: ModelConfigPanelProps): React.JSX.Element {
  const { isAiBusy } = useLock()
  const { pushToast } = useToast()

  const [chain, setChain] = useState<ModelChain>(ai.taskModels.chat)
  const [saving, setSaving] = useState(false)

  // SettingsPage nạp lại settings sau mỗi lần lưu; đồng bộ lại state theo server.
  useEffect(() => {
    setChain(ai.taskModels.chat)
  }, [ai.taskModels.chat])

  const choices = listModelChoices(providers)
  const disabled = isAiBusy || saving || choices.length === 0
  const warnings = chainWarnings(chain, choices)

  async function save(nextChain: ModelChain): Promise<void> {
    setSaving(true)
    const result = await window.api.settings.setModelConfig({ chain: nextChain })
    setSaving(false)
    if (!result.ok) {
      pushToast(result.error.message, 'error')
      setChain(ai.taskModels.chat)
      return
    }
    setChain(result.data.ai.taskModels.chat)
    onChanged()
  }

  function handleSlotChange(index: number, value: string): void {
    const next = setChainSlot(chain, index, selectionFromKey(value))
    setChain(next)
    void save(next)
  }

  function optionsFor(index: number): ListboxOption[] {
    const usedElsewhere = new Set(chain.filter((_, slot) => slot !== index).map((selection) => selectionKey(selection)))
    const options: ListboxOption[] = choices.map((choice) => ({
      value: choice.key,
      label: choice.label,
      badge: choice.costTier === 'paid' ? 'Paid' : 'Free',
      icon: <ProviderLogo name={choice.providerName} baseUrl={choice.providerBaseUrl} size={18} />,
      disabled: usedElsewhere.has(choice.key)
    }))
    if (index > 0) {
      options.unshift({ value: '', label: 'Không dùng' })
    }
    return options
  }

  return (
    <div className="stack">
      <section className="card stack">
        <div className="section-title">
          <h2>Model Configuration</h2>
          <span className="muted">
            {choices.length} model từ {providers.length} Provider
          </span>
        </div>

        <p className="muted">AI chính lỗi thì tự chuyển sang dự phòng 1, rồi dự phòng 2. Không chọn trùng model trong cùng một chuỗi.</p>

        {choices.length === 0 ? (
          <div className="banner banner--info">
            Chưa có Model nào. Vào tab AI Settings để thêm Provider và Model trước, sau đó quay lại đây chọn AI chính/dự phòng.
          </div>
        ) : null}

        <div className="stack model-config__slots">
          {SLOT_LABELS.map((label, index) => (
            <div className="model-config__slot-row" key={label}>
              <span className="model-config__slot-label">{label}</span>
              <Listbox
                ariaLabel={label}
                options={optionsFor(index)}
                value={selectionKey(chainSlot(chain, index))}
                placeholder={index === 0 ? 'Chọn AI chính' : 'Không dùng'}
                disabled={disabled}
                onChange={(value) => handleSlotChange(index, value)}
              />
            </div>
          ))}
        </div>

        {chain.length === 0 ? <p className="muted">Chưa chọn AI chính.</p> : null}
        {warnings.map((warning) => (
          <p className="ai-task-picker__warning" role="alert" key={warning.index}>
            {warning.message}
          </p>
        ))}
      </section>
    </div>
  )
}
