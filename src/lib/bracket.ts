export interface BracketPlayerSnapshot {
  id: string;
  name: string;
  tag: string | null;
  avatar: string;
  seed: number;
}

export interface BracketMatch {
  id: string;
  roundIndex: number;
  matchIndex: number;
  playerA: BracketPlayerSnapshot | null;
  playerB: BracketPlayerSnapshot | null;
  winnerId: string | null;
  isBye: boolean;
}

export interface BracketData {
  rounds: BracketMatch[][];
  champion: BracketPlayerSnapshot | null;
  generatedAt: string;
}

function nextPowerOfTwo(n: number): number {
  let p = 1;
  while (p < n) p *= 2;
  return p;
}

/**
 * Generates balanced standard single-elimination 1-based seed order
 * so #1 and #2 meet only in the finals and BYEs favor top seeds.
 */
function buildSeedOrder(size: number): number[] {
  let seeds = [1, 2];
  while (seeds.length < size) {
    const nextSize = seeds.length * 2 + 1;
    const expanded: number[] = [];
    for (const s of seeds) {
      expanded.push(s, nextSize - s);
    }
    seeds = expanded;
  }
  return seeds;
}

export function getRoundLabel(roundIndex: number, totalRounds: number): string {
  const remainingFromEnd = totalRounds - 1 - roundIndex;
  if (remainingFromEnd === 0) return "Finals";
  if (remainingFromEnd === 1) return "Semifinals";
  if (remainingFromEnd === 2) return "Quarterfinals";
  return `Round ${roundIndex + 1}`;
}

function cloneRounds(rounds: BracketMatch[][]): BracketMatch[][] {
  return rounds.map((round) =>
    round.map((match) => ({
      ...match,
      playerA: match.playerA ? { ...match.playerA } : null,
      playerB: match.playerB ? { ...match.playerB } : null,
    }))
  );
}

/** Generates a full single-elimination bracket with automatic BYE advancement. */
export function generateSingleEliminationBracket(
  players: BracketPlayerSnapshot[]
): BracketData {
  if (players.length < 2) {
    throw new Error("Need at least 2 players to generate a bracket.");
  }

  const ordered = [...players].sort((a, b) => a.seed - b.seed);
  const bracketSize = nextPowerOfTwo(ordered.length);
  const totalRounds = Math.log2(bracketSize);
  const seedOrder = buildSeedOrder(bracketSize);

  const rounds: BracketMatch[][] = [];

  for (let r = 0; r < totalRounds; r++) {
    const matchCount = bracketSize / Math.pow(2, r + 1);
    const matches: BracketMatch[] = [];

    for (let m = 0; m < matchCount; m++) {
      if (r === 0) {
        const seedA = seedOrder[m * 2];
        const seedB = seedOrder[m * 2 + 1];
        const playerA = ordered[seedA - 1] ?? null;
        const playerB = ordered[seedB - 1] ?? null;
        const isBye = Boolean((playerA && !playerB) || (!playerA && playerB));
        const autoWinner = isBye ? (playerA ?? playerB) : null;

        matches.push({
          id: `r0-m${m}`,
          roundIndex: 0,
          matchIndex: m,
          playerA,
          playerB,
          winnerId: autoWinner ? autoWinner.id : null,
          isBye,
        });
      } else {
        matches.push({
          id: `r${r}-m${m}`,
          roundIndex: r,
          matchIndex: m,
          playerA: null,
          playerB: null,
          winnerId: null,
          isBye: false,
        });
      }
    }

    rounds.push(matches);
  }

  // Advance Round 1 BYE winners into Round 2 automatically
  if (rounds.length > 1) {
    for (const match of rounds[0]) {
      if (!match.isBye || !match.winnerId) continue;
      const winner =
        match.playerA?.id === match.winnerId ? match.playerA : match.playerB;
      if (!winner) continue;
      const nextMatch = rounds[1][Math.floor(match.matchIndex / 2)];
      if (match.matchIndex % 2 === 0) {
        nextMatch.playerA = { ...winner };
      } else {
        nextMatch.playerB = { ...winner };
      }
    }
  }

  return {
    rounds,
    champion: null,
    generatedAt: new Date().toISOString(),
  };
}

function clearDownstreamFrom(
  rounds: BracketMatch[][],
  roundIndex: number,
  matchIndex: number
) {
  let r = roundIndex + 1;
  let idx = Math.floor(matchIndex / 2);
  let fromEvenSlot = matchIndex % 2 === 0;

  while (r < rounds.length) {
    const target = rounds[r]?.[idx];
    if (!target) break;

    const clearedPlayer = fromEvenSlot ? target.playerA : target.playerB;
    if (fromEvenSlot) {
      target.playerA = null;
    } else {
      target.playerB = null;
    }

    // Clear winner if it was the player we just removed from this downstream match
    if (clearedPlayer && target.winnerId === clearedPlayer.id) {
      target.winnerId = null;
    } else if (target.winnerId) {
      // Stop clearing further only if another unaffected player won; otherwise reset cleanly
      const stillPresent =
        target.playerA?.id === target.winnerId ||
        target.playerB?.id === target.winnerId;
      if (!stillPresent) {
        target.winnerId = null;
      }
    }

    fromEvenSlot = idx % 2 === 0;
    idx = Math.floor(idx / 2);
    r++;
  }
}

/** Sets or clears a match winner and updates downstream rounds and champion. */
export function setBracketMatchWinner(
  bracket: BracketData,
  roundIndex: number,
  matchIndex: number,
  winnerId: string | null
): BracketData {
  const rounds = cloneRounds(bracket.rounds);
  const match = rounds[roundIndex]?.[matchIndex];
  if (!match) {
    throw new Error("Match not found in bracket.");
  }

  if (match.isBye) {
    return bracket;
  }

  const chosen =
    winnerId === null
      ? null
      : match.playerA?.id === winnerId
        ? match.playerA
        : match.playerB?.id === winnerId
          ? match.playerB
          : null;

  if (winnerId !== null && !chosen) {
    throw new Error("Winner must be one of the two players in this match.");
  }

  match.winnerId = chosen ? chosen.id : null;
  clearDownstreamFrom(rounds, roundIndex, matchIndex);

  if (chosen && roundIndex + 1 < rounds.length) {
    const nextMatch = rounds[roundIndex + 1][Math.floor(matchIndex / 2)];
    if (matchIndex % 2 === 0) {
      nextMatch.playerA = { ...chosen };
    } else {
      nextMatch.playerB = { ...chosen };
    }
  }

  const finalMatch = rounds[rounds.length - 1]?.[0];
  let champion: BracketPlayerSnapshot | null = null;
  if (finalMatch?.winnerId) {
    champion =
      finalMatch.playerA?.id === finalMatch.winnerId
        ? finalMatch.playerA
        : finalMatch.playerB?.id === finalMatch.winnerId
          ? finalMatch.playerB
          : null;
  }

  return {
    ...bracket,
    rounds,
    champion,
  };
}

/** Updates a player's snapshot details across all existing bracket slots and champion. */
export function syncPlayerInBracket(
  bracket: BracketData | null,
  player: BracketPlayerSnapshot
): BracketData | null {
  if (!bracket) return null;
  const rounds = bracket.rounds.map((round) =>
    round.map((match) => ({
      ...match,
      playerA: match.playerA?.id === player.id ? { ...player } : match.playerA,
      playerB: match.playerB?.id === player.id ? { ...player } : match.playerB,
    }))
  );
  const champion =
    bracket.champion?.id === player.id ? { ...player } : bracket.champion;
  return { ...bracket, rounds, champion };
}

/** Clears references to a deleted player from the bracket while keeping structure intact. */
export function removePlayerFromBracket(
  bracket: BracketData | null,
  playerId: string
): BracketData | null {
  if (!bracket) return null;
  const rounds = bracket.rounds.map((round) =>
    round.map((match) => ({
      ...match,
      playerA: match.playerA?.id === playerId ? null : match.playerA,
      playerB: match.playerB?.id === playerId ? null : match.playerB,
      winnerId: match.winnerId === playerId ? null : match.winnerId,
    }))
  );
  const champion =
    bracket.champion?.id === playerId ? null : bracket.champion;
  return { ...bracket, rounds, champion };
}

