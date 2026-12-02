# Contributing to Campus Gist

Thank you for your interest in improving **Campus Gist**!

## Development Workflow

1. **Fork & Clone** the repository:
   ```bash
   git clone https://github.com/<your-username>/campus-gist.git
   cd campus-gist
   npm install
   ```
2. **Create a feature or fix branch**:
   ```bash
   git checkout -b feat/your-feature-name
   ```
3. **Run local checks** before opening a pull request:
   ```bash
   npm run lint
   npx eslint firestore.rules
   npm run build
   ```
4. **Open a Pull Request** describing what changed, why it matters, and screenshots if you modified the UI.

## Code Guidelines

- Keep user anonymity strict: never surface real names, emails, or UIDs in public feed UI or exports.
- Use TypeScript with strict typing and Tailwind CSS utility classes (keep dark mode neutral black/charcoal, avoiding blue-tinted slate surfaces).
- Never commit secrets, API keys, or `.env` files.
- If you add or modify Firestore collections or fields, update both `firestore.rules` and `firebase-blueprint.json`, and verify `npx eslint firestore.rules` passes cleanly.
