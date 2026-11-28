import { useState } from 'react'
import type { FormEvent } from 'react'
import {
  useConnections,
  useCreateConnection,
  useCurrentUser,
  useDeleteConnection,
  useVault,
} from '#/data'
import type { Connection } from '#/data'
import { checkConnection, PROVIDER_LIST, PROVIDERS } from '#/lib/providers'
import type { ProviderId } from '#/lib/providers'
import { encryptApiKey } from '#/lib/vault'
import { dangerButton, ErrorText, Field, fieldClass, primaryButton, secondaryButton } from '#/components'
import { SettingsCard } from './settings-ui'

/** Provider connections: list, add (with a key check and encryption) and remove. */
export function ConnectionsCard() {
  const { data: connections = [], isPending, isError } = useConnections()
  const vault = useVault()

  return (
    <SettingsCard
      title="Connections"
      description="Add a key for each AI service you want to chat with. You can add several, even for the same service."
    >
      {isPending && <p className="m-0 text-[15px] text-ink-3">Loading…</p>}
      {isError && <ErrorText>Couldn’t load your connections. Refresh to try again.</ErrorText>}
      {!isPending && !isError && connections.length === 0 && (
        <p className="m-0 text-[15px] text-ink-3">No connections yet.</p>
      )}

      {connections.length > 0 && (
        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {connections.map((connection) => (
            <ConnectionRow key={connection.id} connection={connection} />
          ))}
        </ul>
      )}

      <div className="border-t border-line-soft pt-5">
        {vault.status === 'unlocked' ? (
          <AddConnectionForm />
        ) : (
          <p className="m-0 text-[15px] text-ink-2">
            {vault.status === 'loading'
              ? 'Loading…'
              : vault.status === 'no-vault'
                ? 'Create your key vault above to start adding connections.'
                : 'Unlock your key vault above to add connections.'}
          </p>
        )}
      </div>
    </SettingsCard>
  )
}

function ConnectionRow({ connection }: { connection: Connection }) {
  const remove = useDeleteConnection()
  const [confirming, setConfirming] = useState(false)

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-field px-3.5 py-2.5">
      <div className="min-w-0">
        <div className="truncate text-[15.5px] font-medium">{connection.label}</div>
        <div className="truncate text-[13px] text-ink-3">{PROVIDERS[connection.provider].name}</div>
      </div>
      {confirming ? (
        <div className="flex items-center gap-2">
          <button type="button" disabled={remove.isPending} onClick={() => remove.mutate(connection.id)} className={`${dangerButton} px-4 py-1.5 text-[14px]`}>
            {remove.isPending ? 'Removing…' : 'Remove'}
          </button>
          <button type="button" onClick={() => setConfirming(false)} className={`${secondaryButton} px-4 py-1.5 text-[14px]`}>
            Keep
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)} className="text-[14px] text-ink-3 underline underline-offset-4 hover:text-ink">
          Remove
        </button>
      )}
    </li>
  )
}

function AddConnectionForm() {
  const user = useCurrentUser()
  const vault = useVault()
  const create = useCreateConnection()
  const [providerId, setProviderId] = useState<ProviderId>('openrouter')
  const [label, setLabel] = useState('')
  const [apiKey, setApiKey] = useState('')
  const [baseUrl, setBaseUrl] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [warning, setWarning] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  const provider = PROVIDERS[providerId]
  const needsBaseUrl = provider.baseUrl === null

  const save = async (resolvedBaseUrl: string) => {
    if (!vault.vaultKey) throw new Error('Vault is locked.')
    const secret = await encryptApiKey(vault.vaultKey, user.$id, apiKey.trim())
    await create.mutateAsync({
      provider: providerId,
      label: label.trim() || provider.name,
      baseUrl: resolvedBaseUrl,
      secret,
    })
    setLabel('')
    setApiKey('')
    setBaseUrl('')
    setWarning(null)
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setError(null)
    setWarning(null)
    const key = apiKey.trim()
    const resolvedBaseUrl = (provider.baseUrl ?? baseUrl.trim()).replace(/\/+$/, '')
    if (!key) return setError('Paste your API key.')
    if (needsBaseUrl && !/^https:\/\//i.test(resolvedBaseUrl)) return setError('Enter the endpoint URL, starting with https://.')

    setBusy(true)
    try {
      const check = await checkConnection(providerId, resolvedBaseUrl, key)
      if (check.status === 'invalid-key') return setError(check.message)
      if (check.status === 'unreachable') return setWarning(check.message)
      await save(resolvedBaseUrl)
    } catch {
      setError('Couldn’t save the connection. Try again.')
    } finally {
      setBusy(false)
    }
  }

  const handleSaveAnyway = async () => {
    setBusy(true)
    setError(null)
    try {
      await save((provider.baseUrl ?? baseUrl.trim()).replace(/\/+$/, ''))
    } catch {
      setError('Couldn’t save the connection. Try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col gap-4">
      <h3 className="m-0 text-[16px] font-semibold">Add a connection</h3>
      <Field label="Service">
        <select
          value={providerId}
          onChange={(e) => {
            setProviderId(e.target.value as ProviderId)
            setWarning(null)
            setError(null)
          }}
          name="provider"
          className={`${fieldClass} bg-surface text-ink`}
        >
          {PROVIDER_LIST.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Name" hint="Shown in the app, for example “Personal” or “Work”.">
        <input value={label} onChange={(e) => setLabel(e.target.value)} name="connection-label" autoComplete="off" placeholder={provider.name} className={fieldClass} />
      </Field>
      {needsBaseUrl && (
        <Field label="Endpoint URL">
          <input
            type="url"
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
            name="connection-endpoint"
            autoComplete="off"
            spellCheck={false}
            placeholder={provider.baseUrlPlaceholder}
            className={fieldClass}
          />
        </Field>
      )}
      <Field label="API key" hint={provider.keyHelp}>
        <input
          type="password"
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
          name="connection-api-key"
          autoComplete="off"
          spellCheck={false}
          className={fieldClass}
        />
      </Field>

      {error && <ErrorText>{error}</ErrorText>}
      {warning && (
        <div role="alert" className="flex flex-col gap-3 rounded-md bg-field p-3.5 text-[14.5px] text-ink-2">
          <p className="m-0">{warning}</p>
          <button type="button" disabled={busy} onClick={() => void handleSaveAnyway()} className={`${secondaryButton} self-start`}>
            Save anyway
          </button>
        </div>
      )}

      <button type="submit" disabled={busy} className={`${primaryButton} self-start`}>
        {busy ? 'Checking…' : provider.canCheckKey ? 'Check and save' : 'Save connection'}
      </button>
    </form>
  )
}
