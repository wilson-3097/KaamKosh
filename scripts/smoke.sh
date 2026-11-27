#!/bin/sh
# The fresh-clone check of design section 12. Usage: scripts/smoke.sh [base-url]   (default http://localhost:8080)
# Needs only curl and grep. Exits non-zero on the first failure.
set -eu
base="${1:-http://localhost:8080}"

fail() { echo "FAIL: $*" >&2; exit 1; }
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

# 1. The web app answers with HTML, and the first script it names loads.
page=$(curl -s -w '\n%{http_code}' "$base/")
[ "$(printf '%s' "$page" | tail -n 1)" = "200" ] || fail "GET / is not 200"
printf '%s' "$page" | grep -qi '<html' || fail "GET / is not HTML"
script=$(printf '%s' "$page" | grep -oE '<script[^>]*src="[^"]+"' | head -n 1 | grep -oE 'src="[^"]+"' | cut -d'"' -f2)
[ -n "$script" ] || fail "no <script src> in the page"
[ "$(code "$base$script")" = "200" ] || fail "the script $script is not 200"
echo "ok  the page and its script load"

# 2. No token, no data.
[ "$(code "$base/api/me")" = "401" ] || fail "GET /api/me with no token is not 401"
echo "ok  /api/me with no token is 401"

# 3. Imran logs in and sees Sharma ji.
login=$(curl -s -X POST -H 'content-type: application/json' -d '{"mobile":"9000000001","otp":"1111"}' "$base/api/login")
token=$(printf '%s' "$login" | grep -oE '"token":"[^"]+"' | cut -d'"' -f4)
[ -n "$token" ] || fail "login as Imran gave no token: $login"
curl -s -H "authorization: Bearer $token" "$base/api/jobs" | grep -q 'Sharma' || fail "Imran's jobs do not mention Sharma"
echo "ok  Imran logs in and sees Sharma ji"

# 3b. A job page opens, and logout ends the session.
job=$(curl -s -H "authorization: Bearer $token" "$base/api/jobs" | grep -oE '"id":[0-9]+' | head -n 1 | cut -d: -f2)
[ "$(code -H "authorization: Bearer $token" "$base/api/jobs/$job")" = "200" ] || fail "a job page does not open"
[ "$(code -X POST -H "authorization: Bearer $token" -H 'content-type: application/json' "$base/api/logout")" = "204" ] || fail "logout is not 204"
[ "$(code -H "authorization: Bearer $token" "$base/api/me")" = "401" ] || fail "the token still works after logout"
echo "ok  a job page opens, and logout ends the session"

# 4. A wrong OTP is refused.
[ "$(code -X POST -H 'content-type: application/json' -d '{"mobile":"9000000001","otp":"0000"}' "$base/api/login")" = "401" ] || fail "a wrong OTP is not 401"
echo "ok  a wrong OTP is 401"
