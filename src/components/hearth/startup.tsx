import { useMemo, useState } from "react";
import { ArrowRight, Camera, Plus, X } from "lucide-react";
import { dueQuestionIds } from "@/lib/study/due";
import { readImageAsDataUrl } from "@/lib/study/images";
import { useStudy } from "@/components/hearth/study-context";
import { Button, fieldClass } from "@/components/hearth/ui";

export function Startup() {
  const study = useStudy();
  const dueByProfile = useMemo(() => {
    const map = new Map<string, number>();
    for (const profile of study.settings.profiles) {
      map.set(profile.id, dueQuestionIds(study.attempts, study.decks, "all", profile.name).size);
    }
    return map;
  }, [study.settings.profiles, study.attempts, study.decks]);
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState<string | undefined>(undefined);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const showCreator = creating || (study.ready && study.settings.profiles.length === 0);

  async function handleAvatarPick(file: File) {
    setError(null);
    try {
      const dataUrl = await readImageAsDataUrl(file, { maxSize: 256, preserveTransparency: false });
      setAvatar(dataUrl);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not load that picture.");
    }
  }

  async function handleCreate() {
    const trimmed = name.trim();
    if (!trimmed) {
      setError("Enter a name to create your profile.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const created = await study.createProfile(trimmed, avatar);
      if (created) {
        setName("");
        setAvatar(undefined);
        setCreating(false);
        study.enterAs(created.id);
      }
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="flex min-h-dvh flex-col items-center justify-center bg-paper px-5 py-12 text-ink">
      <div className="flex w-full max-w-2xl flex-col gap-8">
        <header className="flex flex-col items-center gap-3 text-center">
          {study.settings.customLogo ? (
            <img
              src={study.settings.customLogo}
              alt="Hearth logo"
              className="size-16 rounded-2xl border border-line bg-sheet object-cover shadow-sm"
            />
          ) : null}
          <h1 className="font-serif text-5xl font-semibold tracking-tight text-ink md:text-6xl">
            Hearth
          </h1>
          <p className="max-w-md text-sm text-muted">
            {study.settings.profiles.length === 0
              ? "Create your local profile to track your own decks, due queues, and scores."
              : "Pick your profile to load your own due queue and score history."}
          </p>
        </header>

        {showCreator ? (
          <section className="mx-auto flex w-full max-w-md flex-col gap-5 rounded-2xl border border-line bg-sheet p-6">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-serif text-2xl font-semibold text-ink">
                {study.settings.profiles.length === 0 ? "Create your profile" : "New profile"}
              </h2>
              {study.settings.profiles.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setCreating(false);
                    setError(null);
                  }}
                  aria-label="Cancel"
                  className="inline-flex size-8 items-center justify-center rounded-lg text-muted hover:bg-paper hover:text-ink"
                >
                  <X className="size-4" aria-hidden="true" />
                </button>
              ) : null}
            </div>

            <div className="flex flex-col items-center gap-3">
              <label className="group relative flex size-24 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-line bg-paper text-muted transition-colors hover:border-accent">
                {avatar ? (
                  <img src={avatar} alt="Profile preview" className="size-full object-cover" />
                ) : (
                  <span className="flex flex-col items-center gap-1 text-xs">
                    <Camera className="size-5" aria-hidden="true" />
                    <span>Add photo</span>
                  </span>
                )}
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = "";
                    if (file) void handleAvatarPick(file);
                  }}
                />
              </label>
              {avatar ? (
                <button
                  type="button"
                  onClick={() => setAvatar(undefined)}
                  className="text-xs text-muted hover:text-ink"
                >
                  Remove photo
                </button>
              ) : (
                <span className="text-xs text-muted">Optional — stored locally on this PC</span>
              )}
            </div>

            <label className="flex flex-col gap-1.5">
              <span className="text-sm font-medium text-ink">Profile name</span>
              <input
                className={fieldClass}
                value={name}
                maxLength={32}
                placeholder="Your name"
                onChange={(event) => setName(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void handleCreate();
                  }
                }}
              />
            </label>

            {error ? <p className="text-xs text-bad">{error}</p> : null}

            <Button disabled={saving || !name.trim()} onClick={() => void handleCreate()}>
              {saving ? "Creating…" : "Create & open desk"}
            </Button>
          </section>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2">
            {study.settings.profiles.map((profile) => {
              const initial = profile.name.trim().charAt(0).toUpperCase() || "?";
              const rounds = study.attempts.filter((a) => a.seat === profile.name).length;
              const due = dueByProfile.get(profile.id) ?? 0;
              return (
                <button
                  key={profile.id}
                  type="button"
                  onClick={() => study.enterAs(profile.id)}
                  className="group flex flex-col gap-5 rounded-2xl border border-line bg-sheet p-6 text-left transition-colors duration-150 hover:border-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                >
                  <div className="flex items-center justify-between gap-3">
                    {profile.avatar ? (
                      <img
                        src={profile.avatar}
                        alt={profile.name}
                        className="size-14 rounded-full border border-line object-cover"
                      />
                    ) : (
                      <span className="flex size-14 items-center justify-center rounded-full bg-cover font-serif text-xl font-semibold text-[var(--color-cover-text)] transition-colors duration-150 group-hover:bg-accent group-hover:text-accent-ink">
                        {initial}
                      </span>
                    )}
                    <ArrowRight
                      className="size-5 text-muted transition-transform duration-150 group-hover:translate-x-1 group-hover:text-accent"
                      aria-hidden="true"
                    />
                  </div>
                  <div>
                    <p className="font-serif text-2xl font-semibold text-ink">{profile.name}</p>
                    <p className="mt-1 text-sm tabular-nums text-muted">
                      {study.ready
                        ? rounds === 0
                          ? `${study.decks.length} deck${study.decks.length === 1 ? "" : "s"} ready`
                          : `${rounds} round${rounds === 1 ? "" : "s"}${due > 0 ? ` · ${due} due` : " · caught up"}`
                        : "Opening desk…"}
                    </p>
                  </div>
                </button>
              );
            })}

            <button
              type="button"
              onClick={() => {
                setName("");
                setAvatar(undefined);
                setError(null);
                setCreating(true);
              }}
              className="flex min-h-36 flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line bg-sheet/60 p-6 text-muted transition-colors hover:border-accent hover:text-ink"
            >
              <Plus className="size-6" aria-hidden="true" />
              <span className="text-sm font-medium">Add profile</span>
            </button>
          </div>
        )}

        <p className="text-center text-xs text-muted">
          100% local · no server · edit profiles, logo, fonts, or colors anytime in Settings
        </p>
      </div>
    </div>
  );
}
