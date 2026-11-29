import { DownloadIcon } from 'lucide-react'
import { Button, Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components'
import { usePwaInstall } from './pwa-install-provider'

/** A settings card offering to install the app. Renders nothing when it can't be installed. */
export function InstallAppCard() {
  const { canInstall, openInstall } = usePwaInstall()
  if (!canInstall) return null
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Install Personas</CardTitle>
        <CardDescription className="text-pretty">
          Add it to your home screen or dock to open it like any other app, full screen and a tap away.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <Button className="self-start" onClick={openInstall}>
          <DownloadIcon data-icon="inline-start" /> Install app
        </Button>
      </CardContent>
    </Card>
  )
}
