import React from "react";
import { isCaptainAuthenticated } from "@/app/actions";
import { getTournamentState } from "@/lib/tournament-store";
import TournamentClient from "@/components/TournamentClient";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Grand Line Showdown — Tournament Registration",
  description:
    "Easy single-elimination tournament registration with live pirate bracket.",
};

export default async function TournamentPage() {
  const [{ tournament, players, storageMode, schemaMissing }, isAdmin] =
    await Promise.all([getTournamentState(), isCaptainAuthenticated()]);

  return (
    <TournamentClient
      initialTournament={tournament}
      initialPlayers={players}
      storageMode={storageMode}
      schemaMissing={Boolean(schemaMissing)}
      initialIsAdmin={isAdmin}
    />
  );
}

