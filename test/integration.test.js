import fs from 'node:fs'
import path from 'node:path'
import { beforeAll, describe, expect, it } from 'vitest'
import { $, buildSite, makeSite, readPublic } from '@nera-static/test-utils'
import { ROOT, TEMPLATE } from './helpers.js'

// End to end through core's real pipeline: a throwaway site loads this
// repo's index.js as a local plugin, carries the shipped view under
// views/vendor/plugin-contact-form/ as `npx nera-contact-form` puts it there,
// includes it in its layout, and `run()` builds it.

const ENTRY = path.join(ROOT, 'index.js')
const SCRIPT = fs.readFileSync(path.join(ROOT, 'assets/contact-form.js'), 'utf-8')

const LAYOUT = [
    'doctype html',
    'html',
    '  body',
    '    main!= content',
    '    include vendor/plugin-contact-form/contact-form',
].join('\n')

const CONFIG = [
    'recipient: hello@example.com',
    'subject: contact_subject',
    'fields:',
    '    - { name: name, label: contact_name, required: true }',
    '    - { name: message, label: Message, type: textarea, required: true }',
].join('\n')

const APP = [
    'name: Demo',
    'lang: en',
    'origin: https://example.com/',
    'translations:',
    '    en: { contact_subject: Contact, contact_name: Your name }',
    '    de: { contact_subject: Kontakt, contact_name: Ihr Name }',
].join('\n')

/**
 * A bilingual site with a contact page per language on top of `makeSite`'s
 * defaults. `files` adds or overrides site files.
 *
 * @param {Record<string, string | null>} [files]
 * @returns {string} the site root
 */
function makeFormSite(files = {}) {
    return makeSite({
        plugins: { 'contact-form': ENTRY },
        files: {
            'views/layout.pug': LAYOUT,
            'views/vendor/plugin-contact-form/contact-form.pug': fs.readFileSync(TEMPLATE, 'utf-8'),
            'config/app.yaml': APP,
            'config/contact-form.yaml': CONFIG,
            'pages/contact.md': '---\nlayout: layout.pug\n---\nWrite to us.\n',
            'pages/de/kontakt.md': '---\nlayout: layout.pug\nlang: de\n---\nSchreiben Sie uns.\n',
            ...files,
        },
    })
}

const scripts = (html) => $(html)('script[src]').map((_, el) => $(html)(el).attr('src')).get()

describe('a site with a contact form', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeFormSite()
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('builds without warnings', () => {
        expect(warnings).toEqual([])
    })

    it('copies the browser script to public/_nera/contact-form.js, byte for byte', () => {
        expect(readPublic(root, '_nera/contact-form.js')).toBe(SCRIPT)
    })

    it('renders the form with a script tag for that file', () => {
        const html = readPublic(root, 'contact.html')
        const page = $(html)

        expect(page('form.contact-form[data-contact-form]')).toHaveLength(1)
        expect(page('[data-contact-field]').map((_, el) => page(el).attr('name')).get()).toEqual(['name', 'message'])
        expect(scripts(html)).toEqual(['/_nera/contact-form.js'])
        expect(html).not.toContain('hello@example.com')
    })

    it('resolves the translation keys for each page language', () => {
        const en = $(readPublic(root, 'contact.html'))
        const de = $(readPublic(root, 'de/kontakt.html'))

        expect(en('label[for="contact-name"]').text()).toBe('Your name')
        expect(de('label[for="contact-name"]').text()).toBe('Ihr Name')
        expect(JSON.parse(de('[data-contact-config]').text()).subject).toBe('Kontakt')
    })
})

describe('a site under base_path', () => {
    let root

    beforeAll(async () => {
        root = makeFormSite({ 'config/app.yaml': `${APP}\nbase_path: /sub\n` })
        await buildSite(root)
    }, 60_000)

    it('loads the script from under the base path', () => {
        expect(scripts(readPublic(root, 'contact.html'))).toEqual(['/sub/_nera/contact-form.js'])
        expect(readPublic(root, '_nera/contact-form.js')).toBe(SCRIPT)
    })
})

describe('a site without a recipient', () => {
    let root
    let warnings

    beforeAll(async () => {
        root = makeFormSite({ 'config/contact-form.yaml': null })
        warnings = (await buildSite(root)).warnings
    }, 60_000)

    it('renders no form and no script tag, and warns once', () => {
        const html = readPublic(root, 'contact.html')

        expect($(html)('form')).toHaveLength(0)
        expect(scripts(html)).toEqual([])
        expect(warnings).toEqual([
            '⚠️ plugin-contact-form: no `recipient` configured — the contact form will not render.',
        ])
    })
})
