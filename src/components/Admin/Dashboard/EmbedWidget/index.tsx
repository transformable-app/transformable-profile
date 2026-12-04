import type { WidgetServerProps } from 'payload'

import type { Config } from '@/payload-types'

import { defaultEmbedHeight, getEmbedURL, isEmbedHeight } from './config'
import './index.scss'

export function EmbedWidget({
  widgetData,
}: Pick<WidgetServerProps<Config['widgets']['embed']>, 'widgetData'>) {
  const url = getEmbedURL(widgetData?.url)
  const height = isEmbedHeight(widgetData?.height) ? widgetData.height : defaultEmbedHeight

  return (
    <section className="dashboard-embed-widget">
      <h3>Embed</h3>
      {url ? (
        <iframe
          allowFullScreen
          height={height}
          loading="lazy"
          sandbox="allow-forms allow-popups allow-presentation allow-scripts"
          src={url.href}
          title={`Embedded content from ${url.hostname}`}
        />
      ) : (
        <p>Open the widget settings to enter an embed URL.</p>
      )}
    </section>
  )
}
