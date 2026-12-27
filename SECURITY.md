# Security

## Supported versions

Only the latest commit on `main` gets security fixes.

## Reporting a vulnerability

Please do not open a public issue. Use the
[private report form](https://github.com/rjach/lead-profiling-and-route-optimization/security/advisories/new)
and include the steps to reproduce it and what an attacker could do.

This is a small volunteer project, so there is no guaranteed response time.

## Before you deploy

Rounds has **no sign-in**. Anyone who can open a deployment can read and change
its data, and can start Google Places searches that are billed to your key. For
anything beyond a demo:

- Put the app behind access control, such as your host's password protection.
- Restrict the Google key to the Places API and set a daily quota.
- Give the database user access to this one database only.
