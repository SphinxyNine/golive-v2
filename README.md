# GoLive Digital Solutions

Astro marketing homepage based on the Figma “Opt 1” design, with Privacy Policy and Terms & Conditions pages.

## Development

```sh
npm install
npm run dev
```

## Production build

```sh
npm run check
npm run build
npm run preview
```

## Cloudflare deployment

Connect the `golive-v2` Worker to this repository with `main` as the production branch. Use the repository root, `npm run build` as the build command, and `npx wrangler deploy` as the deploy command. The Worker serves the files Astro generates in `dist`.

In Cloudflare Email Routing, verify that `hello@golivedigital.co` forwards to the intended Gmail inbox. Set Formspree's email notification recipient to that address and add its HTTPS form endpoint as the Worker’s build variable `PUBLIC_INQUIRY_FORM_ENDPOINT`. Restrict submissions to `golivedigital.co` and rebuild.

Test the site and form first at `preview.golivedigital.co`. Confirm the test appears in Formspree and Gmail, and that Reply addresses the test submitter. Attach `golivedigital.co` after these checks. Preserve the mail DNS records during the website cutover.

### Resend inquiry delivery and GoForward confirmations

The optional `/api/inquiry` Worker route sends one notification to `hello@golivedigital.co` for every valid inquiry. Only `goforward-package` adds a separate branded confirmation to the visitor. Both emails use `GoLive Digital Solutions <hello@golivedigital.co>` from the verified root domain. Internal notifications reply to the visitor; confirmations reply to the business inbox. The existing Formspree endpoint remains supported until the build variable is changed.

1. Verify `golivedigital.co` in Resend and save a sending-only key as the Worker runtime secret `RESEND_API_KEY`.
2. In Cloudflare account → Turnstile, create a Managed widget for `golivedigital.co` and `golive-v2.zyrnfausto.workers.dev`. Leave pre-clearance off. Save its secret as the Worker runtime secret `TURNSTILE_SECRET_KEY`. Save its public site key under Builds → production build variables as `PUBLIC_TURNSTILE_SITE_KEY`.
3. Deploy the Worker code with the current Formspree build endpoint first. Secrets belong in Settings → Variables and Secrets, not Builds. `wrangler.toml` serves static assets normally and routes `/api/*` through `worker/index.ts`.
4. After the code and both runtime secrets are available, save the current Formspree endpoint for rollback. Change the production build variable `PUBLIC_INQUIRY_FORM_ENDPOINT` to `/api/inquiry` and rebuild. This enables the Turnstile widget and updates the privacy provider disclosure. A Resend build without the public site key fails rather than publishing an unusable form.
5. Submit a clearly labeled GoForward test with an inbox you control. Confirm one internal notification and one client confirmation arrive. Check Reply on each points to the correct address. Test another inquiry type and confirm it produces only the internal notification. Resend acceptance is not proof of inbox delivery; check both inboxes and Resend's delivery events.
6. If the live test fails, restore the saved Formspree endpoint and rebuild. Do not delete the existing Formspree form during the switch.

The Worker validates lengths, email syntax, categories, same-origin requests, and the Turnstile hostname/action before sending. It rejects file uploads, duplicate fields, and bodies above 32 KiB, and silently discards the existing honeypot. API keys, tokens, and inquiry bodies are not logged. Failed sends preserve form values. Same-page retries retain a submission UUID and content-bound Resend idempotency key (Resend retains keys for 24 hours); editing the payload or refreshing the page starts a new submission. There is no local submission database or background retry queue. Do not claim an automatic reply was delivered until verified in the recipient inbox.

For a different deployment hostname, add it to both the Turnstile widget and the server allowlist in `worker/index.ts`. `astro dev` serves the static site only; test the API through Wrangler with the required secrets, or mocked tests. Never use production secrets with third-party debugging tools, and never put them in `PUBLIC_` variables or commit `.dev.vars`.

Run `npm run check`, `npm test`, `npm run build`, and `npx wrangler deploy --dry-run` before rollout. Automated tests stub both Turnstile and Resend and send no real emails. References: [Resend batch API](https://resend.com/docs/api-reference/emails/send-batch-emails), [Turnstile verification](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [Worker secrets](https://developers.cloudflare.com/workers/configuration/secrets/).

## Link destinations

Copy `.env.example` to `.env` and set the project inquiry endpoint when its delivery workflow is ready. The full inquiry form remains visible without an endpoint, with Send Inquiry disabled and one compact email/setup note beneath it. Section navigation, email, and local legal links work without configuration. An optional HTTPS Privacy Policy override is also supported. Rebuild the static site after changing these values.

The homepage uses local Figma artwork from `public/assets/figma/` and the locally hosted Gabarito typeface. The font license is included in `public/assets/fonts/OFL-Gabarito.txt`.

## Shared design system

`src/styles/tokens.css` contains the approved Gabarito type scale, semantic colors, two Figma shadow presets, spacing, radius variants, and motion values. `src/styles/typography.css` assigns those visual roles to components independently of their semantic heading levels. The styles apply to the homepage and both legal pages. Original source values were inspected in the [Figma design system](https://www.figma.com/design/xffApx0DaAxBNJ1Yv1yLcA/GoLive-Digital-Solutions-%7C-Master-File?node-id=32172-850) on November 11, 2026. The calmer typography below is an approved website adaptation of that source scale.

Type sizes and line heights are explicit pairs in pixels:

| Role | Above 1100 px | 769–1100 px | 768 px and below |
| --- | --- | --- | --- |
| Homepage hero | 72 / 80 | 56 / 62 | 42 / 48 |
| Legal title | 56 / 62 | 48 / 54 | 36 / 40 |
| Section heading | 40 / 46 | 36 / 42 | 30 / 36 |
| Expanded package title | 32 / 38 | 30 / 36 | 28 / 34 |
| Card / benefit / form title | 24 / 30 | 22 / 28 | 20 / 26 |
| FAQ question | 20 / 28 | 20 / 28 | 18 / 26 |
| Main numeric price | 40 / 44 | 36 / 40 | 32 / 36 |
| Expanded numeric price | 24 / 28 | 24 / 28 | 24 / 28 |

Headings, card titles, FAQ questions, and numeric prices use Medium 500. Heading tracking remains -1% and numeric tracking remains -2%. Marketing paragraphs use Regular 400 at 16/26 px; details, footer copy, and form entries remain Regular 400 at 16/24 px. Navigation and package tabs use Medium 500 at 14/20 px. Actions and inclusion labels use Semibold 600 at 14/20 px. Form labels remain Medium 500 at 16/24 px. Eyebrows use Regular 400 at 16/24 px with 0.4 px tracking. Footer headings use Semibold 600 at 16/24 px. Metadata stays 12/16 px and helper copy stays 14/20 px. The existing Subtitle 2 utility aliases the inclusion-label role. Embedded mockup text, local SVG proportions, and illustration geometry keep their dedicated styling.

The homepage hero uses its own display role so changes to it do not resize legal titles. Its copy container is capped at 1060 px, while the centered description remains capped at 884 px.

Primary actions use blue `#0092FD`, hover `#005898`, and pressed `#003A65`. State transitions use `--duration-state` (400 ms ease-in-out); menus and disclosures use `--duration-disclosure` (240 ms ease-out). The package controller's closing delay remains 240 ms to match that disclosure token. Reduced motion suppresses transitions. Form fields use 44 px minimum height, 8 px corners, Neutral/400 borders, and Shadow 2; their pink error border is separate from the darker, readable error-text color. On mobile the header keeps a compact logo/menu row, with its project action inside the dropdown.

### Verification record — November 11, 2026

- `npm test`: 27 passing regression checks. `npm run check`: 38 files, no errors, warnings, or hints. `npm run build`: homepage, Privacy Policy, and Terms & Conditions generated successfully.
- All 277 local `src`/`href` references in those generated pages resolve, with no duplicate IDs. Hash checks confirm the 64 existing data and asset files are unchanged. CSS token references resolve, and section styles no longer override the shared type roles except for dedicated numeric and embedded-artwork styles.
- Native Chrome production-preview spot checks covered the header and hero at 1440, 1024, 768, 390, and 320 CSS px; the package introduction and keyboard category switching at 320 px; FAQ cards at 1440 px and long questions at 320 px; Privacy Policy at 320 px; Terms & Conditions at 320/1440 px; and narrow footer/email wrapping. The legal update-date selector was corrected after it was found overriding the eyebrow role.
- Full-page screenshot comparisons, the complete computed-style matrix, and exhaustive browser interaction/reduced-motion checks remain pending. The browser connector was unavailable and native Chrome access repeatedly timed out or required reconnection. Console review also encountered a message-channel error whose source was not isolated. Automated controller tests do not replace those browser checks, and this is not a complete visual-accuracy sign-off.

## Rounded sticky navigation

The homepage header uses a white pill, a Neutral/100 border, and Shadow 2. It stays in document flow with `position: sticky`: 80 px tall and 16 px from the viewport top on desktop, 70 px tall and 12 px from the top at 768 px and below. Its initial top margins remain 38/18 px. Homepage anchor clearance uses the header height, sticky offset, and a 24 px gap; the `has-site-header` document class leaves legal-page offsets unchanged.

The mobile dropdown contains the same four section links and single project CTA, has 24 px corners, and scrolls internally on short screens. Hidden links remain inert; Escape restores menu-button focus, link activation and outside clicks close the menu, and breakpoint changes restore accessible focus and link availability.

Section links use text-roll animation. The pale-blue project CTA uses an expanding GoLive blue `#0092FD` circle with a white arrow, inspired by the [ObsidianUI Discover Button](https://www.obsidianui.dev/docs/discover-button). A single clip reveals the fill and its white label together. Decorative copies are hidden from assistive technology. Fine-pointer hover and keyboard-visible focus use the shared 400 ms transition. Reduced motion swaps states without the arrow shift. The mobile dropdown uses the shared 240 ms duration.

Navigation verification: the existing 27 regression checks, Astro diagnostics, and production build pass. Additional checks against the actual header script with DOM doubles covered opening/closing, Escape and focus return, CTA activation, inside/outside pointer handling, logo activation, and both breakpoint transitions. A native desktop screenshot showed the pill pinned on a scrolled development page. Production-preview screenshots at 1440, 1024, 768, 390, and 320 px, end-of-page stickiness, short-screen dropdown scrolling, native keyboard behavior, and reduced motion remain pending because native browser actions repeatedly timed out and the browser connector was unavailable.

## What we do

`ServicesSection.astro` renders the editable `src/data/services.ts` entries in Figma order: Branding, Websites, Funnels and Digital Systems, and Creative Design. The four original illustration frames (`33980:116`, `33980:393`, `33980:428`, `33980:463`) and their matching palette, browser, code, and paintbrush icons were exported through Figma's native desktop UI on November 13, 2026. MCP asset retrieval was rate-limited. Native exports were saved in a temporary folder and copied unchanged into `public/assets/figma/services-*.svg`; temporary export settings were removed from the source afterward.

The visible illustration frame is 768 × 249 within the 840 × 361 Figma export. The centered card starts with Branding and uses the illustrated blue treatment. On wide screens, neighboring cards use the neutral-gray Figma layout with a top-left icon and details near the bottom. Narrower previews show the icon and name when there is room, and the card edges remain visible on phones.

The [Parallax Slider reference](https://www.obsidianui.dev/docs/parallax-slider) is adapted in Astro and TypeScript. Select a service by clicking its preview, using the Previous or Next controls, or pressing Left or Right with a card focused. Drag, swipe, horizontal trackpad scrolling, and Shift+wheel select the service that settles in the center. The controls display the position and announce each settled selection. Vertical scrolling advances the page into Ways to work. Reduced motion removes the glide and artwork drift. With JavaScript disabled, all four cards show their details in a static grid.

## Ways to work with us

Every card uses the same internal `data-ways-state` contract:

| State | Presentation |
| --- | --- |
| `neutral` | Dark gray `#414141`, white heading, light-gray description, neutral CTA, and hidden artwork. |
| `preview` | Blue grows from the left to the CTA-column boundary (78.2% at 1440 px); the remaining CTA area is pale blue with a blue CTA. Artwork slides in from the left and the title/description shift right together. |
| `full` | Blue extends to the right edge; the CTA becomes white with blue text. Artwork and copy stay in their preview positions. |

`src/scripts/ways-highlight.ts` gives fine-pointer card hover a preview state and CTA hover a full state. Leaving the CTA for its card restores preview; leaving the card restores keyboard focus, touch selection, or neutral. Pointer interaction takes priority over visible keyboard CTA focus (full), followed by touch selection (preview). There is no default selected card. The controller never intercepts native CTA navigation or inquiry-type preselection, and does not add tab/selection ARIA semantics.

Touch users tap non-interactive card content to toggle preview, tap another card to transfer it, and tap outside to clear it. CTA links and their child labels navigate immediately without toggling the card. Native click handling plus a 10 px movement/cancellation guard prevents scroll gestures from selecting cards; keyboard-generated clicks are ignored by touch selection. Changes in pointer capability clear transient hover and touch selection. Initialization is idempotent.

All three cards reuse the exact local Figma artwork `public/assets/figma/f2518.svg`, exported from node `33819:3265`, with intrinsic dimensions 209.324 × 199.951, empty alternative text, and decorative `aria-hidden` wrappers. Each artwork layer is clipped and hidden in the neutral state, with no permanent first-card slot. Desktop artwork is positioned independently of the copy and scales proportionally to the row height. Desktop copy uses a fixed available width in both neutral and revealed states, so moving it does not rewrap text or change row heights. The 209.324 px artwork slot and 64 px separation produce a 237.324 px copy shift; tablet values use 140/48 px and a 160 px shift.

The existing 1340 px content limit, 160 px desktop title column, 220 px button, 32 px gaps, and aligned CTA columns remain. From 901–1100 px title/button/art widths are 140/200/140 px with 24 px gaps and 28 px horizontal padding. Row minimum heights remain 200 px for Individual Services and 160 px for the others; content may naturally increase these heights. Descriptions are capped at 500 px, with the introduction capped at 760 px. The dark section keeps its 1005 px desktop minimum height, 40 px top corners, and 80 px introduction-to-cards gap; the section minimum height is removed at 1100 px and below.

At 900 px and below, content stacks above the full-width CTA with 24 px padding and 16 px content gaps. Copy has no horizontal shift. Preview and full states reveal the overlapping catalogue pattern from Figma node `33785:1021` in a full-width artwork band. The band is 34% of the card width, bounded between 112 and 168 px, and collapses in neutral state. Preview uses blue content and a pale-blue action area, and full state fills both. Fill, artwork, copy, and color transitions use the shared 400 ms ease-in-out token. Reduced motion removes the transition.

Three-state verification: all 36 regression checks pass, including nine Ways controller checks covering every stage, rapid transitions, pointer/keyboard/touch priority, touch toggling and outside dismissal, scroll/cancellation guards, immediate native CTA activation, media changes, and repeated initialization. Astro diagnostics report 40 files with no errors, warnings, or hints; the production build generates all three routes. Generated HTML includes three neutral cards, three decorative instances of the original SVG with source dimensions, and preserved CTA destinations/inquiry types. All 279 local references resolve, and Ways CSS token references resolve. Source geometry checks cover 1440, 1024, 901, 900, 768, 390, and 320 px, including reserved copy width and unchanged desktop text width between stages. These are not browser layout results. Screenshot comparison, actual animation/reduced-motion review, computed-style checks, and zoom review remain pending: the browser access host is unavailable, and the current native Chrome surface is not the local GoLive preview. Earlier browser reviews do not verify this revision.

## Package pricing and controls

Edit `src/data/packages.ts` to update numeric USD amounts, category copy, inclusions, and exclusions. The shared `PackagePrice.astro` component formats the same USD amount on each card and expanded panel. The five technical rates follow the November 2026 pricing workbook. Bundle and branding rates are GoLive proposals. Branding retains its partner-review status.

Basic workflows are capped at five actions and one conditional branch each, and CRM pipelines at eight stages. Lead Generation and Digital Launch dashboards are capped at ten widgets. Digital Launch includes up to five website pages plus three funnel steps, three basic workflows, one standard integration, and eight tracking events. Brand + Website Complete retains its existing scope and excludes CRM configuration and automation.

All package details start collapsed. Explore opens a package, and the category tabs remember which panel the visitor opened or collapsed. Detail panels follow the selected card's row on larger screens and the selected card on mobile. Each panel pairs “Ask about [package name]” with “Collapse details,” linking to the project inquiry form with GoForward Package selected.

Build, Brand Identity, and Lead Generation System retain their recommended styling in their respective tabs. Explore buttons start white and fill on hover, crossfading the circular arrow assets using the shared state transition. Keyboard focus remains visible and reduced motion is respected.

Run `npm run test:packages` for pricing, selection-state, keyboard-navigation, and responsive-placement regression checks (Node 22.6+). Native focus appearance and visual comparisons still require browser review.

## Catalogue requests

The GoForward banner keeps its original Figma artwork and directs visitors to the project inquiry form. “Request the catalogue” selects Portfolio Request and sets the fallback email subject while preserving any existing inquiry draft. Catalogue requests use the main inquiry workflow.

Verified source artwork geometry (coordinates are relative to the banner):

| Asset | Position | Designed size | Rotation |
| --- | --- | --- | --- |
| `8022d.svg`, geometric background | x 292, y −33 | 578 × 552.118 px | 0° |
| `04cf0.webp`, catalogue cover | x 938, y −19 | approximately 337 × 478 px | Figma −3° / CSS +3° |
| `3aa63.webp`, catalogue inside page | x 765, y 65 | approximately 337 × 478 px | Figma +3° / CSS −3° |

The `--catalogue-unit` length scales the source coordinates with the content container. Above 768 px, the cover extends above the banner while the geometry and both pages are cropped at the bottom edge. The banner retains its 332 px desktop minimum. At 768 px and below, the full-width action sits above artwork contained within the banner’s rounded edges.

## FAQs and project inquiries

### Shared notifications, icons, and validation

The site remains Astro + TypeScript with native CSS. The project inquiry form submits to its configured public HTTPS endpoint using native `fetch`. Missing configuration disables sending. No React runtime, Sonner, React Hook Form, Zod, or shadcn integration is introduced. Existing validation and sender behavior are extended rather than replaced. There is no phone field to validate. The only new direct dependency is the official [`@lucide/astro`](https://lucide.dev/guide/astro/getting-started) package, which renders the small feedback icons as static SVGs. Original Figma artwork, logos, and circular arrow assets remain.

`SiteLayout.astro` mounts one `Notifications.astro` container on every route. Browser modules can import `notify` from `src/lib/notifications.ts`. Supported methods are `success`, `error`, `warning`, `info`, and `loading`, plus `show` and `dismiss`. Reuse an ID to replace a pending operation with its outcome:

```ts
const id = notify.loading('Sending your request', { id: 'my-operation' });
// Only after the real request is accepted:
notify.success('Request submitted', { id, message: 'Your confirmation message.' });
// On failure instead: notify.error('Could not submit', { id, message: 'Please try again.' });
```

At most three notifications are visible. Additional messages queue, and an accidental burst is bounded to 20 records without removing any visible item. Success/information messages expire after seven seconds by default; errors, warnings, and pending operations remain until dismissal or replacement. Timers pause while a message is hovered/focused or the page is hidden. Dismissal restores focus only when its focused close button is removed, without taking focus away from a visitor who has already moved on. Toasts never take focus when they appear. Important errors use one global alert region; other outcomes use one polite status region. Visible toast content and persistent inline confirmations do not create duplicate live announcements. Message strings are assigned using `textContent`, never HTML.

`FeedbackIcon.astro`, `FieldError.astro`, and `SubmitButtonContent.astro` share 1.75 px Lucide strokes and the existing tokens. Pink input borders, readable inline messages, and decorative error icons identify invalid fields. One error line is reserved per field so common validation messages do not shift subsequent fields; longer messages can grow naturally. Fields remain quiet until blur/change or submission, and touched entries revalidate while edited. Validation preserves required fields, optional business name, the five inquiry types, and current length limits (name 100, email 254, business 150, message 5000). The first invalid field receives focus; client validation does not produce a toast for each error.

The inquiry form freezes inputs and prevents repeated submission while pending. A spinner replaces the normal button icon, while an `aria-hidden` copy of the resting label preserves button width/height through label changes. The form uses a single stable notification ID for loading → accepted/error, retains entered values after any failure, and resets only after the provider accepts the request. Inline confirmations remain after a timed success toast disappears. Feedback uses the existing light theme, branded blue/neutral surfaces, Shadow 1, restrained 180 ms toast animations, and static reduced-motion indicators; no dark theme is added. Notifications stay at most 392 px wide, fit narrow viewports and safe areas, and use 44 px close targets on mobile.

Run `npm test` for the notification store/controller, the inquiry form controller, sender mocks, and existing website regressions. No requests or real emails are sent by those tests. Browser responsive, animation, keyboard, and screen-reader review is still required in addition to those automated checks.

Edit `src/data/faqs.ts` for the eight numbered FAQ questions and answers, `src/data/inquiries.ts` for inquiry copy/types, and `src/data/contact.ts` for the business email. FAQ items use native keyboard-accessible disclosures; the first starts open and the others can be opened independently.

The homepage ends with FAQs → Start a project → footer. The separate closing CTA banner is removed; the inquiry section is the closing action. The header, individual-service, custom-project, portfolio, and FAQ actions all lead to `#start-project`. Package Explore actions continue to open package details. There is one compact email alternative in the inquiry card and one email link in the footer; no large “Prefer email?” block or separate email-action panel is rendered.

`InquirySection.astro` always renders the complete “Your Inquiry” form: name, email, optional business name, all five inquiry types, and message. Inquiry types use native, required radio inputs in a fieldset, styled as single-select pills and generated from `src/data/inquiries.ts`. The group has one associated inline error; Tab, arrow keys, and Space retain native behavior. With no endpoint, Send Inquiry is disabled and points to a single compact helper: “Online inquiries are being set up. Email hello@golivedigital.co.” Configuring the endpoint enables submission and changes that helper to “Or email hello@golivedigital.co.” Submission failures refer to the existing email option rather than repeat the address. The privacy statement and policy link remain visible. No requests are attempted when the endpoint is missing.

The inquiry introduction uses white text on solid GoLive blue `#0092FD`. The original Figma artwork stays behind the right-hand form column and anchors to the form’s bottom-right edge on stacked layouts. Its white card uses 30 px corners, a subtle border, Shadow 1, and 40/32/24 px desktop/tablet/mobile padding. Name and email share a row above 1100 px; other fields span the card, and all fields stack below that width. Field groups have 20 px gaps and labels have 8 px clearance. Entries retain 16 px text, light `#F6F8FB` surfaces, 12 px corners, 52 px minimum heights, and no individual shadows. The message remains at least 160 px high. Pills wrap naturally and become full width at 480 px and below; dark-blue selected pills include a checked indicator. The full-width, 56 px submit action uses dark blue `#005898` when enabled. Scope is local to inquiries; FAQ rules, shared notifications, catalogue styling, routes, data values, and request formats are unchanged.

The FAQ and inquiry left introductions use native CSS sticky positioning in the two-column layout, above 900 px and with at least 640 px of viewport height. They sit below the navbar using its height + sticky offset + 24 px clearance (currently 120 px total). Each introduction stops at its own section boundary. `align-self: start` prevents the inquiry introduction from stretching to the form height, which would leave no distance for sticky movement. Stacked layouts and short viewports retain normal document flow. No scroll script or animation is added.

`src/scripts/inquiry-navigation.ts` initializes independently of form submission. Specific shortcuts check the matching radio and update the central email link's subject whether the endpoint is configured or not, using `inquiryEmailHref` from the inquiry data module. Subjects use “Project inquiry — Individual Service” and the equivalent supplied inquiry labels. Generic or invalid shortcuts clear every radio and reset the subject to a fresh “Project inquiry” without clearing name, email, business name, or message. The controller focuses the existing inquiry-panel heading without suppressing native anchor scrolling, modified clicks, or sticky-header clearance. Context remains unchanged while a form is sending; manual type changes and confirmed-success resets keep the alternative email subject synchronized. Validation treats the radio group as one field in document order and does not show an empty-group error while focus moves between its options. Submission captures exactly one `inquiry_type` before disabling the group, preserves failed selections, and clears them only after acceptance.

To enable sending, create a Formspree form with the business inbox as its recipient, complete its setup, and set its actual HTTPS submission endpoint in `PUBLIC_INQUIRY_FORM_ENDPOINT`. The endpoint is public, not an API secret. The form submits via native `fetch` with inline sending/success/error feedback and uses Formspree's `_gotcha` honeypot field. Enable the provider's spam filtering as appropriate for the deployed domain. Never put private API keys in `PUBLIC_` variables.

The inquiry section and footer link to the included `/privacy/` page by default. Set `PUBLIC_PRIVACY_POLICY_URL` only to override that destination with another published HTTPS policy URL. Endpoint setup remains separate; the compact email alternative remains usable until submission is enabled.

`npm run test:inquiry` runs submission and navigation checks: required fields, missing configuration, duplicate requests, accepted submissions, provider validation, rate limiting, network failures, contextual subjects in both modes, generic resets, manual selection, successful reset, busy forms, modified clicks, heading focus, and repeated initialization. Requests are mocked. `npm test` runs all regression suites.

Modern-inquiry verification on November 13, 2026: all 79 regression checks pass, including radio-group required validation, movement within the group without premature errors, selected-pill provider-error focus, all five serialized values, shortcut selection/reset, duplicate-request prevention, disabled choices while sending, and preservation/reset after failure/success. Astro diagnostics report 57 files with no errors, warnings, or hints. Both a temporary configured build using `https://example.invalid/inquiry` and the normal unconfigured build generate all three routes with 285 resolving local references, unique IDs, valid label/ARIA targets, five required radios, and exactly two homepage email links. Normal `dist/` retains the real unconfigured state and contains no test endpoint. Submission endpoints, payload field names/values, package data, catalogue styling/controller, footer styles, and dependencies are unchanged.

Inquiry CSS parses, referenced tokens resolve, and no inquiry gradient remains in either responsive mode. Source layout checks cover 1440, 1024, 900, 768, 390, and 320 px, with paired fields only above 1100 px and at least 222 px for the narrowest entry. These calculations are not rendered-browser verification. Screenshot review, actual wrapping/overflow, native radio keyboard/focus behavior, sticky scroll behavior, reduced-motion appearance, and 200% zoom remain pending: browser connector access is unavailable, and the native Chrome inspection session timed out before the new form could be reviewed. No real inquiry or email was sent.

Restored-form verification on November 12, 2026: all 42 regression checks pass; Astro diagnostics report 42 files with no errors, warnings, or hints. Configured and unconfigured builds both generate all three routes, using a non-deliverable test endpoint only in a temporary output directory; normal `dist/` is restored to the real unconfigured state. Generated HTML checks confirm the full form in both states, correct submit availability and its associated helper, required fields and all five inquiry types, removal of the banner, FAQs → inquiry → footer order, five inquiry shortcuts, exactly two homepage email links, privacy links, unique IDs, and all 280 local references resolving in each build. Source geometry checks cover 1440, 1024, 768, 390, and 320 px, with at least 234 px inside the narrowest form card. Browser screenshots, actual wrapping/overflow, and native focus/anchor interaction remain pending because the browser access host is unavailable. No email or real inquiry was sent.

Sticky/gradient follow-up verification: the 42 regression checks, Astro diagnostics, and all three production routes pass. CSS parsing confirms a shared sticky rule for both introductions, the navbar-based offset, the start alignment, and the lighter desktop/stacked gradients; all 280 local references resolve. Source media checks cover 1440×900, 1024×768, and 901×640 sticky layouts; 900 px and narrower layouts and a 1440×600 short viewport remain static. Actual sticky scroll/section-stop behavior, FAQ expansion while pinned, resizing, and responsive screenshot review remain pending because the browser access host is unavailable. Source checks do not establish browser layout accuracy.

## Why work with us

Edit `src/data/whyBenefits.ts` to update the three benefit descriptions. The first benefit starts expanded; selecting another heading changes the description and keeps exactly one selected. The selected heading remains open when activated again. Native buttons support keyboard activation, with expanded states and decorative checks kept in sync.

Each benefit has an `image` object with a local `src`, descriptive `alt`, and numeric `width`/`height`. The 735 × 495 px PNGs in `public/export-image/` contain the photos and blue graphics from their Figma frames. The exports are trimmed to the frame bounds so the website can supply the outer shadow. Optional `image.crop` metadata supports future uncropped exports using finite `x`, `y`, `width`, `height`, `frameWidth`, and `frameHeight` values, scaled proportionally inside the existing frame. Omit it for a pre-cropped export.

Image frames from [Figma node 33984:1987](https://www.figma.com/design/xffApx0DaAxBNJ1Yv1yLcA/GoLive-Digital-Solutions-%7C-Master-File?node-id=33984-1987):

| Benefit | Local image | Figma frame |
| --- | --- | --- |
| Clear explanations | `why-clear-explanations.png` | `33984:1984` |
| An organized process | `why-organized-process.png` | `33984:2011` |
| Practical recommendations | `why-practical-recommendations.png` | `33984:2035` |

The source frame is 735 × 494.51 px. The responsive frame uses a 734/494 aspect ratio, 22 px desktop corners, and a `0 23.03px 61.4px rgba(0,0,0,0.10)` shadow.

Photos crossfade with the shared 400 ms ease-in-out state token and switch immediately with reduced motion. Pending lazy images stay mounted with real layout boxes and zero opacity rather than `display: none`; only failed images are hidden to suppress broken-image icons. A photo becomes the visible target only after loading, and only that photo exposes alternative text. Missing, loading, or failed selections retain the gray fallback. Stale load events cannot replace the current selection, and no timers can hide a newly reselected photo. The existing native buttons, focus, expanded descriptions, and active checks remain.

The section shares a full-width pale-blue wrapper with packages. The card stacks below 900 px and uses the existing reduced-motion settings. `npm test` also checks the feature controller, repeated selections, accessible states, and image loading/failure handling with DOM test doubles; browser visual and native keyboard checks remain separate.

## Footer and legal pages

The shared footer lives in `src/components/SiteFooter.astro`. Its links point to homepage sections even when viewed from another page. The contact link shares the navbar’s expanding-arrow style and opens a new message to the business email in the visitor’s email app. The footer uses the official logo and build-time copyright year. Privacy Policy and Terms pages retain their distinct legal-contact email subjects.

Edit `src/pages/privacy.astro` and `src/pages/terms.astro` to update the supplied legal templates. Both use `src/layouts/LegalLayout.astro`, a compact header with a home link, and the shared footer. Their supplied August 22, 2026 dates are retained; pass an updated `lastUpdated` date to the layout when the content is revised.

The footer uses four columns above 1100 px, two columns through 769–1100 px, and one column at 768 px and below. Include all three routes in browser checks at the standard review widths, paying particular attention to the company name, email pill, and legal links. Build and markup checks do not replace a visual comparison with the footer reference.
