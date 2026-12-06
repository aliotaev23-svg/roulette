---
name: Clerk React compatibility
description: App-local React peer version needed for Clerk in this workspace.
---

Clerk React 6.x requires React and React DOM 19.1.4 in its peer range. Keep that patch-version exception local to the web app using Clerk rather than changing the shared workspace catalog, which is pinned to React 19.1.0 for Expo compatibility.

**Why:** A workspace-wide React bump could break another artifact's Expo constraint, while keeping 19.1.0 in the Clerk app produces peer warnings and an unsupported combination.

**How to apply:** When adding Clerk React to another app here, check that app's Expo needs first; if it uses this Clerk version, use its supported React patch locally and rerun typechecks.
