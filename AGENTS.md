<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

# Paustik usability and visibility standards

For every user-facing change, make the experience at least as easy to use and read as before:
- Preserve the existing Paustik identity and light glass surfaces; ensure text, icons, and status colors have sufficient contrast on every background. Avoid text bleeding through overlays.
- Make interactive controls recognizable as buttons or links, without redundant nested frames; keep tap targets at least 44px and visible focus indicators.
- Prefer compact, progressive next/back forms and a clear primary action; preserve the user's selections, and show useful loading, error, and empty states.
- Check mobile (320–430px), tablet, and desktop layouts for wrapping, overflow, overlapping controls, and accessible navigation. Preserve meaningful labels and the English, Hindi, and Odia language experience.
- Keep auth, checkout, payment, cancellation, delivery, and other business rules intact during visual-only work. Distinguish validated behaviour from untested live workflows.
