// The top of the tournament's announcement poster (UofT Gacha Club, Nov 27 – Dec 13): title, dates, side portraits.
import poster from '../../assets/formats/abyss72-poster.webp';
import { defaultRuleset, type Ruleset } from '../../config/ruleset';
import type { FormatDef } from '../types';

const ORDINALS = ['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'];
const ordinal = (n: number) => ORDINALS[n] ?? `${n}th`;

/** 7.2 Spiral Abyss Tourney: draft, verify two cost-capped chambers, race Floor 12. */
export const abyss72: FormatDef = {
  id: 'abyss-7.2',
  name: '7.2 Spiral Abyss Tourney',
  tagline: 'Draft · Team Verification · Clear Times',
  summary:
    'Snake draft with a points system to determine extra and joker bans alongside the usual cost system. Teams of 2 for each chamber compete to clear Floor 12 the fastest.',
  art: poster,
  ruleset: defaultRuleset,
  stages: ['settings', 'coinflip', 'prep', 'draft', 'verification', 'clearTimes', 'result'],
  stageNames: {
    settings: 'Draft Setup',
    coinflip: 'the coin flip',
    prep: 'prep time',
    draft: 'the draft',
    verification: 'Team Verification',
    clearTimes: 'Clear Times',
    result: 'the winner screen',
  },
  stageTitles: {
    settings: 'Draft Setup',
    coinflip: 'Coin Flip',
    prep: 'Prep Time',
    draft: 'Draft',
    verification: 'Team Verification',
    clearTimes: 'Clear Times',
    result: 'Winner',
  },
  facts: (r: Ruleset) => [
    `Cost cap ${r.verification.costCapPerChamber} per chamber, ${r.verification.costCapPerTeam} per team`,
    `Resets past a player's ${ordinal(r.clearTimes.freeResetsPerPlayer)} add +${r.clearTimes.resetPenaltySeconds} s to the total`,
  ],
};
