import type { ReactNode } from 'react'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '#/components'

/**
 * A group of related controls inside a settings page (a shadcn `Card`). The page header names the
 * page, so the title is optional and only used when a page has several sections.
 */
export function SettingsCard({
  title,
  description,
  children,
}: {
  title?: string
  description?: string
  children: ReactNode
}) {
  return (
    <Card className="min-w-0">
      {(title || description) && (
        <CardHeader>
          {title && <CardTitle className="break-words">{title}</CardTitle>}
          {description && <CardDescription className="text-pretty">{description}</CardDescription>}
        </CardHeader>
      )}
      <CardContent className="flex flex-col gap-4">{children}</CardContent>
    </Card>
  )
}
