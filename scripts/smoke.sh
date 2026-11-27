#!/bin/sh
# The fresh-clone check of design section 12. Usage: scripts/smoke.sh [base-url]   (default http://localhost:8080)
# Needs only curl and grep. Exits non-zero on the first failure.
set -eu
base="${1:-http://localhost:8080}"

fail() { echo "FAIL: $*" >&2; exit 1; }
code() { curl -s -o /dev/null -w '%{http_code}' "$@"; }

# 1. The web app answers with HTML, and the first script it names loads. Checked when the repo has a web app.
if [ -f "$(dirname "$0")/../frontend/package.json" ]; then
  page=$(curl -s -w '\n%{http_code}' "$base/")
  [ "$(printf '%s' "$page" | tail -n 1)" = "200" ] || fail "GET / is not 200"
  printf '%s' "$page" | grep -qi '<html' || fail "GET / is not HTML"
  script=$(printf '%s' "$page" | grep -oE '<script[^>]*src="[^"]+"' | head -n 1 | grep -oE 'src="[^"]+"' | cut -d'"' -f2)
  [ -n "$script" ] || fail "no <script src> in the page"
  [ "$(code "$base$script")" = "200" ] || fail "the script $script is not 200"
  echo "ok  the page and its script load"
else
  [ "$(code "$base/api/health")" = "200" ] || fail "GET /api/health is not 200"
  echo "ok  the API is up (no frontend in the repo yet, so no page check)"
fi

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

# 3c. Typed sentences are understood and saved, with no key. Each line is undone, so a second run sees the same data.
say() { # token text -> the JSON answer
  curl -s -H "authorization: Bearer $1" -F "client_id=smoke-$$-$RANDOM$RANDOM" -F screen=jobs -F source=typed -F "text=$2" "$base/api/say"
}
expect() { # answer line -> fails unless the answer holds the English line
  printf '%s' "$1" | grep -qF "\"en\":\"$2\"" || fail "expected \"$2\", got: $1"
}
login_as() { curl -s -X POST -H 'content-type: application/json' -d "{\"mobile\":\"$1\",\"otp\":\"$2\"}" "$base/api/login" | grep -oE '"token":"[^"]+"' | cut -d'"' -f4; }

imran=$(login_as 9000000001 1111)
expect "$(say "$imran" 'Sharma ji ke yahan pehle kya kiya tha?')" "2 earlier jobs. The last one is read out."
expect "$(say "$imran" 'Sharma ji ke ghar MCB baar baar trip ho raha tha, naya MCB lagaya, saadhe char sau rupaye liye.')" "Saved for Sharma ji: finding, work done, ₹450 charged, received."
expect "$(say "$imran" 'Hata do.')" "Removed the last change on Sharma ji."
echo "ok  Imran's three lines"

raju=$(login_as 9000000003 3333)
expect "$(say "$raju" 'Sharma ji ki Swift mein pehle kya hua tha?')" "2 earlier visits. The last one is read out."
expect "$(say "$raju" 'Sharma ji ki Swift, aage ke brake pad ghis gaye hain, naye lagane padenge, pandrah sau ka kharcha hai.')" "Saved on job 141 (Sharma ji, Swift): finding, need, ₹1500 estimate."
expect "$(say "$raju" 'Hata do.')" "Removed the last change on Sharma ji."
expect "$(say "$raju" 'Sharma ji ki Swift, naye brake pad laga diye, pandrah sau rupaye, gaadi de di.')" "Saved on job 141 (Sharma ji, Swift): work done, ₹1500 charged, completed."
expect "$(say "$raju" 'Hata do.')" "Removed the last change on Sharma ji."
echo "ok  Raju's lines"

# 4. A wrong OTP is refused.
[ "$(code -X POST -H 'content-type: application/json' -d '{"mobile":"9000000001","otp":"0000"}' "$base/api/login")" = "401" ] || fail "a wrong OTP is not 401"
echo "ok  a wrong OTP is 401"
