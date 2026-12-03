"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isCaptainAuthenticated } from "@/app/actions";
import { PIRATE_AVATARS } from "@/config/event";
import {
  generateSingleEliminationBracket,
  setBracketMatchWinner,
} from "@/lib/bracket";
import {
  deleteTournamentPlayerById,
  getTournamentState,
  registerTournamentPlayer,
  TournamentPlayerRecord,
  TournamentRecord,
  updateTournamentPlayerById,
  updateTournamentSettings,
} from "@/lib/tournament-store";

const VALID_AVATAR_IDS = new Set(PIRATE_AVATARS.map((a) => a.id));

const PlayerInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Enter your player name first!")
    .max(40, "Keep player name under 40 characters."),
  tag: z
    .string()
    .trim()
    .max(40, "Keep team/tag under 40 characters.")
    .optional(),
  avatar: z
    .string()
    .trim()
    .refine((v) => VALID_AVATAR_IDS.has(v), "Invalid pirate flag.")
    .default("luffy"),
  honeypot: z.string().optional(),
});

const EditPlayerSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Player name cannot be empty.")
    .max(40, "Keep player name under 40 characters."),
  tag: z
    .string()
    .trim()
    .max(40, "Keep team/tag under 40 characters.")
    .optional(),
  avatar: z
    .string()
    .trim()
    .refine((v) => VALID_AVATAR_IDS.has(v), "Invalid pirate flag.")
    .default("luffy"),
  seed: z.coerce.number().int().min(1).max(999),
});

const TournamentConfigSchema = z.object({
  title: z
    .string()
    .trim()
    .min(2, "Tournament title must be at least 2 characters.")
    .max(60, "Keep tournament title under 60 characters."),
  subtitle: z
    .string()
    .trim()
    .max(100, "Keep subtitle under 100 characters.")
    .default(""),
  registration_open: z.boolean(),
});

export type TournamentActionResult =
  | {
      ok: true;
      tournament?: TournamentRecord;
      players?: TournamentPlayerRecord[];
      message?: string;
    }
  | { ok: false; error: string };

/** Open public registration — no sign-up or login required. */
export async function registerTournamentPlayerAction(
  payload: Record<string, unknown>
): Promise<TournamentActionResult> {
  try {
    if (payload.honeypot && String(payload.honeypot).trim().length > 0) {
      return { ok: false, error: "Blocked automated submission." };
    }

    const parsed = PlayerInputSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Check your entry details.",
      };
    }

    await registerTournamentPlayer({
      name: parsed.data.name,
      tag: parsed.data.tag || null,
      avatar: parsed.data.avatar,
    });

    revalidatePath("/tournament");
    const state = await getTournamentState();
    return {
      ok: true,
      tournament: state.tournament,
      players: state.players,
      message: `${parsed.data.name} joined the tournament!`,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Could not register right now.",
    };
  }
}

export async function updateTournamentConfigAction(
  payload: Record<string, unknown>
): Promise<TournamentActionResult> {
  if (!(await isCaptainAuthenticated())) {
    return { ok: false, error: "Admin passcode required." };
  }

  try {
    const parsed = TournamentConfigSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid tournament details.",
      };
    }

    const tournament = await updateTournamentSettings({
      title: parsed.data.title,
      subtitle: parsed.data.subtitle,
      registration_open: parsed.data.registration_open,
    });

    revalidatePath("/tournament");
    return { ok: true, tournament };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Could not update tournament.",
    };
  }
}

export async function editTournamentPlayerAction(
  playerId: string,
  payload: Record<string, unknown>
): Promise<TournamentActionResult> {
  if (!(await isCaptainAuthenticated())) {
    return { ok: false, error: "Admin passcode required." };
  }

  try {
    const parsed = EditPlayerSchema.safeParse(payload);
    if (!parsed.success) {
      return {
        ok: false,
        error: parsed.error.issues[0]?.message || "Invalid player fields.",
      };
    }

    await updateTournamentPlayerById(playerId, {
      name: parsed.data.name,
      tag: parsed.data.tag || null,
      avatar: parsed.data.avatar,
      seed: parsed.data.seed,
    });

    revalidatePath("/tournament");
    const state = await getTournamentState();
    return {
      ok: true,
      tournament: state.tournament,
      players: state.players,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not update player.",
    };
  }
}

export async function removeTournamentPlayerAction(
  playerId: string
): Promise<TournamentActionResult> {
  if (!(await isCaptainAuthenticated())) {
    return { ok: false, error: "Admin passcode required." };
  }

  try {
    await deleteTournamentPlayerById(playerId);
    revalidatePath("/tournament");
    const state = await getTournamentState();
    return {
      ok: true,
      tournament: state.tournament,
      players: state.players,
    };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not remove player.",
    };
  }
}

export async function generateTournamentBracketAction(options?: {
  shuffle?: boolean;
}): Promise<TournamentActionResult> {
  if (!(await isCaptainAuthenticated())) {
    return { ok: false, error: "Admin passcode required." };
  }

  try {
    const state = await getTournamentState();
    if (state.players.length < 2) {
      return {
        ok: false,
        error: "Need at least 2 registered players to draw the bracket.",
      };
    }

    let ordered = [...state.players].sort((a, b) => a.seed - b.seed);
    if (options?.shuffle) {
      for (let i = ordered.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
      }
      // Persist shuffled seeds so roster numbers align with bracket seeds
      await Promise.all(
        ordered.map((p, index) =>
          updateTournamentPlayerById(p.id, {
            name: p.name,
            tag: p.tag,
            avatar: p.avatar,
            seed: index + 1,
          })
        )
      );
      ordered = ordered.map((p, index) => ({ ...p, seed: index + 1 }));
    }

    const bracket = generateSingleEliminationBracket(
      ordered.map((p) => ({
        id: p.id,
        name: p.name,
        tag: p.tag,
        avatar: p.avatar,
        seed: p.seed,
      }))
    );

    const tournament = await updateTournamentSettings({ bracket_data: bracket });
    revalidatePath("/tournament");
    const fresh = await getTournamentState();
    return {
      ok: true,
      tournament,
      players: fresh.players,
    };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error ? err.message : "Could not generate bracket.",
    };
  }
}

export async function clearTournamentBracketAction(): Promise<TournamentActionResult> {
  if (!(await isCaptainAuthenticated())) {
    return { ok: false, error: "Admin passcode required." };
  }

  try {
    const tournament = await updateTournamentSettings({ bracket_data: null });
    revalidatePath("/tournament");
    const state = await getTournamentState();
    return { ok: true, tournament, players: state.players };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not clear bracket.",
    };
  }
}

export async function advanceMatchWinnerAction(
  roundIndex: number,
  matchIndex: number,
  winnerId: string | null
): Promise<TournamentActionResult> {
  if (!(await isCaptainAuthenticated())) {
    return { ok: false, error: "Admin passcode required." };
  }

  try {
    const state = await getTournamentState();
    if (!state.tournament.bracket_data) {
      return { ok: false, error: "Generate a bracket first." };
    }

    const updatedBracket = setBracketMatchWinner(
      state.tournament.bracket_data,
      roundIndex,
      matchIndex,
      winnerId
    );
    const tournament = await updateTournamentSettings({
      bracket_data: updatedBracket,
    });
    revalidatePath("/tournament");
    return { ok: true, tournament, players: state.players };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : "Could not update match.",
    };
  }
}

