#!/usr/bin/env bash
# ZA-3: nadzor razpoložljivosti API na PROD. Vsakih 60 s GET /api/polls/share/<žeton>.
# Uporaba: za3_nadzor.sh <izhodna_csv> <število_preverjanj> [share_token]
# »Deluje«: odgovor aplikacije v 10 s (200 za testno anketo; brez testne ankete 404 z JSON iz aplikacije, ne Railway fallback).
OUT="$1"; N="${2:-60}"; TOK="${3:-00000000-0000-4000-8000-000000000000}"
URL="https://eventeaseapp.up.railway.app/api/polls/share/$TOK"
echo "cas_utc,http,railway_fallback,cas_s,deluje" > "$OUT"
for ((i=0; i<N; i++)); do
  H=$(mktemp); R=$(curl -s -m 10 -D "$H" -o /dev/null -w "%{http_code},%{time_total}" "$URL")
  FB=$(grep -qi '^x-railway-fallback: true' "$H" && echo 1 || echo 0); rm -f "$H"
  CODE=${R%%,*}; OK=0
  if [[ "$FB" == 0 && ( "$CODE" == 200 || ( "$TOK" == 00000000-0000-4000-8000-000000000000 && "$CODE" == 404 ) ) ]]; then OK=1; fi
  echo "$(date -u +%FT%TZ),$CODE,$FB,${R#*,},$OK" >> "$OUT"
  sleep 60
done
