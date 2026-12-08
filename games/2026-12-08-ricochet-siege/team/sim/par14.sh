#!/bin/sh
# 기능 : v14.mjs 를 봇마다 프로세스 하나로 나눠 돌린다. 쓰는 법: [SEED0=2000] sh team/sim/par14.sh <판 수> '<덮어쓰기 JSON>' [봇들]
cd "$(dirname "$0")/../.."
N=${1:-40}; O=${2:-'{}'}; BOTS=${3:-good,bottom,sloppy,random,center,keystone,sameSafe}
T=${TMPDIR:-/tmp}
for b in $(echo "$BOTS" | tr ',' ' '); do node team/sim/v14.mjs "$N" "$b" "$O" > "$T/sim14-$$-$b.txt" & done
wait
for b in $(echo "$BOTS" | tr ',' ' '); do cat "$T/sim14-$$-$b.txt"; rm -f "$T/sim14-$$-$b.txt"; done
