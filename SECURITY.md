# Security Policy

## Phase 1 Security Posture

- Phase 1 is a frontend-only command centre with simulated in-memory services.
- No API keys, OAuth tokens, or platform secrets are stored in `localStorage` or browser state.
- Any real backend integration introduced in Phase 2+ must keep provider credentials strictly server-side.

## Reporting a Vulnerability

If you discover a security issue, please report it via GitHub Security Advisories or open a minimal issue without disclosing exploitable credentials.
