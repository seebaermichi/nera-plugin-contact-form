import fs from 'node:fs'
import path from 'node:path'
import { Window } from 'happy-dom'
import { describe, expect, it } from 'vitest'
import { appFor, renderForm, ROOT } from './helpers.js'

// The shipped client is a plain browser script, not a module. It is run with
// `document` and `window` passed in (via `new Function`) so each test gets its
// own document and a `window` whose `location.href` we can inspect instead of
// triggering a real navigation. The config it reads comes entirely from the
// JSON block the template renders — so these tests drive the real chain:
// YAML -> getAppData -> template -> client.
const clientSource = fs.readFileSync(
    path.join(ROOT, 'assets/contact-form.js'),
    'utf-8',
)

const BASE_FIELDS = `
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

const baseConfig = (extra = '') => `
recipient: hi@x.com
subject: Hello there
honeypot: website
error_required: REQUIRED
error_email: BAD EMAIL
${extra}
fields:${BASE_FIELDS}
`

// Build the form through the real hook for a config, render the template
// (with an optional translation map, as core supplies `t`) and run the client
// against it. `customize` changes the rendered HTML first, as a site's own copy
// of the template would.
const boot = (configYaml, { translations, customize = (html) => html } = {}) => {
    const html = customize(renderForm(appFor(configYaml), translations))

    const window = new Window({ url: 'https://site.test/' })
    const { document } = window
    document.body.innerHTML = html

    const location = { href: null }
    new Function('document', 'window', clientSource)(document, { location })
    document.dispatchEvent(new window.Event('DOMContentLoaded'))

    const submit = () =>
        document
            .querySelector('[data-contact-form]')
            .dispatchEvent(
                new window.Event('submit', { cancelable: true, bubbles: true }),
            )

    const set = (name, value) => {
        document.querySelector(`[name="${name}"]`).value = value
    }

    return { window, document, location, submit, set }
}

const fillValid = ({ set }) => {
    set('name', 'Jane')
    set('email', 'jane@example.com')
    set('message', 'Hello there')
}

describe('honeypot', () => {
    it('silently drops a submission that fills the decoy field', () => {
        const ctx = boot(baseConfig())
        fillValid(ctx)
        ctx.set('website', 'i am a bot')

        ctx.submit()

        expect(ctx.location.href).toBe(null)
        expect(
            ctx.document.querySelector('[data-contact-status]').textContent,
        ).toBe('')
    })

    it('builds the mailto when the decoy is empty', () => {
        const ctx = boot(baseConfig())
        fillValid(ctx)

        ctx.submit()

        expect(ctx.location.href).toContain('mailto:hi@x.com')
    })
})

describe('mailto construction', () => {
    it('encodes the subject and the field body', () => {
        const ctx = boot(baseConfig())
        fillValid(ctx)

        ctx.submit()

        const url = ctx.location.href
        expect(url).toContain('subject=Hello%20there')
        expect(url).toContain('Your%20name%3A%20Jane')
        expect(url).toContain('%0D%0A')
        expect(url).toContain('jane%40example.com')
    })

    it('rebuilds the recipient from char codes in jsassembly mode', () => {
        const ctx = boot(baseConfig('obfuscation: jsassembly'))
        fillValid(ctx)

        ctx.submit()

        expect(ctx.location.href).toContain('mailto:hi@x.com')
    })
})

describe('required-field validation', () => {
    it('shows the configured required message and no mailto', () => {
        const ctx = boot(baseConfig())
        ctx.set('name', 'Jane')

        ctx.submit()

        expect(ctx.location.href).toBe(null)
        expect(
            ctx.document.querySelector('[data-contact-status]').textContent,
        ).toBe('REQUIRED')
        expect(
            ctx.document.querySelectorAll('.contact-form__input--error').length,
        ).toBeGreaterThan(0)
    })

    it('clears previous errors on the next submit', () => {
        const ctx = boot(baseConfig())

        ctx.submit()
        expect(
            ctx.document.querySelectorAll('.contact-form__input--error').length,
        ).toBeGreaterThan(0)

        fillValid(ctx)
        ctx.submit()

        expect(ctx.location.href).toContain('mailto:')
        expect(
            ctx.document.querySelectorAll('.contact-form__input--error').length,
        ).toBe(0)
        expect(
            ctx.document.querySelector('[data-contact-status]').textContent,
        ).toBe('')
    })
})

describe('email validation', () => {
    it('rejects a malformed email with the configured email message', () => {
        const ctx = boot(baseConfig())
        ctx.set('name', 'Jane')
        ctx.set('email', 'not-an-email')
        ctx.set('message', 'Hi')

        ctx.submit()

        expect(ctx.location.href).toBe(null)
        expect(
            ctx.document.querySelector('[data-contact-status]').textContent,
        ).toBe('BAD EMAIL')
    })

    it('accepts a well-formed email', () => {
        const ctx = boot(baseConfig())
        fillValid(ctx)

        ctx.submit()

        expect(ctx.location.href).toContain('mailto:')
    })
})

describe('translatable checkbox labels', () => {
    const withCheckbox = (extra) => `
recipient: hi@x.com
subject: Betreff
honeypot: website
${extra}
fields:
    - name: name
      label: Name
      type: text
      required: true
    - name: news
      label: Newsletter
      type: checkbox
`

    it('writes the configured checked label into the body', () => {
        const ctx = boot(
            withCheckbox(
                'checkbox_checked_label: Ja\ncheckbox_unchecked_label: Nein',
            ),
        )
        ctx.set('name', 'Hans')
        ctx.document.querySelector('[name="news"]').checked = true

        ctx.submit()

        const body = decodeURIComponent(ctx.location.href.split('&body=')[1])
        expect(body).toContain('Newsletter: Ja')
    })

    it('writes the configured unchecked label when left empty', () => {
        const ctx = boot(
            withCheckbox(
                'checkbox_checked_label: Ja\ncheckbox_unchecked_label: Nein',
            ),
        )
        ctx.set('name', 'Hans')

        ctx.submit()

        const body = decodeURIComponent(ctx.location.href.split('&body=')[1])
        expect(body).toContain('Newsletter: Nein')
    })
})

describe('translation flows into the mailto and validation', () => {
    const KEYED = `
recipient: hi@x.com
subject: contact_subject
honeypot: website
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
        contact_req: 'Bitte ausfüllen',
        contact_yes: 'Ja',
        contact_no: 'Nein',
        contact_name: 'Ihr Name',
        contact_news: 'Newsletter',
    }

    it('uses the translated subject, labels and checkbox label in the email', () => {
        const ctx = boot(KEYED, { translations: DE })
        ctx.set('name', 'Hans')
        ctx.document.querySelector('[name="news"]').checked = true

        ctx.submit()

        const url = ctx.location.href
        expect(url).toContain('subject=Kontakt')
        const body = decodeURIComponent(url.split('&body=')[1])
        expect(body).toContain('Ihr Name: Hans')
        expect(body).toContain('Newsletter: Ja')
    })

    it('shows the translated required message', () => {
        const ctx = boot(KEYED, { translations: DE })

        ctx.submit()

        expect(
            ctx.document.querySelector('[data-contact-status]').textContent,
        ).toBe('Bitte ausfüllen')
    })
})

describe('choice fields', () => {
    const withRadio = (required) => `
recipient: hi@x.com
subject: S
honeypot: website
fields:
    - name: pref
      label: Preference
      type: radio
      required: ${required}
      options:
          - { value: a, label: Mornings }
          - { value: b, label: Evenings }
`

    const withSelect = (required) => `
recipient: hi@x.com
subject: S
honeypot: website
fields:
    - name: topic
      label: Topic
      type: select
      required: ${required}
      options:
          - { value: quote, label: A quote }
          - { value: repair, label: A repair }
`

    const bodyOf = (ctx) =>
        decodeURIComponent(ctx.location.href.split('&body=')[1])

    it('writes only the checked radio, by the label the visitor read', () => {
        const ctx = boot(withRadio(false))
        ctx.document.querySelector('#contact-pref-1').checked = true

        ctx.submit()

        const body = bodyOf(ctx)
        expect(body).toContain('Preference: Evenings')
        expect(body).not.toContain('Mornings')
        expect(body).not.toContain('Preference: b')
    })

    it('writes the translated label of the checked radio', () => {
        const ctx = boot(withRadio(false), { translations: { Evenings: 'Abends' } })
        ctx.document.querySelector('#contact-pref-1').checked = true

        ctx.submit()

        expect(bodyOf(ctx)).toContain('Preference: Abends')
    })

    it('falls back to the value when a custom template gives a radio no label', () => {
        const ctx = boot(withRadio(false))
        const radio = ctx.document.querySelector('#contact-pref-1')
        radio.closest('label').replaceWith(radio)
        radio.checked = true

        ctx.submit()

        expect(bodyOf(ctx)).toContain('Preference: b')
    })

    it('writes the selected option by its label, not its value', () => {
        const ctx = boot(withSelect(false))
        ctx.document.querySelector('#contact-topic').value = 'repair'

        ctx.submit()

        const body = bodyOf(ctx)
        expect(body).toContain('Topic: A repair')
        expect(body).not.toContain('Topic: repair')
    })

    it('writes the first option of an optional select left untouched', () => {
        const ctx = boot(withSelect(false))

        ctx.submit()

        expect(bodyOf(ctx)).toContain('Topic: A quote')
    })

    it('keeps a required select without a choice from building the mail', () => {
        const ctx = boot(withSelect(true))

        ctx.submit()
        expect(ctx.location.href).toBe(null)

        ctx.document.querySelector('#contact-topic').value = 'quote'
        ctx.submit()
        expect(bodyOf(ctx)).toContain('Topic: A quote')
    })

    it('requires at least one radio when the group is required', () => {
        const ctx = boot(withRadio(true))

        ctx.submit()
        expect(ctx.location.href).toBe(null)

        ctx.document.querySelector('#contact-pref-0').checked = true
        ctx.submit()
        expect(ctx.location.href).toContain('mailto:')
    })
})

// Every field type, the first one named like the config key `subject`.
const ALL_TYPES = `
recipient: hi@x.com
subject: Fixed & subject
fields:
    - { name: subject, label: Subject }
    - { name: email, label: Email, type: email }
    - { name: phone, label: Phone, type: tel }
    - { name: message, label: Message, type: textarea }
    - { name: topic, label: Topic, type: select, options: [{ value: a, label: Ärger }, { value: b, label: Other }] }
    - { name: reply, label: Reply by, type: radio, options: [{ value: m, label: Mail }, { value: p, label: By phone }] }
    - { name: news, label: News, type: checkbox }
`

const fillAllTypes = ({ document, set }) => {
    set('subject', ' Grüße & Fragen ')
    set('email', 'jane@example.com')
    set('phone', '+49 30 1')
    set('message', 'One\nTwo & drei')
    set('topic', 'a')
    document.querySelector('#contact-reply-1').checked = true
}

const mailto = (subject, body) =>
    `mailto:hi@x.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`

describe('the email without `subject_field`', () => {
    it('carries the fixed subject and every field as `label: value`', () => {
        const ctx = boot(ALL_TYPES)
        fillAllTypes(ctx)

        ctx.submit()

        // Written out, not built with mailto(): the exact bytes 2.0.1 sent,
        // except for the textarea's line break, a bare %0A there.
        expect(ctx.location.href).toBe(
            'mailto:hi@x.com?subject=Fixed%20%26%20subject&body=' +
                'Subject%3A%20%20Gr%C3%BC%C3%9Fe%20%26%20Fragen%20%0D%0A' +
                'Email%3A%20jane%40example.com%0D%0A' +
                'Phone%3A%20%2B49%2030%201%0D%0A' +
                'Message%3A%20One%0D%0ATwo%20%26%20drei%0D%0A' +
                'Topic%3A%20%C3%84rger%0D%0A' +
                'Reply%20by%3A%20By%20phone%0D%0A' +
                'News%3A%20No',
        )
    })

    it('keeps the label of an only field', () => {
        const ctx = boot('recipient: hi@x.com\nsubject: Fixed\nfields:\n  - { name: message, label: Message, type: textarea }')
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Fixed', 'Message: Hallo'))
    })

    it.each([
        ['\\n', 'One\nTwo', 'One%0D%0ATwo'],
        ['\\r\\n', 'One\r\nTwo', 'One%0D%0ATwo'],
        ['a blank line', 'One\n\nTwo', 'One%0D%0A%0D%0ATwo'],
    ])('sends %s in a textarea as an encoded CRLF', (_, text, encoded) => {
        const ctx = boot('recipient: hi@x.com\nsubject: Fixed\nfields:\n  - { name: message, label: Message, type: textarea }')
        ctx.set('message', text)

        ctx.submit()

        expect(ctx.location.href).toBe(`mailto:hi@x.com?subject=Fixed&body=Message%3A%20${encoded}`)
    })
})

describe('the email with `subject_field`', () => {
    const SUBJECT_AND_MESSAGE = `
recipient: hi@x.com
subject: Fixed
subject_field: topic
fields:
    - { name: topic, label: Subject }
    - { name: message, label: Message, type: textarea }
`

    // A form whose subject comes from `topic`, with the fields a test names.
    const withFields = (...fields) =>
        ['recipient: hi@x.com', 'subject: Fixed', 'subject_field: topic', 'fields:', ...fields.map((field) => `    - ${field}`)].join('\n')

    const MESSAGE = '{ name: message, label: Message, type: textarea }'
    const REPLY = '{ name: reply, label: Reply by, type: radio, options: [Mail, Phone] }'

    it('mails the field as the subject and the only other field without its label', () => {
        const ctx = boot(SUBJECT_AND_MESSAGE)
        ctx.set('topic', 'Test')
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe('mailto:hi@x.com?subject=Test&body=Hallo')
    })

    it.each([['empty', ''], ['blank', '   ']])('falls back to the fixed subject when the field is %s', (_, value) => {
        const ctx = boot(SUBJECT_AND_MESSAGE)
        ctx.set('topic', value)
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Fixed', 'Hallo'))
    })

    it('puts the subject on one trimmed line and keeps umlauts, `&` and line breaks', () => {
        const ctx = boot(SUBJECT_AND_MESSAGE)
        ctx.set('topic', '  Grüße \t &  Fragen? ')
        ctx.set('message', 'Zeile 1 & ä\nZeile 2\n\nEnde = 100 %')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Grüße & Fragen?', 'Zeile 1 & ä\r\nZeile 2\r\n\r\nEnde = 100 %'))
    })

    it('keeps the `label: value` lines with two fields left, one of them unanswered', () => {
        const ctx = boot(withFields('{ name: name, label: Name }', '{ name: topic, label: Subject }', MESSAGE))
        ctx.set('topic', 'Test')
        ctx.set('message', 'Eins\nZwei')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Test', 'Name: \r\nMessage: Eins\r\nZwei'))
    })

    it('counts an unanswered radio group as a field, so the message keeps its label', () => {
        const ctx = boot(withFields('{ name: topic, label: Subject }', MESSAGE, REPLY))
        ctx.set('topic', 'Test')
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Test', 'Message: Hallo'))
    })

    it('counts a radio group once when it is the only field left', () => {
        const ctx = boot(withFields('{ name: topic, label: Subject }', REPLY))
        ctx.set('topic', 'Test')
        ctx.document.querySelector('#contact-reply-1').checked = true

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Test', 'Phone'))
    })

    it('mails an only checkbox as its Yes/No text', () => {
        const ctx = boot(withFields('{ name: topic, label: Subject }', '{ name: news, label: News, type: checkbox }'))
        ctx.set('topic', 'Test')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Test', 'No'))
    })

    it('mails an empty body when the subject field is the only one', () => {
        const ctx = boot(withFields('{ name: topic, label: Subject }'))
        ctx.set('topic', 'Test')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Test', ''))
    })

    it('uses the translated label of the selected option', () => {
        const ctx = boot(
            withFields('{ name: topic, label: Topic, type: select, options: [{ value: a, label: topic_a }, { value: b, label: topic_b }] }', MESSAGE),
            { translations: { topic_b: 'Ein Angebot' } },
        )
        ctx.set('topic', 'b')
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Ein Angebot', 'Hallo'))
    })

    it('falls back to the fixed subject for an option with an empty value', () => {
        const ctx = boot(withFields('{ name: topic, label: Topic, type: select, options: [{ value: "", label: Please choose }, Repair] }', MESSAGE))
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Fixed', 'Hallo'))
    })

    const RADIO = '{ name: topic, label: Topic, type: radio, options: [{ value: a, label: A quote }, { value: b, label: A repair }] }'

    it('uses the label of the checked radio and drops the whole group from the body', () => {
        const ctx = boot(withFields(RADIO, MESSAGE))
        ctx.document.querySelector('#contact-topic-1').checked = true
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('A repair', 'Hallo'))
    })

    it('falls back to the fixed subject for a radio group without a choice', () => {
        const ctx = boot(withFields(RADIO, MESSAGE))
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Fixed', 'Hallo'))
    })

    it('keeps the text of a second field with the same name in the body', () => {
        const ctx = boot(withFields('{ name: topic, label: Subject }', '{ name: topic, label: Details }', MESSAGE))
        const [subject, details] = ctx.document.querySelectorAll('[name="topic"]')
        subject.value = 'Test'
        details.value = 'More'
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Test', 'Details: More\r\nMessage: Hallo'))
    })

    it('still requires a required subject field', () => {
        const ctx = boot(withFields('{ name: topic, label: Subject, required: true }', MESSAGE))
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(null)
        expect(ctx.document.querySelector('[name="topic"]').getAttribute('aria-invalid')).toBe('true')
    })

    it('mails as before with a template of 2.0.x, whose config block has no `subjectField`', () => {
        const ctx = boot(SUBJECT_AND_MESSAGE, {
            customize: (html) => {
                expect(html).toContain(',"subjectField":"topic"')
                return html.replace(',"subjectField":"topic"', '')
            },
        })
        ctx.set('topic', 'Test')
        ctx.set('message', 'Eins\nZwei')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Fixed', 'Subject: Test\r\nMessage: Eins\r\nZwei'))
    })

    it('mails as before when a customized template dropped the named field', () => {
        const ctx = boot(SUBJECT_AND_MESSAGE, {
            customize: (html) => html.replace('name="topic"', 'name="other"'),
        })
        ctx.set('message', 'Hallo')

        ctx.submit()

        expect(ctx.location.href).toBe(mailto('Fixed', 'Subject: \r\nMessage: Hallo'))
    })
})
