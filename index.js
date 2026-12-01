// @nera-static/plugin-contact-form — a contact form without a backend.
//
// `getAppData` reads config/contact-form.yaml from the site and writes
// `app.contactForm`, which the shipped view renders. Without a recipient or a
// valid field it writes nothing and warns, so the view's guard hides the form.
// The hook is synchronous; the work lives in src/.
import { createLogger } from '@nera-static/plugin-utils/log'
import { loadConfig } from './src/config.js'
import { buildContactForm } from './src/form.js'

const log = createLogger('plugin-contact-form')

export function getAppData({ app = {} } = {}) {
    const config = loadConfig({ app, warn: log.warn })
    const contactForm = buildContactForm(config, { warn: log.warn })
    return contactForm ? { ...app, contactForm } : app
}
