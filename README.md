# @nera-static/plugin-contact-form

[![Test](https://github.com/seebaermichi/nera-plugin-contact-form/actions/workflows/test.yml/badge.svg)](https://github.com/seebaermichi/nera-plugin-contact-form/actions/workflows/test.yml)
[![npm version](https://img.shields.io/npm/v/@nera-static/plugin-contact-form)](https://www.npmjs.com/package/@nera-static/plugin-contact-form)

A plugin for the [Nera](https://github.com/seebaermichi/nera) static site
generator that renders a **contact form without a backend**. You declare the
fields in YAML; on submit a small client-side script assembles a `mailto:` link
and opens the visitor's own email client with the subject and message
pre-filled. Nothing is stored, and nothing is sent over the network by your
site — which makes it about as privacy-friendly as a contact form gets (see
[Data protection and GDPR](#data-protection-and-gdpr)).

> Requires `@nera-static/core` **4.13.0 or later** (see [Compatibility](#-compatibility)).

📖 **Documentation:** [nera.js.org](https://nera.js.org)

## ✨ Features

- Fully client-side — no backend, no framework, no third-party service
- Fields declared in `config/contact-form.yaml`: `text`, `email`, `tel`,
  `textarea`, `select`, `checkbox`, `radio`
- Builds a `mailto:` link from the fields and opens the mail client
- A fixed subject line, or one the visitor writes or chooses in a field
  (`subject_field`)
- **Translatable** via Nera's own `t()` helper — fields declared once, labels
  and messages resolved per page language from `config/app.yaml`
- All user-facing text is configurable and translatable — the shipped client
  script contains no strings of its own
- Recipient address kept out of readable page source (HTML entities by default,
  or JS char-code assembly)
- Built-in **honeypot** that silently drops bot submissions; no attribute or
  config value marks it as a trap — the client script finds it structurally
- Client-side required-field and email validation with your own messages
- Ships a Pug template with BEM-compatible markup, published on request, and a
  browser script every build copies to `public/_nera/contact-form.js`
- Exposes the form data as `app.contactForm` for custom markup
- Config checks: an unknown key or a bad value in `config/contact-form.yaml`
  prints a warning that names the file (see [Warnings](#️-warnings))

## 🚀 Installation

```bash
nera add contact-form
```

`nera add` installs the package, copies `config/contact-form.yaml` into your
site when it has none, and publishes the template (see
[Template Publishing](#️-template-publishing)). By hand:

```bash
npm install @nera-static/plugin-contact-form
cp node_modules/@nera-static/plugin-contact-form/config/contact-form.yaml config/
npx nera-contact-form
```

Nera detects the plugin and applies it during `nera build`. Then set your
`recipient` in `config/contact-form.yaml`: the copied file has none, and until
it has one the form does not render and the build says so.

## 🧩 Usage

The form markup is **Pug, and belongs in a view** — a layout or a partial in
your views folder. Nera renders `pages/**/*.md` as Markdown, so Pug pasted into
a Markdown page is published as literal text.

The paths below are for a site scaffolded with `nera new`, whose presentation
lives in `theme/views/`. On an older site that renders from
root `views/`, drop the `theme/` prefix — `npx nera-contact-form` picks the
right destination automatically.

### 1. Publish the template

```bash
npx nera-contact-form
```

This copies `contact-form.pug` to `theme/views/vendor/plugin-contact-form/`
(`nera add contact-form` has already done it). See
[Template Publishing](#️-template-publishing) for how re-publishing skips an
existing copy and what `--force` does.

The browser script needs no step of yours: every build copies it to
`public/_nera/contact-form.js`, and the template loads it from
`/_nera/contact-form.js`.

### 2. Add a page and a layout that shows it

The page and layout live in **your site**, not in the plugin. Create
`pages/contact.md`; its body is rendered as intro copy above the form:

```markdown
---
layout: pages/contact.pug
title: Contact
---

## Get in touch

Fill in the form below and your email client will open with everything ready to
send.
```

The `---` frontmatter must be the **first line** of the file, and it must set
`layout` — a page without a `layout` is skipped by Nera without any message.

Then create the layout `theme/views/pages/contact.pug`, which renders the page
content and includes the form partial:

```pug
extends ../layouts/layout

block content
  main.contact
    != content
    include ../vendor/plugin-contact-form/contact-form
```

`layouts/layout` is the base layout `nera new` scaffolds; extend your own base
layout if it is named differently. Include paths are relative to the including
file, so the `../` above assumes a layout one level below the views folder
(here `theme/views/pages/`). Adjust the number of `../` segments to match, or
use the location-independent form instead — there is no `views/` segment in
it:

```pug
include /vendor/plugin-contact-form/contact-form
```

Run `nera build` (or `npm run build`) and open `public/contact.html`.

### 3. Or build your own markup from `app.contactForm`

The shipped template reads everything from `app.contactForm`. With the
configuration above it looks like this:

```javascript
app.contactForm = {
    recipientMode: 'entities',   // or 'jsassembly'
    honeypot: 'website',
    errorClass: 'contact-form__input--error',
    // Translation keys from here on — resolve them with t(key)
    submitLabel: 'Send message',
    subject: 'Contact form message',
    messages: { required: '…', email: '…' },
    booleanLabels: { checked: 'Yes', unchecked: 'No' },
    fields: [
        {
            name: 'topic',
            label: 'Topic',
            type: 'select',
            required: true,
            placeholder: '',     // always a string, '' when unset
            options: [
                { value: 'general', label: 'General enquiry' },
                { value: 'support', label: 'Support' },
            ],
        },
        // … one entry per valid field, in config order; `options` is [] for
        // every type except select and radio
    ],
    recipient: '&#104;&#101;…',  // entities mode only
    // recipientCodes: '[104,101,…]' — jsassembly mode only, a JSON string
    // subjectField: 'topic' — a field's name, present only with a valid `subject_field`
    // introText / consentText — present only when configured
}
```

When `recipient` is missing or no field is valid, `app.contactForm` is
**absent** (not empty), so guard with `if app.contactForm`. Custom markup must
keep the [contract attributes](#customizing-the-published-template) for the
browser script to work, and load it themselves:

```pug
script(src='/_nera/contact-form.js')
```

## ⚙️ Configuration

Configure the plugin via **your site's** `config/contact-form.yaml`, in the
folder `folders.config` in `config/app.yaml` names (`config/` by default). The
file shipped inside the package is the documented starting point `nera add`
copies; there is no merge between the two. A `recipient` and at least one valid
field are required; without them the plugin logs a warning, `app.contactForm`
is not set, and the form does not render. The build still succeeds.

| Key | Default | Meaning |
| --- | ------- | ------- |
| `recipient` | none | where the message is addressed; required |
| `obfuscation` | `entities` | `entities` or `jsassembly`, see [Recipient obfuscation](#recipient-obfuscation) |
| `honeypot` | `website` | name of the decoy field |
| `subject` | `Contact form message` | subject line of the email; with `subject_field`, used when that field is empty |
| `subject_field` | none | `name` of the field whose value is the subject, see [Subject line](#subject-line) |
| `submit_label` | `Send message` | text on the submit button |
| `error_required` | `Please fill in all required fields.` | message for a missing required field |
| `error_email` | `Please enter a valid email address.` | message for a malformed email address |
| `checkbox_checked_label` | `Yes` | how a ticked checkbox is written into the email |
| `checkbox_unchecked_label` | `No` | how an empty checkbox is written into the email |
| `intro_text` | none | HTML shown above the fields |
| `consent_text` | none | HTML shown above the submit button |
| `fields` | `[]` | the form fields, in order; at least one is required |

A key the plugin does not know, a value of the wrong type, or an empty or blank
string (`intro_text: ""`) prints a warning and the default is used (see
[Warnings](#️-warnings)). To leave a key unset, remove it or leave its value
empty (`intro_text:`).

```yaml
# ── Recipient & spam protection ──
recipient: hello@example.com          # required
obfuscation: entities                 # entities (default) | jsassembly
honeypot: website                     # name of the decoy field

# ── Form content (each value is a translation key — see Translations) ──
subject: Contact form message
# subject_field: topic                # a field's name: its value is the subject
submit_label: Send message
error_required: Please fill in all required fields.
error_email: Please enter a valid email address.
checkbox_checked_label: Yes
checkbox_unchecked_label: No

# Optional HTML shown above the fields / above the submit button:
# intro_text: We usually reply within two working days.
# consent_text: >
#   See our <a href="/privacy.html">privacy policy</a>.

fields:
    - name: name
      label: Your name
      type: text
      required: true
      placeholder: Jane Doe

    - name: email
      label: Your email
      type: email
      required: true

    - name: topic
      label: Topic
      type: select
      required: true
      options:
          - { value: general, label: General enquiry }
          - { value: support, label: Support }

    - name: message
      label: Message
      type: textarea
      required: true

    - name: newsletter
      label: Add me to the newsletter
      type: checkbox
```

Every key except `recipient` and `fields` is optional; the values shown are the
defaults. Configuration is read fresh on every build.

### Field notes

- **`name`** is required per field and becomes the field's form `name` (and its
  `id`, as `contact-<name>`). An entry that is not a mapping, or has no `name`,
  is skipped with a console warning rather than breaking the build.
- **`type`** defaults to `text`. An unknown type falls back to `text` with a
  warning rather than breaking the build.
- **`label`** defaults to `name`; it is used in the form and as the prefix for
  that field's line in the email body (with `subject_field` the body can be a
  value alone, see [Subject line](#subject-line)).
- **Line breaks** a visitor types into a `textarea` are sent as `%0D%0A`, the form
  a `mailto:` body requires.
- **`required: true`** is validated in the browser before the `mailto:` link is
  built. Only the literal `true` counts. For a `radio` group it means at least
  one option must be chosen; for a `checkbox` it means the box must be **ticked**
  — the way to build a consent checkbox.
- **`options`** (for `select` and `radio`) accept either a scalar (used as both
  value and label) or a `{ value, label }` mapping. The email carries the
  chosen option's label, as the visitor read it. A `select` or `radio` with no
  valid options still renders, empty, and logs a warning.
- A **required `select`** gets an empty, disabled `…` first option, so nothing
  is pre-selected and the visitor must choose. An optional `select` starts on
  its first real option.
- **`checkbox_checked_label` / `checkbox_unchecked_label`** are how a checkbox is
  written into the email body (e.g. `Ja` / `Nein`).
- **`intro_text` / `consent_text`** are injected as **HTML** so a privacy-policy
  link works. Author them yourself — never fill them from user input.
- **Don't give a field the honeypot's name** (default `website`). Both would
  render as `id="contact-website"`, which is invalid HTML; the plugin warns. If
  you want a real "website" field, set `honeypot:` to another name.
- Every user-facing value above (`label`, `placeholder`, `subject`, messages,
  checkbox labels, `submit_label`, `intro_text`, `consent_text`, option `label`s)
  is a **translation key** — see [Translations](#translations). `name` and
  option `value`s are raw data and are never translated.

### Subject line

`subject` is fixed text (a translation key), the same for every message.
`subject_field` is the `name` of one of your `fields` (raw data, never
translated) and lets the visitor write or choose the subject:

```yaml
recipient: hello@example.com
subject: Contact form message
subject_field: topic
fields:
    - { name: topic, label: Subject }
    - { name: message, label: Message, type: textarea, required: true }
```

A visitor who enters `Test` and `Hallo` gets an email with the subject `Test`
and the body `Hallo`. Without `subject_field` the subject would be `Contact form
message` and the body `Subject: Test` and `Message: Hallo`, one per line.

- The field supplies the subject and is left out of the body. A `select` or
  `radio` supplies the label of the chosen option.
- When the visitor leaves the field empty, chooses no `radio` option, or
  chooses one with an empty `value`, the fixed `subject` is used. Set
  `required: true` on the field to insist on an answer.
- With exactly one other field in the form, the body is that field's value
  without a label. With more, each keeps its `label: value` line, and an
  unanswered field still counts.
- The field's type must be `text`, `email`, `tel`, `select` or `radio`. A
  `textarea`, a `checkbox` or a name no field has prints a warning, and the form
  works as without the key (see [Warnings](#️-warnings)).
- If two fields share the name, the first supplies the subject and the other
  stays in the body.

> **Published the template before 2.1.0?** It does not pass `subject_field` on
> to the script, so the key has no effect. Publish it again with
> `npx nera-contact-form --force` (this discards your edits to the copy, see
> [Template Publishing](#️-template-publishing)).

### How the config reaches the browser

All configurable text (messages, checkbox labels, subject, error class) and the
name of the `subject_field` are rendered into an **inert
`<script type="application/json">` block** in the form.
That block is *data, not code* — the browser never executes it; the client
script reads it at runtime. This is why the plugin's `contact-form.js` hard-codes
no strings and everything stays translatable. The recipient is carried
separately (see below), obfuscated.

### Recipient obfuscation

The recipient address is never printed as readable text:

| `obfuscation` | What lands in the HTML source | Strength |
| ------------- | ----------------------------- | -------- |
| `entities` (default) | Each character as an HTML numeric entity (`&#104;…`); the browser decodes it for the script | Deters naïve scrapers; a determined one can still decode it |
| `jsassembly` | Only an array of character codes; the address is rebuilt in JS at submit time and never appears in the source | Stronger, still not a guarantee |

Any other value — including a typo such as `js-assembly` — uses `entities`,
with a warning.

## Translations

The form uses Nera's built-in `t()` helper, so you **declare the fields once**
and translate the text — no per-language form duplication. Every user-facing
value in `config/contact-form.yaml` is a translation **key**; the template
resolves it for each page's language via the same `translations:` block in
`config/app.yaml` that the rest of your site uses. A key with no translation
renders literally, so a single-language site simply writes the final text.

**1. Use keys in `config/contact-form.yaml`:**

```yaml
recipient: hello@example.com
subject: contact_subject
submit_label: contact_submit
error_required: contact_required
checkbox_checked_label: contact_yes
checkbox_unchecked_label: contact_no
fields:
    - { name: name, label: contact_name, type: text, required: true }
    - { name: message, label: contact_message, type: textarea, required: true }
```

**2. Translate them in `config/app.yaml`:**

```yaml
translations:
    en:
        contact_subject: Contact form message
        contact_submit: Send message
        contact_required: Please fill in all required fields.
        contact_yes: Yes
        contact_no: No
        contact_name: Your name
        contact_message: Message
    de:
        contact_subject: Kontaktformular
        contact_submit: Nachricht senden
        contact_required: Bitte alle Pflichtfelder ausfüllen.
        contact_yes: Ja
        contact_no: Nein
        contact_name: Ihr Name
        contact_message: Nachricht
```

Each page renders the form — visible labels, the email subject and body labels,
and the validation messages — in its own `meta.lang`. `name` and option
`value`s stay untranslated, so the data you receive is consistent across
languages.

## Data protection and GDPR

This form is unusually privacy-friendly, but "no backend" does not mean "no
obligations". The accurate picture:

- **Your website stores and transmits nothing.** There is no server, no
  database, no cookie, no network request, and no third-party service. When the
  visitor submits, their message is handed to **their own** email client via a
  `mailto:` link. The data leaves via their email, not via your site.
- **The honeypot collects nothing** — it exists only to be ignored by humans.
- **The recipient address is exposed in the page**, obfuscated but present.
  `entities` deters casual scrapers; `jsassembly` is stronger; neither is
  bulletproof. Use an address you are willing to publish.
- **A privacy policy / Impressum may still be legally required** for your site
  as a whole (e.g. in Germany), even though this component processes no personal
  data. Nothing here removes that obligation — this plugin simply adds no new
  processing to disclose.

If you later add a real backend, analytics, or a third-party form service, those
change the picture — this note describes the `mailto:` approach only.

## 🛠️ Template Publishing

```bash
npx nera-contact-form
```

copies one file:

```
theme/views/vendor/plugin-contact-form/
└── contact-form.pug        # the form partial
```

The destination is **theme-aware**: with a `theme/` folder it is under
`theme/` — where the build actually looks — and on an older site without one
root `views/vendor/plugin-contact-form/`.

> **An existing copy is skipped, silently.** If
> `…/vendor/plugin-contact-form/` already exists, nothing is copied into it —
> even if you deleted `contact-form.pug` — and the command still exits
> successfully. So **upgrading the plugin never updates your published
> template.** To pull in a newer one, re-run with `--force`:
>
> ```bash
> npx nera-contact-form --force
> ```
>
> `--force` overwrites the file and discards local edits, so diff your copy
> first if you have customised it.

The browser script is **not** published into your site. Every build copies the
installed plugin's `contact-form.js` to `public/_nera/contact-form.js`, with
`base_path` and asset hashing applied like any other asset, so it is always the
version that matches the installed plugin.

### Customizing the published template

The published `contact-form.pug` is yours to restyle. The browser script finds
everything through a small set of **contract attributes** — if you edit the
template, keep these exact hooks or the script stops working:

| Attribute | On | Purpose |
| --------- | -- | ------- |
| `data-contact-form` | the `<form>` | the form to enhance |
| `data-contact-config` | a `<script type="application/json">` | messages, labels, subject, the subject field's name (`subjectField`, optional), error class |
| `data-contact-field` | every real input/select/textarea | its value goes into the email; the control's `name` is what `subject_field` refers to |
| `data-contact-label` | each field | that field's label for the email body |
| `data-contact-status` | one element | where validation messages are written |
| `data-contact-recipient` / `data-contact-recipient-codes` | one element | the obfuscated recipient |

The **honeypot** is deliberately *not* marked. The script identifies it as the
one named control that has **no** `data-contact-field` — so don't add unmarked
named inputs of your own, and don't remove the decoy field.

## 🎨 Styling

The plugin ships no CSS beyond an inline rule that keeps the honeypot hidden.
Everything else is styled from your own stylesheet using these BEM classes:

| Class | Element |
| ----- | ------- |
| `.contact-form` | the `<form>` |
| `.contact-form__intro` / `.contact-form__consent` | optional HTML blocks |
| `.contact-form__field` (+ `--<type>` modifier) | one field wrapper |
| `.contact-form__label` (+ `--checkbox` / `--radio`) | field label |
| `.contact-form__label-text` | the text beside a checkbox or radio button |
| `.contact-form__input` (+ `--textarea` / `--select` / `--checkbox` / `--radio`) | the control; `text`, `email` and `tel` inputs carry no modifier |
| `.contact-form__options` | radio-group wrapper |
| `.contact-form__status` | validation message region (`aria-live`) |
| `.contact-form__submit` | submit button |
| `.contact-form__input--error` | added by the script to an invalid field |
| `.contact-form__recipient` | hidden element carrying the obfuscated recipient |
| `.contact-form__decoy` | honeypot wrapper, moved off-screen by an inline style |

**These class names are a public contract.** You style them from your own CSS,
so renaming one here is a breaking change and ships as a **major** version.

`.contact-form__decoy` says in plain words what the wrapper is. The script never
relies on it — it finds the honeypot structurally — so you may rename that class
in your published copy if you would rather not advertise it.

## 📊 Generated Output

With the configuration from [Configuration](#️-configuration), the shipped
template renders (output of `nera build`):

```html
<form class="contact-form" novalidate="novalidate" data-contact-form="data-contact-form">
  <script type="application/json" data-contact-config="data-contact-config">
    {
      "subject": "Contact form message",
      "errorClass": "contact-form__input--error",
      "messages": {
        "required": "Please fill in all required fields.",
        "email": "Please enter a valid email address."
      },
      "booleanLabels": {
        "checked": "Yes",
        "unchecked": "No"
      }
    }
  </script><span class="contact-form__recipient" hidden="hidden" data-contact-recipient="&#104;&#101;&#108;&#108;&#111;&#64;&#101;&#120;&#97;&#109;&#112;&#108;&#101;&#46;&#99;&#111;&#109;"></span>
  <div class="contact-form__field contact-form__field--text"><label class="contact-form__label" for="contact-name">Your name</label><input class="contact-form__input" type="text" id="contact-name" name="name" placeholder="Jane Doe" data-contact-field="data-contact-field" data-contact-label="Your name" required="required" /></div>
  <div class="contact-form__field contact-form__field--email"><label class="contact-form__label" for="contact-email">Your email</label><input class="contact-form__input" type="email" id="contact-email" name="email" data-contact-field="data-contact-field" data-contact-label="Your email" required="required" /></div>
  <div class="contact-form__field contact-form__field--select"><label class="contact-form__label" for="contact-topic">Topic</label><select class="contact-form__input contact-form__input--select" id="contact-topic" name="topic" data-contact-field="data-contact-field" data-contact-label="Topic" required="required">
      <option value="" disabled="disabled" selected="selected">…</option>
      <option value="general">General enquiry</option>
      <option value="support">Support</option>
    </select></div>
  <div class="contact-form__field contact-form__field--textarea"><label class="contact-form__label" for="contact-message">Message</label><textarea class="contact-form__input contact-form__input--textarea" id="contact-message" name="message" data-contact-field="data-contact-field" data-contact-label="Message" required="required"></textarea></div>
  <div class="contact-form__field contact-form__field--checkbox"><label class="contact-form__label contact-form__label--checkbox" for="contact-newsletter"><input class="contact-form__input contact-form__input--checkbox" type="checkbox" id="contact-newsletter" name="newsletter" data-contact-field="data-contact-field" data-contact-label="Add me to the newsletter" /><span class="contact-form__label-text">Add me to the newsletter</span></label></div>
  <div class="contact-form__decoy" aria-hidden="true" style="position:absolute;left:-9999px;top:auto;width:1px;height:1px;overflow:hidden"><label for="contact-website">website</label><input type="text" id="contact-website" name="website" tabindex="-1" autocomplete="off" /></div>
  <div class="contact-form__status" role="alert" aria-live="polite" data-contact-status="data-contact-status"></div><button class="contact-form__submit" type="submit">Send message</button>
</form>
<script src="/_nera/contact-form.js"></script>
```

A `radio` field (`{ name: reply_by, label: Reply by, type: radio, required:
true, options: [Email, Phone] }`) renders as:

```html
<div class="contact-form__field contact-form__field--radio"><span class="contact-form__label">Reply by</span>
  <div class="contact-form__options" role="radiogroup" aria-label="Reply by"><label class="contact-form__label contact-form__label--radio" for="contact-reply_by-0"><input class="contact-form__input contact-form__input--radio" type="radio" id="contact-reply_by-0" name="reply_by" value="Email" data-contact-field="data-contact-field" data-contact-label="Reply by" required="required" /><span class="contact-form__label-text">Email</span></label><label class="contact-form__label contact-form__label--radio" for="contact-reply_by-1"><input class="contact-form__input contact-form__input--radio" type="radio" id="contact-reply_by-1" name="reply_by" value="Phone" data-contact-field="data-contact-field" data-contact-label="Reply by" required="required" /><span class="contact-form__label-text">Phone</span></label></div>
</div>
```

With `obfuscation: jsassembly` the recipient element carries only char codes:

```html
<span class="contact-form__recipient" hidden="hidden" data-contact-recipient-codes="[104,101,108,108,111,64,101,120,97,109,112,108,101,46,99,111,109]"></span>
```

The form renders the same on every page whose layout includes it, including
pages generated by other plugins: `app.contactForm` is site-wide, not per page.

Next to the pages, every build writes the browser script:

```
public/_nera/contact-form.js
```

## ⚠️ Warnings

Each problem prints one line and the build goes on:

```text
⚠️ plugin-contact-form: no `recipient` configured — the contact form will not render.
⚠️ plugin-contact-form: no valid `fields` configured — the contact form will not render.
⚠️ plugin-contact-form: field "website" has the same name as the honeypot — set `honeypot:` to a name no field uses.
⚠️ plugin-contact-form: config/contact-form.yaml: ignoring a field that is not a mapping.
⚠️ plugin-contact-form: config/contact-form.yaml: ignoring a field with no `name`.
⚠️ plugin-contact-form: config/contact-form.yaml: unknown field type "color" for "favourite", falling back to "text".
⚠️ plugin-contact-form: config/contact-form.yaml: field "topic" is a select with no valid options.
⚠️ plugin-contact-form: config/contact-form.yaml: ignoring `subject_field`, no field is named "topc".
⚠️ plugin-contact-form: config/contact-form.yaml: ignoring `subject_field`, field "message" is a textarea; use a field of type text, email, tel, select, radio.
⚠️ plugin-contact-form: config/contact-form.yaml: invalid obfuscation "js-assembly", using "entities"
⚠️ plugin-contact-form: config/contact-form.yaml: invalid recipient 42, ignoring it
⚠️ plugin-contact-form: config/contact-form.yaml: invalid subject "", using "Contact form message"
⚠️ plugin-contact-form: config/contact-form.yaml: ignoring unknown key "recipent"
```

One problem stops the build: a `@nera-static/core` older than 4.13.0, which
would render the form but never copy its script (see
[Compatibility](#-compatibility)).

## Known limitations

`mailto:` links are capped in practice (~2000 characters) by the operating
system and mail client, so a very long message may be truncated on the way in.
The visitor must also have a mail client configured; browsers without one may
do nothing on submit. For high-volume or guaranteed delivery, a hosted form
backend is the right tool — this plugin is for the common "let people email me"
case.

## 🧩 Compatibility

-   **Nera** (`@nera-static/core`): **4.13.0 or later**, for the `getAssets`
    hook that copies the browser script into `public/`. On an older core the
    build stops with a message naming the required version. The `theme/`
    folder layout used in the examples above is what `nera new` scaffolds.
-   **Node.js**: 22.12.0 or later, like `@nera-static/core`.
-   **`@nera-static/plugin-utils`**: `^1.10.0`, which brings the shared config
    reader, logger and core check.
-   **Plugin API**: `getAppData()` exposes `app.contactForm`, `getAssets()`
    ships the browser script.

## 🧪 Development

```bash
npm install
npm test
npm run lint
```

`npm test` runs the suite once, `npm run test:watch` in watch mode.
`npm run lint` runs [`nera-stan`](https://www.npmjs.com/package/@nera-static/stan),
the Nera style check. The tests cover the config, the field list, the hooks,
the template (rendered with Pug, with and without translations), the browser
script (run against a DOM) and a throwaway site built with the real
`@nera-static/core` in a temp directory.

## 🤝 Contributing

See the [Nera contributing guide](https://github.com/seebaermichi/nera/blob/main/CONTRIBUTING.md) and the [style guide](https://nera.js.org/docs/style-guide/). For this repo: bump the version and update `CHANGELOG.md` in the same commit as the change, and treat the config keys, `app.contactForm`, the template markup with its BEM classes and `data-contact-*` attributes, and the script path `/_nera/contact-form.js` as public contract, so changing any of them is a major release. Releases publish from CI on a pushed `v*` tag.

## 📦 License

MIT, see [LICENSE](LICENSE).
