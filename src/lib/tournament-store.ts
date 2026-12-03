import fs from "node:fs/promises";
import path from "node:path";
import { getSupabaseAdmin } from "@/lib/store";
import {
  BracketData,
  removePlayerFromBracket,
  syncPlayerInBracket,
} from "@/lib/bracket";

export const DEFAULT_TOURNAMENT_ID = "main";

export interface TournamentRecord {
  id: string;
  title: string;
  subtitle: string;
  registration_open: boolean;
  bracket_data: BracketData | null;
  created_at: string;
  updated_at: string;
}

export interface TournamentPlayerRecord {
  id: string;
  tournament_id: string;
  name: string;
  tag: string | null;
  avatar: string;
  seed: number;
  created_at: string;
}

interface LocalTournamentFile {
  tournament: TournamentRecord;
  players: TournamentPlayerRecord[];
}

const LOCAL_TOURNAMENT_FILE = path.join(
  process.cwd(),
  ".data",
  "tournament.json"
);

function createDefaultTournament(): TournamentRecord {
  const now = new Date().toISOString();
  return {
    id: DEFAULT_TOURNAMENT_ID,
    title: "Grand Line Showdown",
    subtitle: "Single Elimination Party Tournament",
    registration_open: true,
    bracket_data: null,
    created_at: now,
    updated_at: now,
  };
}

let memoryFallback: LocalTournamentFile = {
  tournament: createDefaultTournament(),
  players: [],
};

async function readLocalData(): Promise<LocalTournamentFile> {
  try {
    const raw = await fs.readFile(LOCAL_TOURNAMENT_FILE, "utf8");
    const parsed = JSON.parse(raw) as LocalTournamentFile;
    if (parsed?.tournament && Array.isArray(parsed?.players)) {
      return parsed;
    }
    return memoryFallback;
  } catch {
    return memoryFallback;
  }
}

async function writeLocalData(data: LocalTournamentFile): Promise<void> {
  memoryFallback = data;
  try {
    await fs.mkdir(path.dirname(LOCAL_TOURNAMENT_FILE), { recursive: true });
    await fs.writeFile(
      LOCAL_TOURNAMENT_FILE,
      JSON.stringify(data, null, 2),
      "utf8"
    );
  } catch {
    // Ignore fs errors on read-only environments
  }
}

function formatSupabaseError(prefix: string, err: { message: string; code?: string }) {
  if (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    err.message.toLowerCase().includes("does not exist") ||
    err.message.toLowerCase().includes("could not find the table")
  ) {
    return new Error(
      `${prefix}: Tournament database tables are not created yet. Run supabase/tournament_schema.sql in your Supabase SQL Editor.`
    );
  }
  return new Error(`${prefix}: ${err.message}`);
}

export async function getTournamentState(): Promise<{
  tournament: TournamentRecord;
  players: TournamentPlayerRecord[];
  storageMode: "supabase" | "local";
  schemaMissing?: boolean;
}> {
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { data: existingTournament, error: tErr } = await supabase
      .from("tournaments")
      .select("*")
      .eq("id", DEFAULT_TOURNAMENT_ID)
      .maybeSingle();

    if (tErr) {
      const formatted = formatSupabaseError("Tournament query failed", tErr);
      if (formatted.message.includes("not created yet")) {
        return {
          tournament: createDefaultTournament(),
          players: [],
          storageMode: "supabase",
          schemaMissing: true,
        };
      }
      throw formatted;
    }

    let tournament = existingTournament as TournamentRecord | null;
    if (!tournament) {
      const seedRow = {
        id: DEFAULT_TOURNAMENT_ID,
        title: "Grand Line Showdown",
        subtitle: "Single Elimination Party Tournament",
        registration_open: true,
        bracket_data: null,
      };
      const { data: inserted, error: insertErr } = await supabase
        .from("tournaments")
        .upsert(seedRow, { onConflict: "id" })
        .select("*")
        .single();

      if (insertErr) {
        throw formatSupabaseError("Tournament initialization failed", insertErr);
      }
      tournament = inserted as TournamentRecord;
    }

    const { data: playerRows, error: pErr } = await supabase
      .from("tournament_players")
      .select("*")
      .eq("tournament_id", DEFAULT_TOURNAMENT_ID)
      .order("seed", { ascending: true })
      .order("created_at", { ascending: true });

    if (pErr) {
      throw formatSupabaseError("Tournament players query failed", pErr);
    }

    const players = (playerRows || []).map((row) => ({
      ...row,
      seed: Number(row.seed),
    })) as TournamentPlayerRecord[];

    return { tournament, players, storageMode: "supabase" };
  }

  const local = await readLocalData();
  const players = [...local.players].sort((a, b) => a.seed - b.seed);
  return {
    tournament: local.tournament,
    players,
    storageMode: "local",
  };
}

export async function registerTournamentPlayer(input: {
  name: string;
  tag?: string | null;
  avatar: string;
}): Promise<TournamentPlayerRecord> {
  const state = await getTournamentState();
  if (state.schemaMissing) {
    throw new Error(
      "Tournament database tables are not created yet. Run supabase/tournament_schema.sql in your Supabase SQL Editor."
    );
  }
  if (!state.tournament.registration_open) {
    throw new Error("Registration is currently closed by the host.");
  }

  const normalized = input.name.trim().toLowerCase();
  const duplicate = state.players.some(
    (p) => p.name.trim().toLowerCase() === normalized
  );
  if (duplicate) {
    throw new Error("That player name is already registered!");
  }

  const maxSeed = state.players.reduce((m, p) => Math.max(m, p.seed), 0);
  const nextSeed = maxSeed + 1;

  const supabase = getSupabaseAdmin();
  if (supabase) {
    const { data, error } = await supabase
      .from("tournament_players")
      .insert({
        tournament_id: DEFAULT_TOURNAMENT_ID,
        name: input.name.trim(),
        tag: input.tag?.trim() || null,
        avatar: input.avatar,
        seed: nextSeed,
      })
      .select("*")
      .single();

    if (error) {
      throw formatSupabaseError("Registration failed", error);
    }

    return {
      ...data,
      seed: Number(data.seed),
    } as TournamentPlayerRecord;
  }

  const local = await readLocalData();
  const newPlayer: TournamentPlayerRecord = {
    id: crypto.randomUUID(),
    tournament_id: DEFAULT_TOURNAMENT_ID,
    name: input.name.trim(),
    tag: input.tag?.trim() || null,
    avatar: input.avatar,
    seed: nextSeed,
    created_at: new Date().toISOString(),
  };
  local.players.push(newPlayer);
  await writeLocalData(local);
  return newPlayer;
}

export async function updateTournamentSettings(patch: {
  title?: string;
  subtitle?: string;
  registration_open?: boolean;
  bracket_data?: BracketData | null;
}): Promise<TournamentRecord> {
  const supabase = getSupabaseAdmin();
  const updatedAt = new Date().toISOString();

  if (supabase) {
    const { data, error } = await supabase
      .from("tournaments")
      .update({
        ...patch,
        updated_at: updatedAt,
      })
      .eq("id", DEFAULT_TOURNAMENT_ID)
      .select("*")
      .single();

    if (error) {
      throw formatSupabaseError("Tournament update failed", error);
    }

    return data as TournamentRecord;
  }

  const local = await readLocalData();
  local.tournament = {
    ...local.tournament,
    ...patch,
    updated_at: updatedAt,
  };
  await writeLocalData(local);
  return local.tournament;
}

export async function updateTournamentPlayerById(
  id: string,
  patch: {
    name: string;
    tag?: string | null;
    avatar: string;
    seed: number;
  }
): Promise<TournamentPlayerRecord> {
  const state = await getTournamentState();
  const normalized = patch.name.trim().toLowerCase();
  const duplicate = state.players.some(
    (p) => p.id !== id && p.name.trim().toLowerCase() === normalized
  );
  if (duplicate) {
    throw new Error("Another registered player already has that name.");
  }

  const supabase = getSupabaseAdmin();
  let updated: TournamentPlayerRecord;

  if (supabase) {
    const { data, error } = await supabase
      .from("tournament_players")
      .update({
        name: patch.name.trim(),
        tag: patch.tag?.trim() || null,
        avatar: patch.avatar,
        seed: patch.seed,
      })
      .eq("id", id)
      .select("*")
      .single();

    if (error) {
      throw formatSupabaseError("Player update failed", error);
    }
    updated = { ...data, seed: Number(data.seed) } as TournamentPlayerRecord;
  } else {
    const local = await readLocalData();
    const target = local.players.find((p) => p.id === id);
    if (!target) {
      throw new Error("Player not found.");
    }
    target.name = patch.name.trim();
    target.tag = patch.tag?.trim() || null;
    target.avatar = patch.avatar;
    target.seed = patch.seed;
    await writeLocalData(local);
    updated = target;
  }

  // Sync updated player info inside existing bracket if generated
  const syncedBracket = syncPlayerInBracket(state.tournament.bracket_data, {
    id: updated.id,
    name: updated.name,
    tag: updated.tag,
    avatar: updated.avatar,
    seed: updated.seed,
  });
  if (syncedBracket !== null) {
    await updateTournamentSettings({ bracket_data: syncedBracket });
  }

  return updated;
}

export async function deleteTournamentPlayerById(id: string): Promise<void> {
  const state = await getTournamentState();
  const supabase = getSupabaseAdmin();

  if (supabase) {
    const { error } = await supabase
      .from("tournament_players")
      .delete()
      .eq("id", id);
    if (error) {
      throw formatSupabaseError("Player delete failed", error);
    }
  } else {
    const local = await readLocalData();
    local.players = local.players.filter((p) => p.id !== id);
    await writeLocalData(local);
  }

  if (state.tournament.bracket_data) {
    const cleaned = removePlayerFromBracket(state.tournament.bracket_data, id);
    await updateTournamentSettings({ bracket_data: cleaned });
  }
}

