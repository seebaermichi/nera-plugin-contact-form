// @nera-static/plugin-contact-form — a contact form without a backend.
//
// `getAppData` reads config/contact-form.yaml from the site and writes
// `app.contactForm`, which the shipped view renders. Without a recipient or a
// valid field it writes nothing and warns, so the view's guard hides the form.
// `getAssets` ships the browser script the view loads. Both hooks are
// synchronous; the work lives in src/.
import { assertCoreVersion } from '@nera-static/plugin-utils/guard'
import { createLogger } from '@nera-static/plugin-utils/log'
import { assetEntries } from './src/assets.js'
import { loadConfig } from './src/config.js'
import { buildContactForm } from './src/form.js'

const log = createLogger('plugin-contact-form')

/**
 * Adds `app.contactForm` from the site's `config/contact-form.yaml`, keeping
 * every other `app` key. Fails the build on a core too old to call
 * `getAssets`: the form would render, but its script would never reach
 * `public/`.
 *
 * @param {{ app?: object }} [data]
 * @returns {object}
 */
export function getAppData({ app = {} } = {}) {
    assertCoreVersion({
        plugin: 'plugin-contact-form',
        from: import.meta.url,
        why: 'the getAssets hook, which ships the form script',
    })
    const config = loadConfig({ app, warn: log.warn })
    const contactForm = buildContactForm(config, { warn: log.warn })
    return contactForm ? { ...app, contactForm } : app
}

/**
 * Ships the browser script: `contact-form.js` to `public/_nera/`.
 *
 * @returns {{ from: string, to: string }[]}
 */
export function getAssets() {
    return assetEntries()
}
