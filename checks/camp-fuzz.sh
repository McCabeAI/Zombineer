#!/bin/bash
# Random digs inside Camp, four at a time. See camp-dig.mjs.
#   checks/camp-fuzz.sh [seed] [how many]
cd "$(dirname "$0")/.."; out=$(mktemp -d)
python3 - "${1:-1}" "${2:-20}" <<'P' | xargs -P4 -I{} sh -c 'n=$(echo "{}"|cksum|cut -d" " -f1); timeout 75 node checks/camp-dig.mjs . " {}" 1 $((n%3+1)) > '$out'/$n 2>&1 || echo " {} CUT OFF" >> '$out'/$n'
import random,sys
random.seed(int(sys.argv[1]))
for _ in range(int(sys.argv[2])):
    x,z=random.uniform(-12,24),random.uniform(-32,12);h=random.choice([1.5,2,3,4.5]);v=random.random()<.5
    a=(0,-h,0,h) if v else (-h,0,h,0)
    print("%.1f,%.1f,%s,%d,%s"%(x,z,random.choice(["raise","lower"]),random.choice([1,2,3,5]),",".join(map(str,a))))
P
cat "$out"/*; rm -r "$out"
