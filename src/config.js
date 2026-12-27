// The plugin's config: config/contact-form.yaml in the site. The readers of
// @nera-static/plugin-utils/config merge the file over defaults() key by key
// and warn about an unknown key or a bad value, which then keeps its default
// rather than failing the build.
//
// Every user-facing value (subject, submit label, messages, checkbox labels,
// intro and consent copy, field labels and placeholders) is a translation
// KEY: the template resolves it through Nera's `t()` for the page's language,
// falling back to the key itself. They are therefore kept exactly as written.
import { createConfigReader, loadPluginConfig } from '@nera-static/plugin-utils/config'
import { isText } from '@nera-static/plugin-utils/values'
import { normalizeFields } from './fields.js'

/** The config file's name in the site's config folder, without `.yaml`. */
export const CONFIG_NAME = 'contact-form'

/** The config file as the site owner knows it, the prefix of every config warning. */
export const CONFIG_FILE = `config/${CONFIG_NAME}.yaml`

/** How the recipient address is kept out of the readable page source. */
export const OBFUSCATIONS = ['entities', 'jsassembly']

/**
 * The field types that can supply the email's subject: a subject is one line
 * of text, so a `textarea` or a `checkbox` cannot.
 */
export const SUBJECT_FIELD_TYPES = ['text', 'email', 'tel', 'select', 'radio']

const DEFAULTS = Object.freeze({
    recipient: null,
    obfuscation: 'entities',
    honeypot: 'website',
    subject: 'Contact form message',
    subject_field: null,
    submit_label: 'Send message',
    error_required: 'Please fill in all required fields.',
    error_email: 'Please enter a valid email address.',
    checkbox_checked_label: 'Yes',
    checkbox_unchecked_label: 'No',
    intro_text: null,
    consent_text: null,
    fields: [],
})

// A name: trimmed text. A bad value warns and keeps the default.
const readTrimmed = (key) => (value, current, reader) =>
    isText(value) ? value.trim() : reader.bad(key, value, current)

// A translation key (or the final text): kept verbatim, since it is looked up
// as written. A bad value warns and keeps the default.
const readKey = (key) => (value, current, reader) =>
    isText(value) ? value : reader.bad(key, value, current)

const readObfuscation = (value, current, reader) =>
    OBFUSCATIONS.includes(value) ? value : reader.bad('obfuscation', value, current)

const readFields = (value, current, reader) =>
    Array.isArray(value) ? normalizeFields(value, { warn: reader.warn }) : reader.bad('fields', value, current)

const READERS = {
    recipient: readTrimmed('recipient'),
    obfuscation: readObfuscation,
    honeypot: readTrimmed('honeypot'),
    subject: readKey('subject'),
    subject_field: readTrimmed('subject_field'),
    submit_label: readKey('submit_label'),
    error_required: readKey('error_required'),
    error_email: readKey('error_email'),
    checkbox_checked_label: readKey('checkbox_checked_label'),
    checkbox_unchecked_label: readKey('checkbox_unchecked_label'),
    intro_text: readKey('intro_text'),
    consent_text: readKey('consent_text'),
    fields: readFields,
}

// `subject_field` once every key is read, since it may stand above `fields` in
// the file: the name when a field that can supply the subject has it, else
// `null` with a warning. Without any valid field it stays silent, because the
// form does not render and buildContactForm says why.
function checkSubjectField({ subject_field: name, fields }, warn) {
    if (name === null || fields.length === 0) return null

    const named = fields.filter((field) => field.name === name)
    if (named.length === 0) {
        warn(`ignoring \`subject_field\`, no field is named "${name}".`)
        return null
    }

    const unsuitable = named.find((field) => !SUBJECT_FIELD_TYPES.includes(field.type))
    if (unsuitable) {
        warn(
            `ignoring \`subject_field\`, field "${name}" is a ${unsuitable.type}; ` +
                `use a field of type ${SUBJECT_FIELD_TYPES.join(', ')}.`,
        )
        return null
    }

    return name
}

/** The full default config, a fresh copy on every call. */
export function defaults() {
    return structuredClone(DEFAULTS)
}

/**
 * The config from a parsed config/contact-form.yaml: defaults() with every
 * valid key of `raw` over it. Pure apart from warnings; `normalizeConfig({})`
 * is the full default config.
 * @param {unknown} raw the parsed file (`{}` when it is missing)
 * @param {{ warn?: (message: string) => void }} [options] where warnings go
 * @returns {object} the complete, validated config
 */
export function normalizeConfig(raw, { warn } = {}) {
    const reader = createConfigReader({ file: CONFIG_FILE, defaults: DEFAULTS, readers: READERS, warn })
    const config = reader.normalize(raw)
    return { ...config, subject_field: checkSubjectField(config, reader.warn) }
}

/**
 * The site's config: config/contact-form.yaml below `cwd`, in
 * `app.folders.config` when the site moved its config folder. Called inside
 * the hook, not at module scope, so each build (and each test) sees the
 * current file.
 * @param {{ cwd?: string, app?: object, warn?: (message: string) => void }} [options]
 * @returns {ReturnType<typeof normalizeConfig>}
 */
export function loadConfig({ cwd = process.cwd(), app, warn } = {}) {
    return normalizeConfig(loadPluginConfig(CONFIG_NAME, { cwd, app }), { warn })
}
