#!/bin/bash
# AutoRel --run hook: build and push the multi-arch image for the release it just tagged.
# NEXT_VERSION is set by AutoRel. A failure here makes AutoRel roll back the tag and GitHub release.
# Stable releases also move :latest, :<major>.<minor>, and :<major>; pre-releases get only their version.

set -euo pipefail

: "${NEXT_VERSION:?NEXT_VERSION is required}"

image="ghcr.io/logfoxai/castellan"
tags=(--tag "${image}:${NEXT_VERSION}")

if [[ "${NEXT_VERSION}" != *-* ]]; then
  IFS=. read -r major minor _ <<< "${NEXT_VERSION}"
  tags+=(--tag "${image}:${major}.${minor}" --tag "${image}:${major}" --tag "${image}:latest")
fi

docker buildx build \
  --platform linux/amd64,linux/arm64 \
  --push \
  "${tags[@]}" \
  .
