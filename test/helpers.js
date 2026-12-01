import path from 'node:path'
import pug from 'pug'
import { useSiteCwd } from '@nera-static/test-utils'
import { getAppData } from '../index.js'

export const ROOT = path.resolve(import.meta.dirname, '..')
export const TEMPLATE = path.join(ROOT, 'views/contact-form.pug')

/**
 * `app` as the hook returns it for a site whose config/contact-form.yaml is
 * `yaml` (`null`: the site has no such file). Stubs `process.cwd()` for the
 * running test.
 *
 * @param {string | null} yaml
 * @param {object} [app]
 * @returns {object}
 */
export function appFor(yaml, app = {}) {
    useSiteCwd(yaml === null ? {} : { 'config/contact-form.yaml': yaml })
    return getAppData({ app })
}

/**
 * The shipped view rendered the way core does: with a `t` translation helper
 * built from `translations` (a key without a translation renders literally).
 * Without `translations` no `t` is passed, as in a standalone render.
 *
 * @param {object} app
 * @param {Record<string, string>} [translations]
 * @returns {string}
 */
export function renderForm(app, translations) {
    const t = translations ? (key) => (key in translations ? translations[key] : key) : undefined
    return pug.renderFile(TEMPLATE, { app, t })
}
