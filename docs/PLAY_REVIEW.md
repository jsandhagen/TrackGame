# Ring & Sector play review

## Start with a decision that matters

A coach can win an early duel without changing tactics. A different result emerges if the coach also wants five clean All out throws for Daredevils. Asking a player to trade a secure win against an optional challenge is a useful source of tension, especially when they can see both choices.

The decision panel now separates the team points suggestion from the club mascot’s dare advice. For example, a coach can bank a clean first mark, use rhythm on All out, then decide whether a third attempt should protect the series or chase another clean attack. The tip follows the current athlete, changes when the player arms Crowd Roar, and goes away when the challenge is settled. Watch mode retains its existing priorities. All mascots offer the same advice and have no effect on the odds.

The updated sprites keep the face visible during claps, fit the hare’s ears inside its portrait and give the walking mascot alternating footfalls. At meet scale, the pose changes and the contrast between the face and paws matter more than extra costume detail.

## What the replay showed

Run `node scripts/duel-choices.mjs`. Each row replays seeds 1–100 using the same post-onboarding test club for each seed in a tier-zero duel. The test books the meet and advances straight to meet day. Each athlete follows the listed calls, uses good releases, skips signature skills and spends a full Crowd Roar on the next non-bank throw. The suggested row follows the tactical recommendation on every throw. These are Coach-mode simulations. Watch mode has a different policy for spending Crowd Roar.

| Calls | Wins in 100 | Fouls in 2,400 throws | Roars used | Daredevils | Raise the roof | Best till last |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Suggested | 100 | 252 | 128 | 0 | 58 | 55 |
| Controlled | 100 | 226 | 125 | 0 | 54 | 54 |
| All out | 95 | 817 | 111 | 100 | 40 | 23 |
| Bank it → All out → Controlled | 100 | 221 | 155 | 96 | 48 | 52 |
| Bank it → Controlled → Controlled | 100 | 123 | 156 | 0 | 41 | 60 |

The last three columns count meets satisfying the conditions independently, regardless of which dares were offered. They measure opportunities, not actual prizes. The test does not measure enjoyment, later divisions or the effect of advice on a human player.

## Next playtests, in order

1. **Give Watch players a chance to chase a dare.** Try one optional coaching call when an active dare is close. For example, if one clean attack would finish Daredevils and a thrower is in rhythm, offer the choice to intervene. Respect the clutch setting and skip extra interruptions during simulation. Compare completions, skipped prompts and meet duration against the current flow. Drop the prompt if watching starts feeling like work.
2. **Connect a close loss to the next training day.** On the result card, show one specific gap to a named rival and link to the existing training picker with that thrower selected. For an all-foul series, show the foul count and the Bank it option instead. Keep spending and athlete selection manual. Check whether players can explain their next training choice and recognise the rematch.
3. **Let the grounds tell the club’s history.** Prototype a tappable plaque on the champion statue for the winning squad, division and season, with a matching pennant in club colours. Start with history already recorded by the save. Compare how often players revisit the grounds or recall a past champion. Keep the decoration optional and avoid another daily reward to collect.

Before increasing early rival strength, repeat the duels with untrained and understaffed squads, and compare full careers and first-time players. A comfortable win can teach the controls. The more useful early question is whether players can find a second goal when they already expect to win.
