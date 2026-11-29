import { useId, useState } from 'react'
import type { FormEvent } from 'react'
import { Link } from '@tanstack/react-router'
import {
  Alert,
  AlertDescription,
  Button,
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  Input,
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemTitle,
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
  Skeleton,
  Spinner,
} from '#/components'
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
import { SettingsPageShell } from './settings-page-shell'
import { SettingsCard } from './settings-ui'

/** Provider connections: the saved list, and a form to add one (with a key check and encryption). */
export function ConnectionsPage() {
  const { data: connections = [], isPending, isError } = useConnections()
  const vault = useVault()

  return (
    <SettingsPageShell title="Connections">
      <SettingsCard
        title="Your connections"
        description="Add a key for each service you want to chat through. You can add several, even for the same service."
      >
        {isPending && <Skeleton className="h-14 w-full" />}
        {isError && (
          <Alert variant="destructive">
            <AlertDescription>Couldn’t load your connections. Refresh to try again.</AlertDescription>
          </Alert>
        )}
        {!isPending && !isError && connections.length === 0 && (
          <p className="m-0 text-sm text-muted-foreground">No connections yet.</p>
        )}
        {connections.length > 0 && (
          <ItemGroup className="gap-2">
            {connections.map((connection) => (
              <ConnectionRow key={connection.id} connection={connection} />
            ))}
          </ItemGroup>
        )}
      </SettingsCard>

      <SettingsCard title="Add a connection">
        {vault.status === 'unlocked' ? (
          <AddConnectionForm />
        ) : vault.status === 'loading' ? (
          <Skeleton className="h-9 w-full" />
        ) : (
          <p className="m-0 text-sm leading-relaxed text-muted-foreground">
            {vault.status === 'no-vault' ? 'Create your key vault' : 'Unlock your key vault'} to add connections.{' '}
            <Link to="/app/settings/vault" className="font-medium text-brand-ink underline underline-offset-4">
              Open Key vault
            </Link>
          </p>
        )}
      </SettingsCard>
    </SettingsPageShell>
  )
}

function ConnectionRow({ connection }: { connection: Connection }) {
  const remove = useDeleteConnection()
  const [confirming, setConfirming] = useState(false)

  return (
    <Item variant="muted" size="sm">
      <ItemContent className="min-w-0">
        <ItemTitle className="max-w-full truncate">{connection.label}</ItemTitle>
        <ItemDescription className="truncate">{PROVIDERS[connection.provider].name}</ItemDescription>
      </ItemContent>
      <ItemActions>
        {confirming ? (
          <>
            <Button size="sm" variant="destructive" disabled={remove.isPending} onClick={() => remove.mutate(connection.id)}>
              {remove.isPending && <Spinner data-icon="inline-start" />}
              {remove.isPending ? 'Removing…' : 'Remove'}
            </Button>
            <Button size="sm" variant="outline" onClick={() => setConfirming(false)}>
              Keep
            </Button>
          </>
        ) : (
          <Button size="sm" variant="ghost" onClick={() => setConfirming(true)}>
            Remove
          </Button>
        )}
      </ItemActions>
    </Item>
  )
}

function AddConnectionForm() {
  const user = useCurrentUser()
  const vault = useVault()
  const create = useCreateConnection()
  const id = useId()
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
    if (needsBaseUrl && !/^(https:\/\/|http:\/\/localhost)/i.test(resolvedBaseUrl)) {
      return setError('Enter the endpoint URL, starting with https:// (or http://localhost for a local model).')
    }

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
    <form onSubmit={(e) => void handleSubmit(e)}>
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor={`${id}-provider`}>Service</FieldLabel>
          <Select
            value={providerId}
            onValueChange={(value) => {
              setProviderId(value as ProviderId)
              setWarning(null)
              setError(null)
            }}
          >
            <SelectTrigger id={`${id}-provider`} className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectGroup>
                {PROVIDER_LIST.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectGroup>
            </SelectContent>
          </Select>
        </Field>
        <Field>
          <FieldLabel htmlFor={`${id}-label`}>Name</FieldLabel>
          <Input
            id={`${id}-label`}
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            name="connection-label"
            autoComplete="off"
            placeholder={provider.name}
          />
          <FieldDescription>Shown in the app, for example “Personal” or “Work”.</FieldDescription>
        </Field>
        {needsBaseUrl && (
          <Field>
            <FieldLabel htmlFor={`${id}-endpoint`}>Endpoint URL</FieldLabel>
            <Input
              id={`${id}-endpoint`}
              type="url"
              value={baseUrl}
              onChange={(e) => setBaseUrl(e.target.value)}
              name="connection-endpoint"
              autoComplete="off"
              spellCheck={false}
              placeholder={provider.baseUrlPlaceholder}
            />
          </Field>
        )}
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor={`${id}-key`}>API key</FieldLabel>
          <Input
            id={`${id}-key`}
            type="password"
            value={apiKey}
            onChange={(e) => setApiKey(e.target.value)}
            name="connection-api-key"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
          />
          <FieldDescription>{provider.keyHelp}</FieldDescription>
          <FieldError>{error}</FieldError>
        </Field>

        {warning && (
          <Alert>
            <AlertDescription className="flex flex-col items-start gap-3">
              {warning}
              <Button type="button" size="sm" variant="outline" disabled={busy} onClick={() => void handleSaveAnyway()}>
                Save anyway
              </Button>
            </AlertDescription>
          </Alert>
        )}

        <Button type="submit" disabled={busy} className="self-start">
          {busy && <Spinner data-icon="inline-start" />}
          {busy ? 'Checking…' : provider.canCheckKey ? 'Check and save' : 'Save connection'}
        </Button>
      </FieldGroup>
    </form>
  )
}
