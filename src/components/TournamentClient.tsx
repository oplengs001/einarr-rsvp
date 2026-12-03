"use client";

import React, { useState, useTransition } from "react";
import Image from "next/image";
import Link from "next/link";
import confetti from "canvas-confetti";
import {
  Check,
  Crown,
  Lock,
  Pencil,
  RotateCcw,
  Shuffle,
  Swords,
  Trash2,
  Trophy,
  Unlock,
  UserPlus,
  X,
} from "lucide-react";
import {
  logoutCaptainAction,
  verifyCaptainPasscodeAction,
} from "@/app/actions";
import {
  advanceMatchWinnerAction,
  clearTournamentBracketAction,
  editTournamentPlayerAction,
  generateTournamentBracketAction,
  registerTournamentPlayerAction,
  removeTournamentPlayerAction,
  TournamentActionResult,
  updateTournamentConfigAction,
} from "@/app/tournament/actions";
import { Cloud, Waves } from "@/components/Scenery";
import SiteFooter from "@/components/SiteFooter";
import { PIRATE_AVATARS } from "@/config/event";
import {
  BracketMatch,
  BracketPlayerSnapshot,
  getRoundLabel,
} from "@/lib/bracket";
import {
  TournamentPlayerRecord,
  TournamentRecord,
} from "@/lib/tournament-store";

interface TournamentClientProps {
  initialTournament: TournamentRecord;
  initialPlayers: TournamentPlayerRecord[];
  storageMode: "supabase" | "local";
  schemaMissing: boolean;
  initialIsAdmin: boolean;
}

const pillBtn =
  "inline-flex items-center gap-1.5 rounded-lg border-[3px] border-ink bg-paper px-3.5 py-2 text-xs font-extrabold text-ink shadow-ink-sm transition hover:bg-sun active:translate-x-[2px] active:translate-y-[2px] active:shadow-none sm:text-sm";

function getAvatarObj(avatarId: string) {
  return (
    PIRATE_AVATARS.find((a) => a.id === avatarId) ?? PIRATE_AVATARS[0]
  );
}

function PlayerAvatarBadge({
  avatarId,
  size = 36,
}: {
  avatarId: string;
  size?: number;
}) {
  const av = getAvatarObj(avatarId);
  return (
    <Image
      src={av.iconSrc}
      alt={av.shortName}
      width={size}
      height={size}
      unoptimized
      className="shrink-0 rounded-lg border-2 border-ink bg-white object-cover"
      style={{ width: size, height: size }}
    />
  );
}

function AdminLoginModal({
  onClose,
  onSuccess,
}: {
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [passcode, setPasscode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await verifyCaptainPasscodeAction(passcode);
      if (!res.ok) {
        setError(res.error || "Invalid passcode.");
        return;
      }
      onSuccess();
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Admin Unlock"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-sm space-y-4 rounded-2xl border-[3px] border-ink bg-paper p-6 shadow-ink-lg"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl tracking-wide text-ink">
            Host Unlock
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ink/60 hover:bg-ink/10 hover:text-ink"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
        <p className="text-sm font-semibold text-ink/70">
          Enter the Captain passcode to edit players, draw brackets, and mark
          winners.
        </p>
        <input
          type="password"
          value={passcode}
          onChange={(e) => {
            setPasscode(e.target.value);
            setError(null);
          }}
          autoFocus
          placeholder="Host passcode"
          className="w-full rounded-lg border-[3px] border-ink bg-white px-4 py-2.5 text-base font-bold text-ink outline-none focus:ring-4 focus:ring-sun/70"
        />
        {error && (
          <p className="rounded-lg border-2 border-luffy bg-luffy/10 px-3 py-2 text-xs font-bold text-luffy-dark">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={isPending}
          className="btn-plank w-full !py-3 !text-lg"
        >
          {isPending ? "Unlocking…" : "Unlock Admin Controls"}
        </button>
      </form>
    </div>
  );
}

function EditPlayerModal({
  player,
  onClose,
  onSave,
  isPending,
}: {
  player: TournamentPlayerRecord;
  onClose: () => void;
  onSave: (payload: {
    name: string;
    tag: string;
    avatar: string;
    seed: number;
  }) => void;
  isPending: boolean;
}) {
  const [name, setName] = useState(player.name);
  const [tag, setTag] = useState(player.tag || "");
  const [avatar, setAvatar] = useState(player.avatar);
  const [seed, setSeed] = useState(String(player.seed));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      name: name.trim(),
      tag: tag.trim(),
      avatar,
      seed: Number(seed) || 1,
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Edit Player"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-md space-y-4 rounded-2xl border-[3px] border-ink bg-paper p-6 shadow-ink-lg"
      >
        <div className="flex items-center justify-between">
          <h2 className="font-display text-2xl tracking-wide text-ink">
            Edit Fighter
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-ink/60 hover:bg-ink/10 hover:text-ink"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-[1fr_92px] gap-3">
          <div>
            <label
              htmlFor="edit-player-name"
              className="block text-xs font-extrabold uppercase tracking-wider text-wood"
            >
              Player Name
            </label>
            <input
              id="edit-player-name"
              type="text"
              required
              maxLength={40}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="mt-1 w-full rounded-lg border-[3px] border-ink bg-white px-3 py-2 text-sm font-bold text-ink outline-none focus:ring-4 focus:ring-sun/70"
            />
          </div>
          <div>
            <label
              htmlFor="edit-player-seed"
              className="block text-xs font-extrabold uppercase tracking-wider text-wood"
            >
              Seed #
            </label>
            <input
              id="edit-player-seed"
              type="number"
              min={1}
              max={999}
              required
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
              className="mt-1 w-full rounded-lg border-[3px] border-ink bg-white px-3 py-2 text-sm font-bold text-ink outline-none focus:ring-4 focus:ring-sun/70"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="edit-player-tag"
            className="block text-xs font-extrabold uppercase tracking-wider text-wood"
          >
            Team / Tag (Optional)
          </label>
          <input
            id="edit-player-tag"
            type="text"
            maxLength={40}
            value={tag}
            onChange={(e) => setTag(e.target.value)}
            placeholder="e.g. Straw Hat"
            className="mt-1 w-full rounded-lg border-[3px] border-ink bg-white px-3 py-2 text-sm font-bold text-ink outline-none focus:ring-4 focus:ring-sun/70"
          />
        </div>

        <div>
          <span className="block text-xs font-extrabold uppercase tracking-wider text-wood">
            Pirate Flag
          </span>
          <div className="mt-1.5 grid grid-cols-6 gap-2">
            {PIRATE_AVATARS.map((av) => (
              <button
                key={av.id}
                type="button"
                onClick={() => setAvatar(av.id)}
                title={av.shortName}
                className={`overflow-hidden rounded-lg border-2 border-ink p-0.5 transition ${
                  avatar === av.id
                    ? "bg-sun ring-2 ring-ink"
                    : "bg-white opacity-70 hover:opacity-100"
                }`}
              >
                <Image
                  src={av.iconSrc}
                  alt={av.shortName}
                  width={40}
                  height={40}
                  unoptimized
                  className="aspect-square w-full rounded object-cover"
                />
              </button>
            ))}
          </div>
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border-2 border-ink bg-white px-4 py-2 text-sm font-extrabold text-ink hover:bg-paper"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isPending}
            className="btn-plank !px-5 !py-2 !text-base"
          >
            {isPending ? "Saving…" : "Save Changes"}
          </button>
        </div>
      </form>
    </div>
  );
}

function MatchSlotRow({
  player,
  isWinner,
  isByeEmpty,
  canSelect,
  onSelect,
}: {
  player: BracketPlayerSnapshot | null;
  isWinner: boolean;
  isByeEmpty: boolean;
  canSelect: boolean;
  onSelect: () => void;
}) {
  if (!player) {
    return (
      <div className="flex h-11 items-center justify-between px-3 text-xs font-bold italic text-ink/40">
        <span>{isByeEmpty ? "BYE" : "TBD"}</span>
      </div>
    );
  }

  const content = (
    <div className="flex min-w-0 flex-1 items-center gap-2">
      <span className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded border border-ink bg-paper text-[10px] font-black text-ink">
        {player.seed}
      </span>
      <PlayerAvatarBadge avatarId={player.avatar} size={24} />
      <div className="min-w-0 flex-1 text-left">
        <p className="truncate text-xs font-extrabold text-ink">
          {player.name}
        </p>
        {player.tag && (
          <p className="truncate text-[10px] font-semibold text-ink/55">
            {player.tag}
          </p>
        )}
      </div>
      {isWinner && (
        <Crown className="h-4 w-4 shrink-0 text-luffy" aria-label="Winner" />
      )}
    </div>
  );

  if (canSelect) {
    return (
      <button
        type="button"
        onClick={onSelect}
        title={
          isWinner ? "Winner (click to undo)" : `Advance ${player.name}`
        }
        className={`flex h-11 w-full items-center gap-2 px-3 transition ${
          isWinner
            ? "bg-sun/85 font-black"
            : "hover:bg-sun/35"
        }`}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      className={`flex h-11 items-center gap-2 px-3 ${
        isWinner ? "bg-sun/70" : ""
      }`}
    >
      {content}
    </div>
  );
}

export default function TournamentClient({
  initialTournament,
  initialPlayers,
  storageMode,
  schemaMissing,
  initialIsAdmin,
}: TournamentClientProps) {
  const [tournament, setTournament] = useState(initialTournament);
  const [players, setPlayers] = useState(initialPlayers);
  const [isAdmin, setIsAdmin] = useState(initialIsAdmin);
  const [showAdminModal, setShowAdminModal] = useState(false);

  // Public registration state (no sign-up required!)
  const [name, setName] = useState("");
  const [tag, setTag] = useState("");
  const [avatar, setAvatar] = useState("luffy");
  const [honeypot, setHoneypot] = useState("");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  // Admin editing state
  const [editingPlayer, setEditingPlayer] =
    useState<TournamentPlayerRecord | null>(null);
  const [adminTitle, setAdminTitle] = useState(initialTournament.title);
  const [adminSubtitle, setAdminSubtitle] = useState(
    initialTournament.subtitle
  );
  const [adminRegOpen, setAdminRegOpen] = useState(
    initialTournament.registration_open
  );

  const [isPending, startTransition] = useTransition();

  const applyResult = (res: TournamentActionResult) => {
    if (!res.ok) {
      setFeedback({ type: "error", text: res.error });
      return false;
    }
    if (res.tournament) {
      setTournament(res.tournament);
      setAdminTitle(res.tournament.title);
      setAdminSubtitle(res.tournament.subtitle);
      setAdminRegOpen(res.tournament.registration_open);
    }
    if (res.players) {
      setPlayers(res.players);
    }
    if (res.message) {
      setFeedback({ type: "success", text: res.message });
    }
    return true;
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!name.trim()) {
      setFeedback({ type: "error", text: "Enter your player name first!" });
      return;
    }

    startTransition(async () => {
      const res = await registerTournamentPlayerAction({
        name: name.trim(),
        tag: tag.trim(),
        avatar,
        honeypot,
      });

      if (applyResult(res)) {
        setName("");
        setTag("");
        try {
          confetti({
            particleCount: 70,
            spread: 65,
            origin: { y: 0.6 },
            colors: ["#e2312d", "#ffcc1f", "#5cc2f0", "#ffffff"],
          });
        } catch {
          // Decorative only
        }
      }
    });
  };

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    startTransition(async () => {
      const res = await updateTournamentConfigAction({
        title: adminTitle,
        subtitle: adminSubtitle,
        registration_open: adminRegOpen,
      });
      if (applyResult(res)) {
        setFeedback({ type: "success", text: "Tournament settings saved!" });
      }
    });
  };

  const handleSaveEditedPlayer = (payload: {
    name: string;
    tag: string;
    avatar: string;
    seed: number;
  }) => {
    if (!editingPlayer) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await editTournamentPlayerAction(editingPlayer.id, payload);
      if (applyResult(res)) {
        setEditingPlayer(null);
        setFeedback({ type: "success", text: `Updated ${payload.name}!` });
      }
    });
  };

  const handleRemovePlayer = (player: TournamentPlayerRecord) => {
    if (!window.confirm(`Remove "${player.name}" from the tournament?`)) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await removeTournamentPlayerAction(player.id);
      if (applyResult(res)) {
        setFeedback({
          type: "success",
          text: `Removed ${player.name} from the roster.`,
        });
      }
    });
  };

  const handleGenerateBracket = (shuffle: boolean) => {
    setFeedback(null);
    if (
      tournament.bracket_data &&
      !window.confirm(
        "Redraw the bracket? Current match progress will be reset."
      )
    ) {
      return;
    }
    startTransition(async () => {
      const res = await generateTournamentBracketAction({ shuffle });
      if (applyResult(res)) {
        setFeedback({
          type: "success",
          text: shuffle
            ? "Shuffled seeds & generated new bracket!"
            : "Single-elimination bracket generated!",
        });
      }
    });
  };

  const handleClearBracket = () => {
    if (!window.confirm("Reset the bracket back to open registration?")) return;
    setFeedback(null);
    startTransition(async () => {
      const res = await clearTournamentBracketAction();
      if (applyResult(res)) {
        setFeedback({ type: "success", text: "Bracket cleared." });
      }
    });
  };

  const handleSelectWinner = (match: BracketMatch, clickedPlayerId: string) => {
    if (!isAdmin || match.isBye) return;
    const nextWinner =
      match.winnerId === clickedPlayerId ? null : clickedPlayerId;
    startTransition(async () => {
      const res = await advanceMatchWinnerAction(
        match.roundIndex,
        match.matchIndex,
        nextWinner
      );
      applyResult(res);
    });
  };

  const handleLockAdmin = () => {
    startTransition(async () => {
      await logoutCaptainAction();
      setIsAdmin(false);
    });
  };

  const bracket = tournament.bracket_data;

  return (
    <div className="flex min-h-screen flex-col">
      <main className="flex-1">
        {/* Azure Sky Header */}
        <section className="relative overflow-hidden bg-azure px-4 pb-24 pt-8 sm:px-6 sm:pb-28">
          <Cloud className="absolute -left-10 top-6 w-40 animate-drift sm:w-56" />
          <Cloud className="absolute -right-8 top-12 w-36 animate-drift [animation-delay:-4s] sm:w-52" />

          <div className="relative z-10 mx-auto max-w-6xl">
            {/* Top Utility Bar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <Link href="/" className={pillBtn}>
                  ← Invitation
                </Link>
                {isAdmin && (
                  <Link href="/captain" className={pillBtn}>
                    Captain&apos;s Log
                  </Link>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md border-2 border-ink bg-white/90 px-2.5 py-1 text-xs font-extrabold uppercase tracking-wider text-ink shadow-[2px_2px_0_#1b1b1f]">
                  {storageMode === "supabase" ? "Supabase DB" : "Local DB"}
                </span>

                {isAdmin ? (
                  <button
                    type="button"
                    onClick={handleLockAdmin}
                    className={`${pillBtn} !bg-ink !text-white hover:!bg-luffy`}
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Admin Mode (Lock)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setShowAdminModal(true)}
                    className={pillBtn}
                  >
                    <Unlock className="h-3.5 w-3.5" />
                    Host Admin
                  </button>
                )}
              </div>
            </div>

            {/* Hero Title */}
            <div className="mt-6 text-center">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border-2 border-ink px-3.5 py-1 text-xs font-black uppercase tracking-wider shadow-[2px_2px_0_#1b1b1f] ${
                  tournament.registration_open
                    ? "bg-luffy text-white"
                    : "bg-ink text-white"
                }`}
              >
                <Swords className="h-3.5 w-3.5" />
                {tournament.registration_open
                  ? "Registration Open · No Signup Needed"
                  : "Registration Closed"}
              </span>

              <h1 className="ink-title mt-3 text-4xl sm:text-6xl lg:text-7xl">
                {tournament.title}
              </h1>
              {tournament.subtitle && (
                <p className="mt-2 text-sm font-extrabold text-ink/80 sm:text-lg">
                  {tournament.subtitle}
                </p>
              )}
            </div>
          </div>

          <Waves className="absolute inset-x-0 bottom-0" />
        </section>

        {/* Sea Main Section */}
        <section className="bg-sea px-4 pb-20 pt-4 sm:px-6">
          <div className="mx-auto max-w-6xl space-y-8">
            {schemaMissing && (
              <div
                role="alert"
                className="rounded-2xl border-[3px] border-ink bg-sun p-5 text-ink shadow-ink"
              >
                <h2 className="font-display text-xl">
                  Database Table Setup Needed
                </h2>
                <p className="mt-1 text-sm font-bold">
                  Run the SQL inside{" "}
                  <code className="rounded bg-white/80 px-1.5 py-0.5">
                    supabase/tournament_schema.sql
                  </code>{" "}
                  in your Supabase Dashboard → SQL Editor so tournament
                  registrations and brackets persist to Supabase.
                </p>
              </div>
            )}

            {feedback && (
              <div
                role="status"
                className={`flex items-center justify-between gap-3 rounded-xl border-[3px] border-ink px-4 py-3 text-sm font-extrabold shadow-ink-sm ${
                  feedback.type === "success"
                    ? "bg-sun text-ink"
                    : "bg-luffy text-white"
                }`}
              >
                <span>{feedback.text}</span>
                <button
                  type="button"
                  onClick={() => setFeedback(null)}
                  className="rounded p-0.5 hover:bg-black/10"
                  aria-label="Dismiss"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* Admin Settings & Bracket Actions Bar */}
            {isAdmin && (
              <div className="rounded-2xl border-[3px] border-ink bg-paper p-5 shadow-ink-lg sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3 border-b-2 border-ink/15 pb-3">
                  <div>
                    <h2 className="font-display text-2xl text-ink">
                      Captain Admin Controls
                    </h2>
                    <p className="text-xs font-bold text-ink/65">
                      Edit tournament details, modify/remove players, and manage
                      the single-elimination bracket.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={isPending || players.length < 2}
                      onClick={() => handleGenerateBracket(false)}
                      className="btn-plank !px-4 !py-2 !text-sm disabled:opacity-50"
                    >
                      <Swords className="h-4 w-4" />
                      Draw Bracket
                    </button>
                    <button
                      type="button"
                      disabled={isPending || players.length < 2}
                      onClick={() => handleGenerateBracket(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg border-[3px] border-ink bg-sun px-3.5 py-2 text-xs font-extrabold text-ink shadow-ink-sm transition hover:bg-sun-dark disabled:opacity-50"
                    >
                      <Shuffle className="h-4 w-4" />
                      Shuffle &amp; Draw
                    </button>
                    {bracket && (
                      <button
                        type="button"
                        disabled={isPending}
                        onClick={handleClearBracket}
                        className="inline-flex items-center gap-1.5 rounded-lg border-[3px] border-ink bg-white px-3.5 py-2 text-xs font-extrabold text-ink shadow-ink-sm transition hover:bg-luffy hover:text-white"
                      >
                        <RotateCcw className="h-4 w-4" />
                        Reset Bracket
                      </button>
                    )}
                  </div>
                </div>

                <form
                  onSubmit={handleSaveConfig}
                  className="mt-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto_auto] sm:items-end"
                >
                  <div>
                    <label
                      htmlFor="t-title"
                      className="block text-xs font-extrabold uppercase tracking-wider text-wood"
                    >
                      Tournament Name
                    </label>
                    <input
                      id="t-title"
                      type="text"
                      required
                      maxLength={60}
                      value={adminTitle}
                      onChange={(e) => setAdminTitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border-2 border-ink bg-white px-3 py-2 text-sm font-bold text-ink"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="t-subtitle"
                      className="block text-xs font-extrabold uppercase tracking-wider text-wood"
                    >
                      Subtitle / Game
                    </label>
                    <input
                      id="t-subtitle"
                      type="text"
                      maxLength={100}
                      value={adminSubtitle}
                      onChange={(e) => setAdminSubtitle(e.target.value)}
                      className="mt-1 w-full rounded-lg border-2 border-ink bg-white px-3 py-2 text-sm font-bold text-ink"
                    />
                  </div>
                  <label className="flex cursor-pointer items-center gap-2 rounded-lg border-2 border-ink bg-white px-3 py-2 text-xs font-extrabold text-ink">
                    <input
                      type="checkbox"
                      checked={adminRegOpen}
                      onChange={(e) => setAdminRegOpen(e.target.checked)}
                      className="h-4 w-4 accent-luffy"
                    />
                    Open Registration
                  </label>
                  <button
                    type="submit"
                    disabled={isPending}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border-[3px] border-ink bg-sea px-4 py-2 text-xs font-extrabold text-white shadow-ink-sm transition hover:bg-ink"
                  >
                    <Check className="h-4 w-4" />
                    Save Settings
                  </button>
                </form>
              </div>
            )}

            {/* Quick Easy Registration + Roster */}
            <div className="grid gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:items-start">
              {/* Public Quick Registration Form */}
              <div className="rounded-2xl border-[3px] border-ink bg-paper p-5 shadow-ink-lg sm:p-6">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-10 w-10 items-center justify-center rounded-xl border-2 border-ink bg-sun shadow-[2px_2px_0_#1b1b1f]">
                    <UserPlus className="h-5 w-5 text-ink" />
                  </span>
                  <div>
                    <h2 className="font-display text-2xl tracking-wide text-ink">
                      Quick Entry
                    </h2>
                    <p className="text-xs font-bold text-ink/65">
                      No account needed — just enter your name!
                    </p>
                  </div>
                </div>

                {tournament.registration_open ? (
                  <form onSubmit={handleRegister} className="mt-5 space-y-4">
                    {/* Honeypot */}
                    <div className="hidden" aria-hidden="true">
                      <input
                        type="text"
                        tabIndex={-1}
                        autoComplete="off"
                        value={honeypot}
                        onChange={(e) => setHoneypot(e.target.value)}
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="player-name"
                        className="block text-xs font-extrabold uppercase tracking-wider text-wood"
                      >
                        Player Name *
                      </label>
                      <input
                        id="player-name"
                        type="text"
                        required
                        maxLength={40}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="e.g. Marco Cruz"
                        className="mt-1 w-full rounded-lg border-[3px] border-ink bg-white px-4 py-2.5 text-base font-bold text-ink outline-none placeholder:font-semibold placeholder:text-ink/35 focus:ring-4 focus:ring-sun/70"
                      />
                    </div>

                    <div>
                      <label
                        htmlFor="player-tag"
                        className="block text-xs font-extrabold uppercase tracking-wider text-wood"
                      >
                        Team / Nickname (Optional)
                      </label>
                      <input
                        id="player-tag"
                        type="text"
                        maxLength={40}
                        value={tag}
                        onChange={(e) => setTag(e.target.value)}
                        placeholder="e.g. East Blue"
                        className="mt-1 w-full rounded-lg border-[3px] border-ink bg-white px-4 py-2 text-sm font-bold text-ink outline-none placeholder:font-semibold placeholder:text-ink/35 focus:ring-4 focus:ring-sun/70"
                      />
                    </div>

                    <div>
                      <span className="block text-xs font-extrabold uppercase tracking-wider text-wood">
                        Pick a Pirate Icon
                      </span>
                      <div className="mt-2 grid grid-cols-6 gap-2">
                        {PIRATE_AVATARS.map((av) => (
                          <button
                            key={av.id}
                            type="button"
                            onClick={() => setAvatar(av.id)}
                            title={av.shortName}
                            className={`overflow-hidden rounded-lg border-2 border-ink p-0.5 transition ${
                              avatar === av.id
                                ? "-translate-y-0.5 bg-sun ring-2 ring-ink shadow-[2px_2px_0_#1b1b1f]"
                                : "bg-white opacity-75 hover:opacity-100"
                            }`}
                          >
                            <Image
                              src={av.iconSrc}
                              alt={av.shortName}
                              width={40}
                              height={40}
                              unoptimized
                              className="aspect-square w-full rounded object-cover"
                            />
                          </button>
                        ))}
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={isPending || schemaMissing}
                      className="btn-plank w-full !py-3 !text-lg disabled:opacity-60"
                    >
                      {isPending ? "Joining…" : "Join Tournament"}
                    </button>
                  </form>
                ) : (
                  <div className="mt-5 rounded-xl border-2 border-dashed border-ink/30 bg-white/70 p-5 text-center">
                    <p className="font-display text-lg text-ink">
                      Registration is closed
                    </p>
                    <p className="mt-1 text-xs font-bold text-ink/65">
                      Follow the live single-elimination bracket below!
                    </p>
                  </div>
                )}
              </div>

              {/* Registered Fighters Roster */}
              <div className="rounded-2xl border-[3px] border-ink bg-paper p-5 shadow-ink-lg sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display text-2xl tracking-wide text-ink">
                      Registered Players ({players.length})
                    </h2>
                    <p className="text-xs font-bold text-ink/65">
                      {isAdmin
                        ? "Click Edit or Trash on any player to update their entry."
                        : "Fighters seeded in order of sign-up."}
                    </p>
                  </div>
                </div>

                {players.length === 0 ? (
                  <div className="mt-5 rounded-xl border-2 border-dashed border-ink/25 bg-white/60 p-8 text-center">
                    <p className="font-display text-lg text-ink/65">
                      No fighters yet!
                    </p>
                    <p className="mt-1 text-xs font-bold text-ink/55">
                      Be the first pirate to enter using the quick form.
                    </p>
                  </div>
                ) : (
                  <ul className="mt-4 grid max-h-[400px] gap-2.5 overflow-y-auto pr-1 sm:grid-cols-2">
                    {players.map((player) => (
                      <li
                        key={player.id}
                        className="flex items-center justify-between gap-2 rounded-xl border-2 border-ink bg-white px-3 py-2 shadow-[2px_2px_0_#1b1b1f]"
                      >
                        <div className="flex min-w-0 items-center gap-2.5">
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-ink bg-sun text-xs font-black text-ink">
                            {player.seed}
                          </span>
                          <PlayerAvatarBadge avatarId={player.avatar} size={34} />
                          <div className="min-w-0">
                            <p className="truncate text-sm font-extrabold text-ink">
                              {player.name}
                            </p>
                            {player.tag && (
                              <p className="truncate text-xs font-semibold text-ink/60">
                                {player.tag}
                              </p>
                            )}
                          </div>
                        </div>

                        {isAdmin && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setEditingPlayer(player)}
                              title={`Edit ${player.name}`}
                              className="rounded-md p-1.5 text-ink/55 transition hover:bg-sun/50 hover:text-ink"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemovePlayer(player)}
                              disabled={isPending}
                              title={`Remove ${player.name}`}
                              className="rounded-md p-1.5 text-ink/50 transition hover:bg-luffy/15 hover:text-luffy"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Single Elimination Bracket Tree */}
            <div className="rounded-2xl border-[3px] border-ink bg-paper p-5 shadow-ink-lg sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-2xl tracking-wide text-ink sm:text-3xl">
                    Single Elimination Bracket
                  </h2>
                  <p className="text-xs font-bold text-ink/65 sm:text-sm">
                    {bracket
                      ? isAdmin
                        ? "Admin tip: click a player inside any match to crown them winner & advance!"
                        : "1 loss eliminates — winner advances toward the Grand Line Trophy."
                      : "Draw the bracket from Host Admin once players are ready (automatic BYEs handle odd player counts)."}
                  </p>
                </div>

                {bracket?.champion && (
                  <div className="inline-flex items-center gap-2 rounded-xl border-[3px] border-ink bg-sun px-4 py-2 shadow-ink-sm">
                    <Trophy className="h-5 w-5 text-luffy" />
                    <span className="font-display text-lg text-ink">
                      Champion: {bracket.champion.name}
                    </span>
                  </div>
                )}
              </div>

              {!bracket ? (
                <div className="mt-5 rounded-xl border-2 border-dashed border-ink/25 bg-white/60 p-10 text-center">
                  <Swords className="mx-auto h-9 w-9 text-wood/70" />
                  <p className="mt-2 font-display text-xl text-ink/75">
                    {players.length < 2
                      ? "Waiting for at least 2 players"
                      : `${players.length} fighters ready!`}
                  </p>
                  <p className="mt-1 text-xs font-bold text-ink/60">
                    {isAdmin
                      ? 'Click "Draw Bracket" or "Shuffle & Draw" in Captain Admin Controls above to start.'
                      : "The host will draw the single-elimination bracket once everyone joins."}
                  </p>
                </div>
              ) : (
                <div className="mt-6 overflow-x-auto pb-3">
                  <div className="flex min-w-max items-stretch gap-6">
                    {bracket.rounds.map((round, roundIndex) => (
                      <div
                        key={roundIndex}
                        className="flex w-60 flex-col justify-around gap-4"
                      >
                        <div className="rounded-lg border-2 border-ink bg-wood px-3 py-1.5 text-center font-display text-sm tracking-wider text-white shadow-[2px_2px_0_#1b1b1f]">
                          {getRoundLabel(roundIndex, bracket.rounds.length)}
                        </div>

                        <div className="flex flex-1 flex-col justify-around gap-4">
                          {round.map((match) => {
                            const canClickA = Boolean(
                              isAdmin && !match.isBye && match.playerA
                            );
                            const canClickB = Boolean(
                              isAdmin && !match.isBye && match.playerB
                            );
                            return (
                              <div
                                key={match.id}
                                className="overflow-hidden rounded-xl border-[3px] border-ink bg-white shadow-ink-sm"
                              >
                                <MatchSlotRow
                                  player={match.playerA}
                                  isWinner={
                                    Boolean(match.winnerId) &&
                                    match.winnerId === match.playerA?.id
                                  }
                                  isByeEmpty={
                                    match.isBye && !match.playerA
                                  }
                                  canSelect={canClickA}
                                  onSelect={() =>
                                    match.playerA &&
                                    handleSelectWinner(match, match.playerA.id)
                                  }
                                />
                                <div className="border-t-2 border-ink/20" />
                                <MatchSlotRow
                                  player={match.playerB}
                                  isWinner={
                                    Boolean(match.winnerId) &&
                                    match.winnerId === match.playerB?.id
                                  }
                                  isByeEmpty={
                                    match.isBye && !match.playerB
                                  }
                                  canSelect={canClickB}
                                  onSelect={() =>
                                    match.playerB &&
                                    handleSelectWinner(match, match.playerB.id)
                                  }
                                />
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}

                    {/* Champion Pedestal */}
                    <div className="flex w-56 flex-col justify-center gap-4">
                      <div className="rounded-lg border-2 border-ink bg-sun px-3 py-1.5 text-center font-display text-sm tracking-wider text-ink shadow-[2px_2px_0_#1b1b1f]">
                        Champion
                      </div>
                      <div className="flex flex-1 items-center">
                        <div className="w-full rounded-2xl border-[3px] border-ink bg-white p-5 text-center shadow-ink">
                          <Trophy
                            className={`mx-auto h-10 w-10 ${
                              bracket.champion ? "text-luffy" : "text-ink/25"
                            }`}
                          />
                          {bracket.champion ? (
                            <div className="mt-3 flex flex-col items-center gap-2">
                              <PlayerAvatarBadge
                                avatarId={bracket.champion.avatar}
                                size={56}
                              />
                              <p className="font-display text-xl text-ink">
                                {bracket.champion.name}
                              </p>
                              {bracket.champion.tag && (
                                <p className="text-xs font-bold text-ink/60">
                                  {bracket.champion.tag}
                                </p>
                              )}
                            </div>
                          ) : (
                            <p className="mt-2 text-xs font-bold text-ink/45">
                              Winner of Finals
                            </p>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />

      {showAdminModal && (
        <AdminLoginModal
          onClose={() => setShowAdminModal(false)}
          onSuccess={() => {
            setShowAdminModal(false);
            setIsAdmin(true);
          }}
        />
      )}

      {editingPlayer && (
        <EditPlayerModal
          player={editingPlayer}
          isPending={isPending}
          onClose={() => setEditingPlayer(null)}
          onSave={handleSaveEditedPlayer}
        />
      )}
    </div>
  );
}
