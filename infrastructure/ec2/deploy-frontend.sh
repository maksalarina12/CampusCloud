#!/usr/bin/env bash
# Run ON the approved EC2 instance via SSM after resource/TLS approval.
set -euo pipefail
artifact="${1:?Provide path to reviewed tar.gz built in AWS mode}"
expected_sha="${2:?Provide reviewed SHA-256 checksum}"
[[ "$expected_sha" =~ ^[a-f0-9]{64}$ ]] || { echo 'Invalid SHA-256'; exit 1; }
printf '%s  %s\n' "$expected_sha" "$artifact" | sha256sum --check --status
# Reject paths which could escape the release directory.
if tar -tzf "$artifact" | grep -Eq '(^/|(^|/)\.\.(/|$))'; then echo 'Unsafe archive paths'; exit 1; fi
release="/srv/campuscloud/releases/$(date -u +%Y%m%dT%H%M%SZ)"
install -d -m 755 "$release"
tar --no-same-owner --no-same-permissions -xzf "$artifact" -C "$release"
test -f "$release/index.html"
if grep -RqlE 'student-ayu|admin-sarah|/local/auth' "$release"; then echo 'Refusing local demo bundle'; exit 1; fi
test -s /etc/nginx/tls/fullchain.pem
test -s /etc/nginx/tls/privkey.pem
if grep -q 'example.invalid' /etc/nginx/conf.d/campuscloud.conf; then echo 'Replace all example origins before deploying'; exit 1; fi
nginx -t
ln -sfn "$release" /srv/campuscloud/current.next
mv -Tf /srv/campuscloud/current.next /srv/campuscloud/current
systemctl enable nginx
systemctl reload-or-restart nginx
echo 'Frontend release installed. Verify HTTPS, callback, CSP and route refresh before declaring deployment verified.'
