# v0.1.0 — Initial preview

## Features

- Compact, right-aligned Improve control and Undo icon above the OMP composer, with a terminal fallback outside Tern.
- Plain-text prompt editing using the current OMP model and conversation context, without tools or automatic sending.
- One-step Undo, disabled when no applicable improvement exists.
- First-use consent, cancellation, a 120-second timeout, and protection against applying results to a changed draft or session.
- Live English/Turkish UI selection from local Tern settings; English outside Tern.
- Keyboard shortcuts: `Ctrl+Alt+Shift+I` and `Ctrl+Alt+Shift+U`.

## Compatibility and limitations

- Supports OMP 19.8.x, minimum 19.8.12 (`>=19.8.12 <19.9.0`). Development dependencies remain pinned to 19.8.12; a terminal smoke check was also performed on 19.8.14. Not every patch has been individually tested. Plugin updates are needed for incompatibilities, not every upstream patch; 19.9+ support is assessed separately.
- Attachments and rich chips are not supported. Use plain-text drafts only.
- Editing may consume paid model usage and includes conversation context.
- Literal-preservation checks do not guarantee semantic fidelity or prompt-injection resistance. Review output before sending.
- Native Tern visual verification remains a manual pre-publication check.
- Licensed under MIT + No Capture License (MITNC-1.1), a source-available license, not OSI-approved open source.
