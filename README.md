<div align="center">
  <picture>
    <source srcset="assets/castellan-lockup-dark.svg" media="(prefers-color-scheme: dark)" />
    <source srcset="assets/castellan-lockup-light.svg" media="(prefers-color-scheme: light)" />
    <img src="assets/castellan-lockup-light.svg" height="56" alt="castellan" />
  </picture>
  <h3 align="center">Safe docker-compose deploys with health checks and rollback.</h3>
  <p align="center">
    <a href="https://castellan.logfox.ai">castellan.logfox.ai</a>
  </p>
</div>

[![CI](https://github.com/logfoxai/castellan/actions/workflows/ci.yml/badge.svg)](https://github.com/logfoxai/castellan/actions/workflows/ci.yml)
[![AutoRel](https://img.shields.io/badge/%F0%9F%9A%80%20AutoRel-2D4DDE)](https://github.com/mhweiner/autorel)
![Beta](https://img.shields.io/badge/status-beta-orange.svg)

> **Beta.** APIs and setup may change before v1.0. Test in staging before trusting it in production.

Castellan is a single-container sidecar for docker-compose. Label the services it should manage, and it polls the registry for a new digest behind each tag, rolling-restarts one replica at a time, waits for healthchecks, and rolls back to the last good digest when a deploy fails.

Day-to-day ops happen in the built-in dashboard. CI uses the [Castellan CLI](https://github.com/logfoxai/castellan-cli): `castellan watch` blocks the job until the rollout settles, and fails it on rollback. [Watchtower is archived](https://github.com/containrrr/watchtower); Castellan is a compose-native replacement with a safety net.

<img src="site/assets/screenshot.png" alt="Castellan dashboard" width="100%" />

## Quick start

```yaml
services:
  castellan:
    image: ghcr.io/logfoxai/castellan:latest
    volumes:
      - /var/run/docker.sock:/var/run/docker.sock
      - ./docker-compose.yml:/app/docker-compose.yml:ro
      - ./castellan-state:/app/state

  api-service:
    image: ghcr.io/myorg/api-service:staging
    labels:
      ai.logfox.castellan.autoupdate: "true"
```

[Getting started](site/src/content/docs/getting-started.md) has the full compose file, including healthchecks and private registry credentials.

## Contents

Same guides as [castellan.logfox.ai](https://castellan.logfox.ai). Links are repo-relative, so they work in a checkout and on GitHub.

### Introduction

- [Getting started](site/src/content/docs/getting-started.md)
- [Label discovery](site/src/content/docs/label-discovery.md): opt-in labels and rolling replicas
- [Tags and versions](site/src/content/docs/tags-and-versions.md): tags, digests, and CI
- [Operating modes](site/src/content/docs/operating-modes.md): full, API-only, and headless

### Setup

- [Configuration](site/src/content/docs/configuration.md): `CASTELLAN_*` environment variables and labels
- [Supported registries](site/src/content/docs/registries.md)
- [Migrating from Watchtower](site/src/content/docs/watchtower.md)

### Operations

- [Dashboard](site/src/content/docs/dashboard.md)
- [Castellan CLI](site/src/content/docs/cli.md)
- [API](site/src/content/docs/api.md)
- [Security](site/src/content/docs/security.md)

### Project

- [Comparisons](site/src/content/docs/comparisons.md)
- [Roadmap](docs/roadmap.md)

## Releases

Merges to `main` release through [AutoRel](https://github.com/mhweiner/autorel) and publish `ghcr.io/logfoxai/castellan`. The squash-merge title's conventional commit type sets the semver bump (`feat!:` → major).

## License

MIT
