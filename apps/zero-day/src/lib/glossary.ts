export type GlossaryId = 'team-lead' | 'architect' | 'patch' | 'exploit' | 'white-hat' | 'black-hat'
  | 'root' | 'revoke' | 'background-check' | 'deck-peek' | 'pick-lead' | 'veto' | 'failed-votes' | 'debate' | 'claims';

export const GLOSSARY: Record<GlossaryId, { term: string; definition: string }> = {
  'team-lead': { term: 'Team Lead', definition: 'Nominates the Architect each round. If elected, discards one card in secret and uses any power the round unlocks.' },
  architect: { term: 'Architect', definition: 'The Team Lead’s partner. Chooses which of the two remaining cards becomes law.' },
  patch: { term: 'Patch', definition: 'A card that helps the White Hats. Five Patches on the board win the game for them.' },
  exploit: { term: 'Exploit', definition: 'A card that helps the Black Hats. Some Exploits give the Team Lead a power; six Exploits win the game for Black Hats.' },
  'white-hat': { term: 'White Hat', definition: 'A member of the team that wins by enacting five Patches or locking out the Root.' },
  'black-hat': { term: 'Black Hat', definition: 'A member of the team that wins with six Exploits, or by electing the Root as Architect once at least three Exploits are on the board.' },
  root: { term: 'Root', definition: 'A secret Black Hat. If the Root is elected Architect with at least three Exploits on the board, Black Hats win immediately. If the Root is locked out, White Hats win.' },
  revoke: { term: 'Revoke', definition: 'Lock a player out of the game. If that player is the Root, White Hats win immediately.' },
  'background-check': { term: 'Background check', definition: 'Secretly learn a player’s team, but not their exact role.' },
  'deck-peek': { term: 'Deck peek', definition: 'Look at the next three cards in secret without changing their order.' },
  'pick-lead': { term: 'Pick next Lead', definition: 'Choose who leads the next round instead of following the usual seat order.' },
  veto: { term: 'Veto', definition: 'From five Exploits onward, the Architect can ask to scrap both cards. If the Lead agrees, it counts as a failed vote.' },
  'failed-votes': { term: 'Failed votes / Chaos', definition: 'If the tracker hits three, the top card is enacted automatically, with no power for the Lead. The tracker then resets.' },
  debate: { term: 'Debate', definition: 'In Table talk, discuss the proposed team before the Team Lead calls the vote or the optional timer runs out.' },
  claims: { term: 'Claims', definition: 'In Table talk, the Lead and Architect can tell the group what cards they say they saw. They don’t have to tell the truth.' },
};
