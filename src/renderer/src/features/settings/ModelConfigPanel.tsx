import { useEffect, useState } from 'react'
import { Cpu, Layers } from 'lucide-react'
import {
  chainSlot,
  chainWarnings,
  firstUnusedModelSelection,
  listModelChoices,
  modelsOfProvider,
  selectionFromKey,
  selectionKey,
  setChainSlot
} from '@shared/modelConfig'
import type { AiSettings, ModelChain, ProviderView } from '@shared/types'
import { Listbox } from '../../common/Listbox'
import type { ListboxOption } from '../../common/Listbox'
import { ProviderLogo } from '../../common/ProviderLogo'
import { useToast } from '../../state/ToastContext'

interface ModelConfigPanelProps {
  ai: AiSettings
  providers: ProviderView[]
  onChanged: () => void
}

const SLOT_LABELS = ['AI chính', 'AI dự phòng 1', 'AI dự phòng 2'] as const

/**
 * Tab Settings → Model Configuration (đợt D): mỗi vị trí A1/A2/A3 gồm 2 khung riêng —
 * Provider rồi Model (model lọc theo Provider đã chọn). Logic chuỗi và hợp đồng lưu
 * `taskModels.chat` giữ nguyên như trước; chỉ đổi giao diện.
 */
export function ModelConfigPanel({ ai, providers, onChanged }: ModelConfigPanelProps): React.JSX.Element {
  const { pushToast } = useToast()

  const [chain, setChain] = useState<ModelChain>(ai.taskModels.chat)
  const [saving, setSaving] = useState(false)

  // SettingsPage nạp lại settings sau mỗi lần lưu; đồng bộ lại state theo server.
  useEffect(() => {
    setChain(ai.taskModels.chat)
  }, [ai.taskModels.chat])

  const choices = listModelChoices(providers)
  const disabled = saving || choices.length === 0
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

  function handleProviderChange(index: number, providerId: string): void {
    if (!providerId) {
      const next = setChainSlot(chain, index, null)
      setChain(next)
      void save(next)
      return
    }
    const usedKeys = new Set(
      chain.filter((_, slot) => slot !== index).map((selection) => selectionKey(selection))
    )
    const nextSelection = firstUnusedModelSelection(providers, providerId, usedKeys)
    const next = setChainSlot(chain, index, nextSelection)
    setChain(next)
    void save(next)
  }

  function handleModelChange(index: number, value: string): void {
    const next = setChainSlot(chain, index, selectionFromKey(value))
    setChain(next)
    void save(next)
  }

  function providerOptions(index: number): ListboxOption[] {
    const options: ListboxOption[] = providers.map((provider) => ({
      value: provider.id,
      label: provider.hasApiKey ? provider.name : `${provider.name} · Thiếu API Key`,
      icon: <ProviderLogo name={provider.name} baseUrl={provider.baseUrl} size={18} />
    }))
    if (index > 0) {
      options.unshift({ value: '', label: 'Không dùng' })
    }
    return options
  }

  function modelOptions(index: number, providerId: string): ListboxOption[] {
    const usedElsewhere = new Set(
      chain.filter((_, slot) => slot !== index).map((selection) => selectionKey(selection))
    )
    return modelsOfProvider(providers, providerId).map((model) => {
      const selection = { providerId, modelId: model.id }
      return {
        value: selectionKey(selection),
        label: model.supportsTools ? model.label : `${model.label} (không hỗ trợ tool calling)`,
        badge: model.costTier === 'paid' ? 'Paid' : 'Free',
        disabled: usedElsewhere.has(selectionKey(selection))
      }
    })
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

        <div className="model-config__grid-head" aria-hidden="true">
          <span />
          <span className="model-config__column-label">
            <Layers size={14} /> Provider
          </span>
          <span className="model-config__column-label">
            <Cpu size={14} /> Model
          </span>
        </div>

        <div className="stack model-config__slots">
          {SLOT_LABELS.map((label, index) => {
            const selection = chainSlot(chain, index)
            const providerId = selection?.providerId ?? ''
            return (
              <div className="model-config__slot-row" key={label}>
                <span className="model-config__slot-label">{label}</span>
                <Listbox
                  ariaLabel={`${label} — Provider`}
                  options={providerOptions(index)}
                  value={providerId}
                  placeholder={index === 0 ? 'Chọn Provider' : 'Không dùng'}
                  disabled={disabled}
                  onChange={(value) => handleProviderChange(index, value)}
                />
                <Listbox
                  ariaLabel={`${label} — Model`}
                  options={providerId ? modelOptions(index, providerId) : []}
                  value={selectionKey(selection)}
                  placeholder={providerId ? 'Chọn model' : 'Chọn Provider trước'}
                  disabled={disabled || !providerId}
                  onChange={(value) => handleModelChange(index, value)}
                />
              </div>
            )
          })}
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
