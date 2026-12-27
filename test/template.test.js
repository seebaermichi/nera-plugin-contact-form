import { describe, expect, it } from 'vitest'
import { appFor, renderForm } from './helpers.js'

// views/contact-form.pug, rendered from what the hook returns for a config:
// the chain a build runs, YAML → getAppData → template.

const CONFIG = `
recipient: hello@example.com
subject: Contact form message
fields:
    - name: name
      label: Your name
      type: text
      required: true
    - name: email
      label: Your email
      type: email
      required: true
    - name: message
      label: Message
      type: textarea
      required: true
`

/** The inert JSON block the browser script reads, parsed. */
function configBlock(html) {
    const match = html.match(/<script type="application\/json" data-contact-config[^>]*>(.*?)<\/script>/)
    return match ? JSON.parse(match[1]) : null
}

describe('views/contact-form.pug', () => {
    it('renders the inert JSON config block and the field markup', () => {
        const html = renderForm(appFor(CONFIG))

        expect(html).toContain('type="application/json"')
        expect(html).toContain('data-contact-config')
        expect(html).toContain('contact-form__field--text')
        expect(html).toContain('src="/_nera/contact-form.js"')
    })

    it('escapes a "<" so a stray </script> in a value cannot break the block', () => {
        const html = renderForm(appFor('recipient: a@b.com\nsubject: "a </script> b"\nfields:\n  - name: x\n    label: X\n'))

        expect(html).not.toContain('a </script> b')
        expect(html).toContain('\\u003c')
        expect(configBlock(html).subject).toBe('a </script> b')
    })

    it('has no `subjectField` in the config block without `subject_field`', () => {
        expect(Object.keys(configBlock(renderForm(appFor(CONFIG)))))
            .toEqual(['subject', 'errorClass', 'messages', 'booleanLabels'])
    })

    it('carries the name of the `subject_field` in the config block, untranslated', () => {
        const html = renderForm(appFor(`subject_field: name\n${CONFIG}`), { name: 'Name' })

        expect(configBlock(html).subjectField).toBe('name')
    })

    it('puts no honeypot-specific attribute on the decoy field', () => {
        const html = renderForm(appFor(CONFIG))

        expect(html).not.toMatch(/honeypot/i)
        expect(html).toMatch(/contact-form__decoy[^>]*left:-9999px/)
    })

    it('escapes field labels that contain markup', () => {
        const html = renderForm(appFor('recipient: a@b.com\nfields:\n  - name: x\n    label: "<b>hi</b>"\n'))

        expect(html).not.toContain('<b>hi</b>')
        expect(html).toContain('&lt;b&gt;hi&lt;/b&gt;')
    })

    it('renders nothing when the form is not configured', () => {
        expect(renderForm(appFor(null))).toBe('')
    })

    it('renders the fields that survive a malformed list', () => {
        const app = appFor(
            ['recipient: a@b.com', 'fields:', '  - name: keep', '    label: Keep', '  -', '  - just-a-string', '  - label: no-name']
                .join('\n'),
        )

        expect(app.contactForm.fields.map((field) => field.name)).toEqual(['keep'])
        expect(renderForm(app)).toContain('name="keep"')
    })

    it('renders select options given as scalars and as mappings', () => {
        const html = renderForm(appFor([
            'recipient: a@b.com',
            'fields:',
            '  - name: topic',
            '    label: Topic',
            '    type: select',
            '    options:',
            '      - general',
            '      - { value: sup, label: Support }',
        ].join('\n')))

        expect(html).toContain('<option value="general">general</option>')
        expect(html).toContain('<option value="sup">Support</option>')
    })
})

describe('the recipient in the page', () => {
    it('keeps the plain address out of the rendered HTML (entities)', () => {
        const html = renderForm(appFor(CONFIG))

        expect(html).not.toContain('hello@example.com')
        expect(html).toContain('data-contact-recipient="&#')
    })

    it('carries only char codes in jsassembly mode', () => {
        const html = renderForm(appFor(`obfuscation: jsassembly\n${CONFIG}`))

        expect(html).not.toContain('hello@example.com')
        expect(html).not.toContain('data-contact-recipient=')
        expect(html).toContain('data-contact-recipient-codes="[104,101,')
    })
})

describe('translation via t()', () => {
    const KEYED = `
recipient: hello@example.com
subject: contact_subject
submit_label: contact_submit
error_required: contact_req
checkbox_checked_label: contact_yes
checkbox_unchecked_label: contact_no
fields:
    - name: name
      label: contact_name
      type: text
      required: true
    - name: news
      label: contact_news
      type: checkbox
`
    const DE = {
        contact_subject: 'Kontakt',
        contact_submit: 'Senden',
        contact_req: 'Bitte ausfüllen',
        contact_yes: 'Ja',
        contact_no: 'Nein',
        contact_name: 'Ihr Name',
        contact_news: 'Newsletter',
    }

    it('resolves labels for the page language', () => {
        const html = renderForm(appFor(KEYED), DE)

        expect(html).toContain('>Ihr Name<')
        expect(html).toContain('>Newsletter<')
        expect(html).toContain('>Senden<')
    })

    it('resolves the strings of the config block for the page language', () => {
        const config = configBlock(renderForm(appFor(KEYED), DE))

        expect(config.subject).toBe('Kontakt')
        expect(config.messages.required).toBe('Bitte ausfüllen')
        expect(config.booleanLabels).toEqual({ checked: 'Ja', unchecked: 'Nein' })
    })

    it('resolves the email-body label the script reads (data-contact-label)', () => {
        const html = renderForm(appFor(KEYED), DE)

        expect(html).toMatch(/name="news"[^>]*data-contact-label="Newsletter"/)
    })

    it('renders keys literally when no translation exists (single language)', () => {
        expect(renderForm(appFor(KEYED))).toContain('>contact_name<')
    })
})
