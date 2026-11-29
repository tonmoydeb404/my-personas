import { useId, useMemo, useState } from 'react'
import {
  Button,
  Field,
  FieldDescription,
  FieldLabel,
  Input,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from '#/components'
import { useConnectionModels } from '#/data'
import type { Connection } from '#/data'
import { PROVIDERS } from '#/lib/providers'

/** Select values must be non-empty strings; these stand for "no model" and "type my own". */
export const NO_MODEL = '__none__'
export const CUSTOM_MODEL = '__custom__'

/**
 * One connection + model row (spec 08's addendum, shared by the persona's model slots, spec 14,
 * and the persona generator's drafting model, spec 20). Lists the provider's models through the
 * API; "Custom model…" swaps to free text for Azure deployments and unlisted ids. An empty model
 * means the `noneLabel` state ("No model" / "Same as chat model").
 */
export function ModelPicker(props: {
  id: string
  label: string
  connections: Array<Connection>
  connectionId: string
  onConnectionIdChange: (id: string) => void
  modelId: string
  onModelIdChange: (id: string) => void
  noneLabel: string
  noneDescription: string
}) {
  const [manual, setManual] = useState(false)
  const modelListId = useId()
  const activeConnection =
    props.connections.find((c) => c.id === props.connectionId) ??
    props.connections.at(0)
  const modelsQuery = useConnectionModels(activeConnection)
  const suggestions = modelsQuery.data ?? []
  const modelsLoading = modelsQuery.fetchStatus === 'fetching'
  // The saved model stays selectable even when the provider no longer lists it.
  const modelOptions = useMemo(
    () =>
      Array.from(new Set([...suggestions, props.modelId].filter(Boolean))).sort(
        (a, b) => a.localeCompare(b),
      ),
    [suggestions, props.modelId],
  )
  const providerName = activeConnection
    ? PROVIDERS[activeConnection.provider].name
    : 'your provider'

  return (
    <>
      <Field>
        <FieldLabel htmlFor={`${props.id}-connection`}>Connection</FieldLabel>
        <Select
          value={activeConnection?.id ?? ''}
          onValueChange={props.onConnectionIdChange}
        >
          <SelectTrigger id={`${props.id}-connection`} className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectGroup>
              {props.connections.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.label} ({PROVIDERS[c.provider].name})
                </SelectItem>
              ))}
            </SelectGroup>
          </SelectContent>
        </Select>
      </Field>
      <Field>
        <FieldLabel htmlFor={`${props.id}-model`}>{props.label}</FieldLabel>
        {suggestions.length > 0 && !manual ? (
          <>
            <Select
              value={props.modelId || (modelsLoading ? '' : NO_MODEL)}
              onValueChange={(value) => {
                if (value === CUSTOM_MODEL) return setManual(true)
                props.onModelIdChange(value === NO_MODEL ? '' : value)
              }}
            >
              <SelectTrigger id={`${props.id}-model`} className="w-full">
                <SelectValue placeholder="Loading models…" />
              </SelectTrigger>
              <SelectContent className="max-h-72">
                <SelectGroup>
                  <SelectItem value={NO_MODEL}>{props.noneLabel}</SelectItem>
                  {modelOptions.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                  <SelectSeparator />
                  <SelectItem value={CUSTOM_MODEL}>Custom model…</SelectItem>
                </SelectGroup>
              </SelectContent>
            </Select>
            <FieldDescription>
              {props.modelId
                ? `${modelOptions.length} models from ${providerName}.`
                : `${props.noneDescription} Models: ${modelOptions.length} from ${providerName}.`}
            </FieldDescription>
          </>
        ) : (
          <>
            <Input
              id={`${props.id}-model`}
              value={props.modelId}
              onChange={(e) => props.onModelIdChange(e.target.value)}
              name="model"
              list={modelListId}
              autoComplete="off"
              spellCheck={false}
              placeholder="For example openai/gpt-4o-mini…"
            />
            <datalist id={modelListId}>
              {suggestions.slice(0, 500).map((m) => (
                <option key={m} value={m} />
              ))}
            </datalist>
            <FieldDescription>
              Type the exact model name from your provider. For Azure, use your
              deployment name.
            </FieldDescription>
            {suggestions.length > 0 && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="self-start"
                onClick={() => setManual(false)}
              >
                Choose from the list
              </Button>
            )}
          </>
        )}
      </Field>
    </>
  )
}
