# Showtime: dares, the Crowd Roar and unfinished business

A review of scripted careers found three problems with meets:

- **No real choice.** Replaying late finals with one tactic throughout, Bank it won 5% and 0% of them (National 1, National Premier), Controlled 73% and 62%, All out 72% and 59%. One button was a trap and the other two were the same.
- **No stakes early.** A well-coached club won every final in the first nine divisions, usually by about 80 points to 20.
- **A wall late.** The same coach won 21% of World Tour finals and 10% of Diamond finals, and nothing about a loss made the next attempt different. Six careers took 18 to 35 seasons to win Diamond, and one never did.

The rules live in `src/domain/showtime.js`. None of it draws on the club's random stream. A club's very first duel has none of it.

## The Crowd Roar

Clean throws by your side fill a meter: Bank it 3, Controlled 5, All out 9, plus 8 for a PB, 8 for taking the lead, 12 for a record and 6 for passing a rival. A foul takes 8 away. At home the crowd gives 10% more, and 6% more again for each grandstand level. A full meter (100) buys one throw 2.5% more distance and half the foul risk. It carries over between events, so the question is which throw deserves it. Athletes left to themselves (Watch mode, simulated meets) save it for one of their last two throws when a place is in reach.

## Rhythm: a job for Bank it

A clean Bank it puts that thrower **in rhythm**: their next throw goes 1.5% further at half the foul risk. Banking is now the set-up for an All out throw rather than a weaker version of it.

## Dares

The call room offers three side bets: Cool, Bold and Wild. Take one or none. They pay money and fans, and the harder two pay Insights; a Wild one adds a Protein Shake. A missed dare costs nothing. Offers are fixed for each meet, so changing the lineup or postponing does not reroll them. They give an easy early meet something to play for without making it harder for a club that is struggling.

## Unfinished business

Each championship lost in a division adds 1% distance to your throwers in the next final there, up to 4%. Winning clears it.

## Early rivals

Rival distances rise by about 2–6% from District to National 3 (see [the division ladder](DIVISION_LADDER.md)). Entry standards are unchanged, so qualifying is no harder.

## What you see

- The stand answers a roar: the camera opens wide on the home end as it holds up cards spelling the club's name (stripes in the small stands), then pushes in on the thrower. The implement leaves a golden trail.
- A slow handclap speeds up towards the release on a roar and on each of your throwers' last attempts.
- A Mexican wave starts once the meter passes 60%.
- Mascots work the touchline: yours, and one for each rival. They cheer, clap and sulk with the score. Eight are available under Office → Kit & stadium, and yours wanders the infield between meets.
- The meter and the dare hide a throw's result until it lands. Reduce motion holds the crowd, the camera and the mascots still.

## Measurements

Scripted coaches, not people. They show the shape of the curve, not how a meet feels.

Tactics in late finals (International and above, 80 replays per plan):

| Plan | Finals won |
| --- | ---: |
| Bank it every throw | 0% |
| Controlled, no roar | 24% |
| Controlled, roar on a late throw | 31% |
| Left to the athletes | 36% |
| All out, no roar | 41% |
| All out, roar on a late throw | 47% |
| Bank it, then All out, no roar | 45% |
| **Bank it, then All out, roar on a late throw** | **55%** |

With 80 replays a result can be off by about 11 points either way, so neighbouring rows are not reliably ranked; the gap between the best plan and hands-off play is.

Full careers (`node scripts/rating-audit.mjs engaged 8 30`): all eight won Diamond, in seasons 20–27 (median 21). They won 22–33% of Diamond finals and 33–67% of World Tour finals.

Still open: a well-coached club still wins almost every championship up to Regional by a wide margin. An idle club wins only about 40% of early meets, so raising the early rivals further would punish the players who need help. Dare rewards and the meter's fill rate need human playtesting.
