import { APP_NAME, SITE_URL } from './brand'

/**
 * Head tags for a public page (spec 23): title, description, canonical and the Open Graph / Twitter
 * card. `path` is the page's own path ("/", "/privacy"); the share image is the same for every page.
 */
export function publicPageHead({ title, description, path }: { title: string; description: string; path: string }) {
  const url = `${SITE_URL}${path}`
  const image = `${SITE_URL}/og.png`
  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:site_name', content: APP_NAME },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:url', content: url },
      { property: 'og:image', content: image },
      { name: 'twitter:card', content: 'summary_large_image' },
      { name: 'twitter:title', content: title },
      { name: 'twitter:description', content: description },
      { name: 'twitter:image', content: image },
    ],
    links: [{ rel: 'canonical', href: url }],
  }
}
