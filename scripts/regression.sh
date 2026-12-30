# The full regression pack: every trial, each on a fresh copy. Run it when it is asked for, not before every install.
# npm run regression <a vault to copy> [a small vault with a world that was drawn]
cd "$(dirname "$0")/.." || exit 1; V="$1"; [ -d "$V" ] || { echo "Say which vault to copy."; exit 1; }; T=$(mktemp -d); mkdir -p "$T/none/.obsidian"; npx tsc --noEmit && npm run -s build && npm test 2>&1 | grep -E "^# (pass|fail)|^not ok"
some() { from="$1"; shift; D=$(mktemp -d "$T/run.XXXX"); for t in "$@"; do cp -Rpc "$from" "$D/$t"; x=""; [ "$t" = try:maps ] && x="$V/Worldkeep/Website"
  perl -e 'alarm 175; exec @ARGV' npm run -s "$t" "$D/$t" "$D/out-$t" ${x:+"$x"} > "$D/$t.log" 2>&1 & done; wait
  for t in "$@"; do echo "== $t: $(grep -c '^ok' "$D/$t.log") ok, $(tail -1 "$D/$t.log" | cut -c1-80)"; grep -E "^(BAD|FAILED|ERROR)" "$D/$t.log" | cut -c1-300; done; }
some "$T/none" try:new try:years try:draw
some "$T/none" try:pins
[ -d "$2" ] && ! ls "$2"/Worldkeep/Maps/*.png > /dev/null 2>&1 && { echo "The small vault has no map of its own. Say another, or leave it out."; exit 1; }
[ -d "$2" ] && some "$2" try:pinning try:sky try:moons try:kinds try:worlds try:paths   # a vault with a drawn map of its own
set -- try:regions try:maps try try:edits try:tree try:sessions try:campaigns try:bars try:beasts try:characters try:colours try:things try:cards try:factions try:control try:moving try:features try:settings try:places try:plan try:days try:day try:events try:filters try:website try:world try:flat try:calendars try:draw try:return try:order try:erase try:players try:looks try:tags try:ai try:carry
while [ $# -gt 0 ]; do some "$V" $1 $2 $3; shift; [ $# -gt 0 ] && shift; [ $# -gt 0 ] && shift; done; echo "The pictures and logs are in $T"
