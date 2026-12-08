#!/bin/sh
# 기능 : 봇마다 프로세스 하나로 run.mjs 를 나눠 돌린다. 쓰는 법: sh team/sim/par.sh <판 수> '<덮어쓰기 JSON>' [봇들]
cd "$(dirname "$0")/../.."
N=${1:-40}; O=${2:-'{}'}; BOTS=${3:-good,bottom,topAny,sloppy,random}
for b in $(echo "$BOTS" | tr ',' ' '); do node team/sim/run.mjs "$N" "$b" "$O" > "/tmp/sim-$$-$b.txt" & done
wait
for b in $(echo "$BOTS" | tr ',' ' '); do cat "/tmp/sim-$$-$b.txt"; rm -f "/tmp/sim-$$-$b.txt"; done
