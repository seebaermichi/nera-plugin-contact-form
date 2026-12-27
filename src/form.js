// `app.contactForm`: the validated config as the shipped template reads it.

// The class the browser script toggles on an invalid field. Part of the BEM
// contract, carried in the data so the script hard-codes nothing. A CSS class
// is the same in every language, so it is no translation key.
const ERROR_CLASS = 'contact-form__input--error'

// Every character as an HTML numeric entity, so the address never appears as
// readable text in the page source. The browser decodes the attribute back to
// the plain address for the script. It deters naïve address scrapers, not
// determined ones.
const encodeEntities = (value) => value.split('').map((char) => `&#${char.charCodeAt(0)};`).join('')

// The address as a list of char codes. In `jsassembly` mode this is all the
// page carries; the script rebuilds the address with String.fromCharCode.
const toCharCodes = (value) => value.split('').map((char) => char.charCodeAt(0))

/**
 * The form for `app.contactForm`, or `null` when it cannot work (no recipient
 * or no valid field), with a warning that says so. The user-facing values are
 * translation keys: the plugin has no page language, so the template resolves
 * each through `t()` at render time and one field definition serves every
 * language.
 * @param {ReturnType<typeof import('./config.js').normalizeConfig>} config
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {object | null}
 */
export function buildContactForm(config, { warn = () => {} } = {}) {
    if (!config.recipient) {
        warn('no `recipient` configured — the contact form will not render.')
        return null
    }

    if (config.fields.length === 0) {
        warn('no valid `fields` configured — the contact form will not render.')
        return null
    }

    // A real field sharing the honeypot's name (easy with the default
    // `website`) renders two elements with the same `id='contact-<name>'`.
    // The form still works, since the script tells them apart by the
    // `data-contact-field` marker, but the HTML is invalid, so say so.
    if (config.fields.some((field) => field.name === config.honeypot)) {
        warn(
            `field "${config.honeypot}" has the same name as the honeypot — ` +
                'set `honeypot:` to a name no field uses.',
        )
    }

    const contactForm = {
        recipientMode: config.obfuscation,
        // Rendered as the honeypot input's `name` only. Nothing in the page
        // labels it as a trap; the script identifies it structurally, as the
        // one named control without a `data-contact-field` marker.
        honeypot: config.honeypot,
        errorClass: ERROR_CLASS,
        submitLabel: config.submit_label,
        subject: config.subject,
        messages: {
            required: config.error_required,
            email: config.error_email,
        },
        booleanLabels: {
            checked: config.checkbox_checked_label,
            unchecked: config.checkbox_unchecked_label,
        },
        fields: config.fields,
    }

    // The name of the field whose value is the subject; `subject` is then the
    // fallback for a field left empty.
    if (config.subject_field) contactForm.subjectField = config.subject_field

    // Injected as HTML by the template, so a privacy-policy link works.
    if (config.intro_text) contactForm.introText = config.intro_text
    if (config.consent_text) contactForm.consentText = config.consent_text

    if (config.obfuscation === 'jsassembly') {
        contactForm.recipientCodes = JSON.stringify(toCharCodes(config.recipient))
    } else {
        contactForm.recipient = encodeEntities(config.recipient)
    }

    return contactForm
}
