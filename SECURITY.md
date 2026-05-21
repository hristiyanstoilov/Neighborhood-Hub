# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| main (latest) | ✅ |

## Reporting a Vulnerability

If you discover a security vulnerability in Neighborhood Hub, please **do not** open a public GitHub issue.

Instead, report it privately:

- **Email:** harr1@abv.bg
- **Subject:** `[SECURITY] <brief description>`

Include:
- A description of the vulnerability
- Steps to reproduce
- Potential impact
- Any suggested fix (optional)

You will receive a response within **72 hours**. We aim to release a patch within 7 days for critical issues.

## Scope

This policy covers the production deployment of Neighborhood Hub, including:

- Next.js API routes (`packages/nextjs/src/app/api/`)
- Mobile app (`packages/mobile/`)
- Authentication and authorization flows
- Database access and query logic

## Out of Scope

- Denial-of-service via excessive valid requests (rate limiting is in place)
- Issues in third-party dependencies (report to the upstream maintainer)
- Social engineering attacks

## Responsible Disclosure

We ask that you:

1. Give us reasonable time to fix the issue before public disclosure
2. Avoid accessing or modifying other users' data
3. Do not disrupt the service

We will credit researchers who report valid vulnerabilities (unless you prefer to remain anonymous).
