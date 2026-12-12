#!/usr/bin/env bash
# Puts the credentials for real OTP by SMS (Message Central, or Twilio with --twilio) into .env, without showing them.
#
#   scripts/set-otp-keys.sh            ask for the two Message Central values, check them, write .env
#   scripts/set-otp-keys.sh --twilio   ask for Twilio's Account SID, Auth Token and sender instead
#   scripts/set-otp-keys.sh --no-check write .env without calling the vendor
#   scripts/set-otp-keys.sh --on       also set OTP_PROVIDER (messagecentral, or twilio with --twilio)
#   scripts/set-otp-keys.sh --off      set OTP_PROVIDER back to the demo (keeps the credentials)
#
# Message Central writes MESSAGECENTRAL_CUSTOMER_ID and MESSAGECENTRAL_KEY (the Base64 of the account password).
# Twilio writes TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and TWILIO_FROM (a number like +1...) or
# TWILIO_MESSAGING_SERVICE_SID (starts with MG), removing the other. Nothing is printed but names.
# Real SMS stays off until OTP_PROVIDER is set (here with --on, or in infra/gcp/deploy.env for the
# deployed app, followed by `npm run deploy:gcp -- secrets` and `-- service`).
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ENV_FILE="${ENV_FILE:-$ROOT/.env}"
BASE="https://cpaas.messagecentral.com"
CHECK=1
SWITCH=""
TWILIO=0
ON=0
for arg in "$@"; do
  case "$arg" in
    --no-check) CHECK=0 ;;
    --twilio) TWILIO=1 ;;
    --on) ON=1 ;;
    --off) SWITCH="demo" ;;
    -h | --help) sed -n '2,14p' "$0" | sed 's/^# \{0,1\}//'; exit 0 ;;
    *) echo "Unknown option: $arg (see --help)" >&2; exit 2 ;;
  esac
done

[ "$ON" = "1" ] && SWITCH="$([ "$TWILIO" = "1" ] && echo twilio || echo messagecentral)"

# Replace NAME=... in the file (or add it), keeping every other line as it is.
drop() {
  local tmp
  [ -f "$ENV_FILE" ] || return 0
  tmp="$(mktemp)"
  grep -v -E "^$1=" "$ENV_FILE" >"$tmp" || true
  chmod 600 "$tmp"
  mv "$tmp" "$ENV_FILE"
}
put() {
  local name="$1" value="$2" tmp
  tmp="$(mktemp)"
  if [ -f "$ENV_FILE" ]; then grep -v -E "^${name}=" "$ENV_FILE" >"$tmp" || true; fi
  printf '%s=%s\n' "$name" "$value" >>"$tmp"
  chmod 600 "$tmp"
  mv "$tmp" "$ENV_FILE"
}

if [ "$SWITCH" = "demo" ]; then
  put OTP_PROVIDER demo
  echo "OTP_PROVIDER=demo written to $ENV_FILE. The credentials were left as they are."
  exit 0
fi

if [ "$TWILIO" = "1" ]; then
  echo "Twilio credentials (console.twilio.com). Nothing you type here is shown or printed."
  read -r -p "Account SID (starts with AC): " SID
  read -r -s -p "Auth Token (hidden): " TOKEN
  echo
  read -r -p "Sender: a Twilio number like +1... or a Messaging Service SID (MG...): " SENDER
  SID="$(printf '%s' "$SID" | tr -d '[:space:]')"
  TOKEN="$(printf '%s' "$TOKEN" | tr -d '[:space:]')"
  SENDER="$(printf '%s' "$SENDER" | tr -d '[:space:]')"
  if [ -z "$SID" ] || [ -z "$TOKEN" ] || [ -z "$SENDER" ]; then
    echo "All three values are needed. Nothing was written." >&2
    exit 1
  fi
  case "$SENDER" in
    MG*) SENDER_NAME=TWILIO_MESSAGING_SERVICE_SID; OTHER_NAME=TWILIO_FROM ;;
    +[0-9]*) SENDER_NAME=TWILIO_FROM; OTHER_NAME=TWILIO_MESSAGING_SERVICE_SID ;;
    *) echo "The sender must be a number in E.164 form (+1...) or start with MG. Nothing was written." >&2; exit 1 ;;
  esac
  if [ "$CHECK" = "1" ]; then
    # Reads the account: no SMS, no cost. The reply is never printed.
    status="$(curl -sS --max-time 15 -o /dev/null -w '%{http_code}' -u "$SID:$TOKEN" \
      "https://api.twilio.com/2010-04-01/Accounts/$SID.json" || true)"
    if [ "$status" = "200" ]; then
      echo "Checked with Twilio: the Account SID and Auth Token work."
    else
      echo "Twilio did not accept these (HTTP $status). Nothing was written." >&2
      echo "Check the Account SID and Auth Token, or write them anyway with --no-check." >&2
      exit 1
    fi
  fi
  put TWILIO_ACCOUNT_SID "$SID"
  put TWILIO_AUTH_TOKEN "$TOKEN"
  put "$SENDER_NAME" "$SENDER"
  drop "$OTHER_NAME"
  echo "TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN and $SENDER_NAME written to $ENV_FILE."
  if [ "$SWITCH" = "twilio" ]; then
    put OTP_PROVIDER twilio
    echo "OTP_PROVIDER=twilio written too: local runs now send real SMS (demo and judge numbers excepted)."
  else
    echo "Real SMS is still off. Turn it on for local runs with: scripts/set-otp-keys.sh --twilio --on"
  fi
  exit 0
fi

echo "Message Central credentials (console.messagecentral.com). Nothing you type here is shown or printed."
read -r -p "Customer ID: " CUSTOMER_ID
read -r -s -p "Account password (hidden): " PASSWORD
echo
CUSTOMER_ID="$(printf '%s' "$CUSTOMER_ID" | tr -d '[:space:]')"
if [ -z "$CUSTOMER_ID" ] || [ -z "$PASSWORD" ]; then
  echo "Both values are needed. Nothing was written." >&2
  exit 1
fi
KEY="$(printf '%s' "$PASSWORD" | base64 | tr -d '\n')"
unset PASSWORD

if [ "$CHECK" = "1" ]; then
  # The vendor's token call: it sends no SMS and costs nothing. The reply holds a token, so it is never printed.
  body="$(mktemp)"
  status="$(curl -sS --max-time 15 -o "$body" -w '%{http_code}' --get \
    --data-urlencode "customerId=$CUSTOMER_ID" --data-urlencode "key=$KEY" --data-urlencode "scope=NEW" \
    "$BASE/auth/v1/authentication/token" || true)"
  if [ "$status" = "200" ] && grep -q -i -E '"(auth)?token"[[:space:]]*:[[:space:]]*"[^"]+' "$body"; then
    echo "Checked with the vendor: the credentials work."
  else
    rm -f "$body"
    echo "The vendor did not accept these (HTTP $status). Nothing was written." >&2
    echo "Check the Customer ID and password, or write them anyway with --no-check." >&2
    exit 1
  fi
  rm -f "$body"
fi

put MESSAGECENTRAL_CUSTOMER_ID "$CUSTOMER_ID"
put MESSAGECENTRAL_KEY "$KEY"
echo "MESSAGECENTRAL_CUSTOMER_ID and MESSAGECENTRAL_KEY written to $ENV_FILE."
if [ "$SWITCH" = "messagecentral" ]; then
  put OTP_PROVIDER messagecentral
  echo "OTP_PROVIDER=messagecentral written too: local runs now send real SMS (demo and judge numbers excepted)."
else
  echo "Real SMS is still off. Turn it on for local runs with: scripts/set-otp-keys.sh --on"
fi
