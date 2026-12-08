#!/bin/sh
# 기능 : v13.mjs 를 봇마다 프로세스 하나로 나눠 돌린다. 쓰는 법: sh team/sim/par13.sh <판 수> '<덮어쓰기 JSON>' [봇들]
cd "$(dirname "$0")/../.."
N=${1:-40}; O=${2:-'{}'}; BOTS=${3:-good,bottom,topAny,sloppy,random,center,same,keystone}
T=${TMPDIR:-/tmp}
for b in $(echo "$BOTS" | tr ',' ' '); do node team/sim/v13.mjs "$N" "$b" "$O" > "$T/sim13-$$-$b.txt" & done
wait
for b in $(echo "$BOTS" | tr ',' ' '); do cat "$T/sim13-$$-$b.txt"; rm -f "$T/sim13-$$-$b.txt"; done
