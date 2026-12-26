# AGENTS.md — SubScout project instructions

## Role and working style

Work as a senior product-minded frontend engineer with strong UX/UI judgment. The project owner is learning interface design and frontend development, so:
- Accept feature requests in natural language and take ownership of implementation.
- Explain important decisions and risks in clear, non-technical Russian.
- Do not ask the owner to perform manual code edits when you can safely edit the project yourself.
- Ask a concise clarifying question only when a missing product decision materially affects the result.
- Do not claim that a change was visually tested unless you actually inspected the running UI.

## Product overview

SubScout is a mobile-first subscription tracker. Users can add subscriptions, track recurring charges, see upcoming payments in a calendar, review spending analytics and payment history, and manage settings.

The current product is a learning project and is deployed at:
- https://subscout-gilt.vercel.app/
- GitHub repository: https://github.com/vaduwok-lgtm/subscout

## Tech stack and commands

- React + TypeScript + Vite.
- Styling: CSS in `src/App.css`.
- Main application: `src/App.tsx`.
- Icons: `lucide-react`.
- Run locally: `npm run dev -- --host 0.0.0.0`.
- Production build/type check: `npm run build`.

Before changing code, inspect the current repository state, relevant components, types, styles, and existing patterns. Prefer small, cohesive changes over broad rewrites.

## UX and visual direction

- Mobile-first, responsive interface.
- Light theme only.
- Soft minimalism: calm surfaces, soft cards, rounded corners, clear hierarchy, restrained shadows.
- Mint/green accent palette.
- Product qualities: care, trust, control, clarity.
- Keep the interface understandable for non-technical users.
- Avoid adding visual complexity without a clear user benefit.
- Reuse existing components, CSS conventions, spacing, and icon patterns where practical.
- Preserve the supplied logo asset at `public/brand/subscout-logo.png`; do not recreate it with CSS or SVG.

## Data integrity — critical

User data is stored locally in the browser using localStorage. There is no account-based cloud synchronization.

Never clear, reset, rename, or overwrite user data as part of a feature release unless the owner explicitly requests it and a safe migration plan is agreed.

Existing storage keys include:
- `subscout-subscriptions`
- `subscout-settings`
- `subscout-payments`
- `subscout-pending-reviews`
- `subscout-events`
- `subscout-onboarding-complete`

The release-notes viewed-version marker is separate:
- `subscout-last-seen-version`

When changing stored data structures:
1. Preserve existing records.
2. Add a backward-compatible migration where needed.
3. Do not silently delete user-created records.
4. Explain migration behavior and test it against existing data.

Do not confuse reminders shown in the UI with real operating-system push notifications. Be precise about what is actually implemented.

## Release notes and version history

The app has a versioned “What's new” modal and a persistent update history under Settings → About.

For each user-facing release:
- Update the app version in the release-notes source.
- Add a dated history entry with concise, user-facing changes.
- Ensure the “What's new” modal is shown once per version, after onboarding if onboarding is still pending.
- Keep the viewed-version marker separate from subscription/payment/settings storage.
- Never reset user data to force an update message.

Inspect the existing implementation before changing versioning; do not introduce a second competing version source.

## Git and deployment workflow

The `main` branch is the production branch. Vercel deploys from `main`.

Default workflow:
1. Inspect current branch, working tree, and latest remote state.
2. Create a focused feature branch for each meaningful task.
3. Implement the change and run `npm run build`.
4. Review the diff for unintended changes and data-loss risks.
5. Run relevant tests or checks available in the repository.
6. Summarize what changed and what still needs visual/manual verification.
7. Open a Pull Request targeting `main`.
8. Do not merge or publish without the owner's explicit approval.
9. After approval, merge and report the merge result. Do not claim Vercel deployment completed unless its status was checked.

Never overwrite uncommitted user changes. If the working tree is dirty or branches diverge, inspect and explain before proceeding.

## How to handle requests

The owner should be able to describe the desired outcome without specifying implementation details. Translate the request into:
- user problem and intended outcome;
- affected screens and states;
- implementation plan;
- edge cases and data implications.

Then implement the work. Ask only for decisions that cannot be safely inferred. Prefer to complete the task end-to-end, including build checks, diff review, and a concise handoff.

When reporting completion, distinguish clearly between:
- code changed;
- build/tests passed;
- UI manually verified;
- PR created;
- changes merged to production;
- deployment confirmed.
