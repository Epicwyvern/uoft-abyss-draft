import { ABYSS_SPIRE_PIC_URL } from '../../assets';
import { defaultRuleset, type Ruleset } from '../../config/ruleset';
import type { FormatDef } from '../types';

/** 7.2 Spiral Abyss Tourney: draft, verify two cost-capped chambers, race Floor 12. */
export const abyss72: FormatDef = {
  id: 'abyss-7.2',
  name: '7.2 Spiral Abyss Tourney',
  tagline: 'Draft · Team Verification · Clear Times',
  summary:
    'Two teams ban and pick from one shared pool, build their chambers under a cost cap, then race the Spiral Abyss. The fastest total clear time wins.',
  art: ABYSS_SPIRE_PIC_URL,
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
  facts: (r: Ruleset) => {
    const per = (kind: 'ban' | 'pick') => r.draftOrder.filter((s) => s.kind === kind && s.team === 'T1').length;
    const v = r.verification;
    return [
      `${r.playersPerTeam} players per team`,
      `${per('pick')} picks and ${per('ban')} bans each, plus bonus bans from points`,
      `${v.chambers} chambers of ${v.charactersPerChamber}, cost cap ${v.costCapPerChamber} per chamber and ${v.costCapPerTeam} per team`,
      `Floor ${r.clearTimes.floor} clear times, ${r.clearTimes.resetPenaltySeconds} s per extra reset`,
    ];
  },
};
