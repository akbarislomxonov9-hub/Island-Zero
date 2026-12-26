import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Globe,
  Link2,
  Lock,
  LogOut,
  Plus,
  Search,
  Shield,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { mpClient } from '../../game/multiplayer/mpClient';
import { useGameStore } from '../../stores/gameStore';
import { useMpStore } from '../../stores/mpStore';

type Tab = 'join' | 'create' | 'friends' | 'profile';

interface MultiplayerModalProps {
  initialInviteCode?: string | null;
  onConsumeInvite?: () => void;
  onEnterWorld: () => void;
  onClose: () => void;
}

const AVATAR_COLORS = ['#34b5c9', '#f4b942', '#e06c4d', '#49a870', '#8f7cf5', '#e86f99'];

export function MultiplayerModal({
  initialInviteCode,
  onConsumeInvite,
  onEnterWorld,
  onClose,
}: MultiplayerModalProps) {
  const { settings, customization, setCustomization } = useGameStore();
  const isUz = settings.language === 'uz';
  const {
    profile,
    status,
    publicWorlds,
    activeWorld,
    isLobbyOpen,
    friends,
    incomingRequests,
    outgoingRequests,
    searchResults,
    lastError,
    setLastError,
  } = useMpStore();

  const [tab, setTab] = useState<Tab>('join');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  // Create World form
  const [worldName, setWorldName] = useState(isUz ? 'Bizning Orol' : 'Our Island');
  const [worldDesc, setWorldDesc] = useState(
    isUz ? 'Do‘stlar bilan omon qolish va qurilish' : 'Co-op survival & building'
  );
  const [isPublic, setIsPublic] = useState(true);
  const [allowFriends, setAllowFriends] = useState(true);
  const [maxPlayers, setMaxPlayers] = useState(6);
  const [createPassword, setCreatePassword] = useState('');

  // Join World form
  const [joinCode, setJoinCode] = useState('');
  const [joinPassword, setJoinPassword] = useState('');

  // Friends search
  const [friendQuery, setFriendQuery] = useState('');

  // Profile form
  const [usernameInput, setUsernameInput] = useState(profile?.username || customization.name || 'Sardor');
  const [avatarColor, setAvatarColor] = useState(profile?.avatarColor || '#34b5c9');
  const [allowInvites, setAllowInvites] = useState(profile?.allowInvites ?? true);
  const [allowInteractions, setAllowInteractions] = useState(profile?.allowInteractions ?? true);

  useEffect(() => {
    setLastError(null);
    mpClient.fetchPublicWorlds();
    mpClient.ensureSession().then((ok) => {
      if (ok) mpClient.refreshFriends();
    });
  }, [setLastError]);

  useEffect(() => {
    if (profile) {
      setUsernameInput(profile.username);
      setAvatarColor(profile.avatarColor || '#34b5c9');
      setAllowInvites(profile.allowInvites);
      setAllowInteractions(profile.allowInteractions);
    }
  }, [profile]);

  useEffect(() => {
    if (initialInviteCode) {
      setTab('join');
      setJoinCode(initialInviteCode.toUpperCase());
      onConsumeInvite?.();
    }
  }, [initialInviteCode, onConsumeInvite]);

  const handleCopyInvite = async (code: string) => {
    const link = `${window.location.origin}/join/${code}`;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Fallback if clipboard unavailable
      setJoinCode(code);
    }
  };

  const handleCreateWorld = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!worldName.trim()) return;
    setBusy(true);
    setLastError(null);
    const created = await mpClient.createWorld({
      name: worldName.trim(),
      description: worldDesc.trim(),
      isPublic,
      allowFriends,
      maxPlayers,
      password: createPassword.trim() || undefined,
    });
    if (created) {
      await mpClient.joinWorld(created.worldId, createPassword.trim() || undefined);
    }
    setBusy(false);
  };

  const handleJoinByCode = async (codeOrId: string, pw?: string) => {
    const trimmed = codeOrId.trim();
    if (!trimmed) return;
    setBusy(true);
    setLastError(null);
    await mpClient.joinWorld(trimmed, pw?.trim() || undefined);
    setBusy(false);
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = usernameInput.trim() || 'Sardor';
    setBusy(true);
    setLastError(null);
    setCustomization({ name: clean });
    const ok = await mpClient.ensureSession(
      { ...customization, name: clean },
      clean
    );
    if (ok) {
      const current = useMpStore.getState().profile;
      if (current) {
        useMpStore.getState().setProfile({
          ...current,
          avatarColor,
          allowInvites,
          allowInteractions,
        });
      }
      useGameStore.getState().pushToast(isUz ? 'Profil saqlandi' : 'Profile saved', 'success');
    }
    setBusy(false);
  };

  const statusColor =
    status === 'connected'
      ? 'bg-emerald-400'
      : status === 'reconnecting' || status === 'connecting'
        ? 'bg-amber-400'
        : 'bg-rose-400';

  const statusLabel =
    status === 'connected'
      ? isUz
        ? 'Ulangan'
        : 'Connected'
      : status === 'reconnecting'
        ? isUz
          ? 'Qayta ulanmoqda'
          : 'Reconnecting'
        : status === 'connecting'
          ? isUz
            ? 'Ulanmoqda'
            : 'Connecting'
          : isUz
            ? 'Uzilgan'
            : 'Offline';

  // World Lobby view when a world is selected
  if (activeWorld && isLobbyOpen) {
    const inviteLink = `${window.location.origin}/join/${activeWorld.inviteCode}`;
    return (
      <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
        <div className="w-full max-w-2xl rounded-2xl border border-white/15 bg-[#091824] p-6 text-white shadow-2xl">
          <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-semibold text-[#f4b942]">
                <Globe className="h-3.5 w-3.5" />
                {activeWorld.isPublic
                  ? isUz
                    ? 'OCHIQ DUNYO'
                    : 'PUBLIC WORLD'
                  : isUz
                    ? 'MAXFIY DUNYO'
                    : 'PRIVATE WORLD'}
                <span className="text-white/40">·</span>
                <span className="font-mono text-white/75">{activeWorld.worldId}</span>
              </div>
              <h2 className="mt-1 font-display text-2xl font-bold">{activeWorld.name}</h2>
              {activeWorld.description && (
                <p className="mt-0.5 text-xs text-white/70">{activeWorld.description}</p>
              )}
            </div>
            <button
              onClick={() => {
                mpClient.leaveWorld();
              }}
              className="rounded-lg p-1.5 text-white/65 hover:bg-white/10 hover:text-white cursor-pointer"
              aria-label={isUz ? 'Yopish' : 'Close'}
            >
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {/* Invite & World Info */}
            <div className="space-y-3 rounded-xl border border-white/10 bg-[#0d2233] p-4">
              <div className="flex items-center justify-between text-xs text-white/75">
                <span>{isUz ? 'Egasi' : 'Owner'}</span>
                <span className="font-semibold text-[#f4b942]">{activeWorld.ownerName}</span>
              </div>
              <div className="flex items-center justify-between text-xs text-white/75">
                <span>{isUz ? 'O‘yinchilar' : 'Players'}</span>
                <span className="font-semibold text-white">
                  {activeWorld.players.length} / {activeWorld.maxPlayers}
                </span>
              </div>
              <div className="border-t border-white/10 pt-3">
                <div className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-white/70">
                  <Link2 className="h-3.5 w-3.5 text-[#34b5c9]" />
                  {isUz ? 'Taklif havolasi' : 'Invite Link'}
                </div>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={inviteLink}
                    className="w-full rounded-lg border border-white/15 bg-[#081520] px-2.5 py-1.5 font-mono text-[11px] text-white/90"
                  />
                  <button
                    onClick={() => handleCopyInvite(activeWorld.inviteCode)}
                    className="flex items-center gap-1 rounded-lg bg-[#34b5c9]/20 px-2.5 py-1.5 text-xs font-semibold text-[#7ae6f5] hover:bg-[#34b5c9]/30 cursor-pointer shrink-0"
                  >
                    {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                    {copied ? (isUz ? 'Nusxa' : 'Copied') : activeWorld.inviteCode}
                  </button>
                </div>
              </div>

              <div className="border-t border-white/10 pt-3">
                <div className="mb-2 text-xs font-medium text-white/70">
                  {isUz ? 'Hamkorlik topshiriqlari' : 'Co-op Quests'}
                </div>
                <div className="space-y-1.5">
                  {activeWorld.coopQuests.slice(0, 3).map((q) => (
                    <div key={q.id} className="flex items-center justify-between text-[11px]">
                      <span className="text-white/85">{isUz ? q.titleUz : q.titleEn}</span>
                      <span className={q.completed ? 'text-emerald-400 font-semibold' : 'text-[#f4b942]'}>
                        {q.progress}/{q.target}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Players in Lobby */}
            <div className="flex flex-col rounded-xl border border-white/10 bg-[#0d2233] p-4">
              <div className="mb-2.5 flex items-center gap-2 text-xs font-semibold text-white/80">
                <Users className="h-4 w-4 text-[#34b5c9]" />
                {isUz ? 'Xonadagi o‘yinchilar' : 'Players in Lobby'}
              </div>
              <div className="flex-1 space-y-2 overflow-y-auto max-h-48 pr-1">
                {activeWorld.players.map((p) => (
                  <div
                    key={p.playerId}
                    className="flex items-center justify-between rounded-lg border border-white/10 bg-[#081520] px-3 py-2"
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: p.appearance?.outfitColor || '#34b5c9' }}
                      />
                      <span className="text-sm font-medium">{p.username}</span>
                    </div>
                    <span
                      className={`rounded px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                        p.role === 'owner'
                          ? 'bg-[#f4b942]/20 text-[#f4b942]'
                          : p.role === 'moderator'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-white/10 text-white/65'
                      }`}
                    >
                      {p.role === 'owner'
                        ? isUz
                          ? 'Egasi'
                          : 'Owner'
                        : p.role === 'moderator'
                          ? isUz
                            ? 'Mod'
                            : 'Mod'
                          : isUz
                            ? 'A‘zo'
                            : 'Member'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {lastError && (
            <div className="mt-3 rounded-lg border border-rose-500/35 bg-rose-500/15 px-3 py-2 text-xs text-rose-200">
              {lastError}
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-3">
            <button
              onClick={() => mpClient.leaveWorld()}
              className="flex items-center gap-1.5 rounded-xl border border-white/15 px-4 py-2.5 text-xs font-semibold text-white/80 hover:bg-white/10 cursor-pointer"
            >
              <LogOut className="h-4 w-4" />
              {isUz ? 'Chiqish' : 'Leave'}
            </button>
            <button
              onClick={onEnterWorld}
              className="flex items-center gap-2 rounded-xl bg-[#f4b942] px-6 py-2.5 text-sm font-bold text-[#091824] hover:bg-[#ffc95c] cursor-pointer"
            >
              {isUz ? 'Dunyoga kirish' : 'Enter World'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto absolute inset-0 z-40 flex items-center justify-center bg-black/55 p-4">
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col rounded-2xl border border-white/15 bg-[#091824] text-white shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
          <div className="flex items-center gap-3">
            <Users className="h-6 w-6 text-[#f4b942]" />
            <div>
              <h2 className="font-display text-xl font-bold leading-tight">
                {isUz ? 'MULTIPLAYER' : 'MULTIPLAYER'}
              </h2>
              <div className="flex items-center gap-2 text-[11px] text-white/65">
                <span className={`h-2 w-2 rounded-full ${statusColor}`} />
                <span>{statusLabel}</span>
                {profile && (
                  <>
                    <span>·</span>
                    <span className="text-[#f4b942] font-medium">{profile.username}</span>
                  </>
                )}
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/65 hover:bg-white/10 hover:text-white cursor-pointer"
            aria-label={isUz ? 'Yopish' : 'Close'}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Tabs */}
        <div className="grid grid-cols-4 border-b border-white/10 bg-[#0b1d2b] px-4 pt-2">
          {(
            [
              { id: 'join', label: isUz ? 'Qo‘shilish' : 'Join World' },
              { id: 'create', label: isUz ? 'Dunyo yaratish' : 'Create World' },
              {
                id: 'friends',
                label: `${isUz ? 'Do‘stlar' : 'Friends'}${incomingRequests.length ? ` (${incomingRequests.length})` : ''}`,
              },
              { id: 'profile', label: isUz ? 'Profil' : 'Profile' },
            ] as { id: Tab; label: string }[]
          ).map((item) => (
            <button
              key={item.id}
              onClick={() => {
                setTab(item.id);
                setLastError(null);
                if (item.id === 'join') mpClient.fetchPublicWorlds();
                if (item.id === 'friends') mpClient.refreshFriends();
              }}
              className={`border-b-2 px-3 py-2.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                tab === item.id
                  ? 'border-[#f4b942] text-[#f4b942]'
                  : 'border-transparent text-white/65 hover:text-white'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6">
          {lastError && (
            <div className="mb-4 rounded-xl border border-rose-500/35 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-200">
              {lastError}
            </div>
          )}

          {/* JOIN TAB */}
          {tab === 'join' && (
            <div className="space-y-5">
              <div className="rounded-xl border border-white/10 bg-[#0d2233] p-4">
                <div className="mb-2.5 text-xs font-semibold text-white/80">
                  {isUz ? 'World ID yoki Taklif kodi bilan kirish' : 'Join by World ID or Invite Code'}
                </div>
                <div className="grid gap-2.5 sm:grid-cols-[1fr_160px_auto]">
                  <input
                    value={joinCode}
                    onChange={(e) => setJoinCode(e.target.value)}
                    placeholder={isUz ? 'Masalan: IZ-ABCD yoki kod' : 'e.g. IZ-ABCD or code'}
                    className="rounded-lg border border-white/15 bg-[#081520] px-3 py-2 text-sm text-white outline-none focus:border-[#f4b942]"
                  />
                  <input
                    type="password"
                    value={joinPassword}
                    onChange={(e) => setJoinPassword(e.target.value)}
                    placeholder={isUz ? 'Parol (ixtiyoriy)' : 'Password (optional)'}
                    className="rounded-lg border border-white/15 bg-[#081520] px-3 py-2 text-sm text-white outline-none focus:border-[#f4b942]"
                  />
                  <button
                    disabled={busy || !joinCode.trim()}
                    onClick={() => handleJoinByCode(joinCode, joinPassword)}
                    className="rounded-lg bg-[#f4b942] px-5 py-2 text-sm font-bold text-[#091824] hover:bg-[#ffc95c] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    {isUz ? 'Kirish' : 'Join'}
                  </button>
                </div>
              </div>

              <div>
                <div className="mb-2.5 flex items-center justify-between">
                  <span className="text-xs font-semibold text-white/80">
                    {isUz ? 'Ochiq dunyolar' : 'Public Worlds'}
                  </span>
                  <button
                    onClick={() => mpClient.fetchPublicWorlds()}
                    className="text-xs text-[#34b5c9] hover:underline cursor-pointer"
                  >
                    {isUz ? 'Yangilash' : 'Refresh'}
                  </button>
                </div>
                {publicWorlds.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-[#0d2233]/60 px-4 py-8 text-center text-xs text-white/55">
                    {isUz
                      ? 'Hozircha ochiq dunyo yo‘q. Yangi dunyo yarating!'
                      : 'No public worlds yet. Create one!'}
                  </div>
                ) : (
                  <div className="space-y-2">
                    {publicWorlds.map((w) => (
                      <div
                        key={w.worldId}
                        className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0d2233] px-4 py-3"
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="truncate font-semibold text-white">{w.name}</span>
                            {w.hasPassword && <Lock className="h-3.5 w-3.5 text-[#f4b942]" />}
                            <span className="font-mono text-[10px] text-white/50">{w.worldId}</span>
                          </div>
                          <div className="mt-0.5 text-xs text-white/65">
                            {isUz ? 'Egasi' : 'Owner'}: {w.ownerName}
                            {w.description ? ` · ${w.description}` : ''}
                          </div>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          <span className="text-xs font-medium text-[#7ae6f5]">
                            {w.onlineCount}/{w.maxPlayers}
                          </span>
                          <button
                            disabled={busy}
                            onClick={() => handleJoinByCode(w.worldId, joinPassword)}
                            className="rounded-lg bg-[#34b5c9] px-3.5 py-1.5 text-xs font-bold text-[#081520] hover:bg-[#52cee0] disabled:opacity-50 cursor-pointer"
                          >
                            {isUz ? 'Qo‘shilish' : 'Join'}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {friends.some((f) => f.currentWorldId) && (
                <div>
                  <div className="mb-2 text-xs font-semibold text-white/80">
                    {isUz ? 'Do‘stlar dunyosiga kirish' : 'Join Friends'}
                  </div>
                  <div className="space-y-2">
                    {friends
                      .filter((f) => f.currentWorldId)
                      .map((f) => (
                        <div
                          key={f.playerId}
                          className="flex items-center justify-between rounded-xl border border-emerald-500/25 bg-emerald-500/10 px-4 py-2.5"
                        >
                          <span className="text-sm font-medium">{f.username}</span>
                          <button
                            disabled={busy}
                            onClick={() => handleJoinByCode(f.currentWorldId!)}
                            className="rounded-lg bg-emerald-400 px-3 py-1 text-xs font-bold text-[#081520] cursor-pointer"
                          >
                            {isUz ? 'Qo‘shilish' : 'Join'}
                          </button>
                        </div>
                      ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* CREATE TAB */}
          {tab === 'create' && (
            <form onSubmit={handleCreateWorld} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-white/75">
                    {isUz ? 'Dunyo nomi' : 'World Name'}
                  </label>
                  <input
                    required
                    maxLength={32}
                    value={worldName}
                    onChange={(e) => setWorldName(e.target.value)}
                    className="w-full rounded-lg border border-white/15 bg-[#0d2233] px-3 py-2 text-sm text-white outline-none focus:border-[#f4b942]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-white/75">
                    {isUz ? 'Maksimal o‘yinchilar' : 'Max Players'}
                  </label>
                  <select
                    value={maxPlayers}
                    onChange={(e) => setMaxPlayers(Number(e.target.value))}
                    className="w-full rounded-lg border border-white/15 bg-[#0d2233] px-3 py-2 text-sm text-white outline-none focus:border-[#f4b942]"
                  >
                    {[2, 4, 6, 8, 12, 16].map((n) => (
                      <option key={n} value={n}>
                        {n} {isUz ? 'o‘yinchi' : 'players'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-white/75">
                  {isUz ? 'Dunyo tavsifi' : 'Description'}
                </label>
                <input
                  maxLength={120}
                  value={worldDesc}
                  onChange={(e) => setWorldDesc(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0d2233] px-3 py-2 text-sm text-white outline-none focus:border-[#f4b942]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => setIsPublic(true)}
                  className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-left text-xs transition cursor-pointer ${
                    isPublic
                      ? 'border-[#f4b942] bg-[#f4b942]/15 text-white'
                      : 'border-white/10 bg-[#0d2233] text-white/70'
                  }`}
                >
                  <Globe className="h-4 w-4 text-[#f4b942]" />
                  <div>
                    <div className="font-semibold">{isUz ? 'Public (Ochiq)' : 'Public'}</div>
                    <div className="text-[11px] text-white/60">
                      {isUz ? 'Barchaga ko‘rinadi' : 'Visible to everyone'}
                    </div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setIsPublic(false)}
                  className={`flex items-center gap-2.5 rounded-xl border px-4 py-3 text-left text-xs transition cursor-pointer ${
                    !isPublic
                      ? 'border-[#f4b942] bg-[#f4b942]/15 text-white'
                      : 'border-white/10 bg-[#0d2233] text-white/70'
                  }`}
                >
                  <Lock className="h-4 w-4 text-[#f4b942]" />
                  <div>
                    <div className="font-semibold">{isUz ? 'Private (Maxfiy)' : 'Private'}</div>
                    <div className="text-[11px] text-white/60">
                      {isUz ? 'Faqat kod orqali' : 'Invite code only'}
                    </div>
                  </div>
                </button>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 items-center">
                <label className="flex items-center gap-2.5 text-xs text-white/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowFriends}
                    onChange={(e) => setAllowFriends(e.target.checked)}
                    className="h-4 w-4 accent-[#f4b942]"
                  />
                  {isUz ? 'Do‘stlarga ruxsat berish' : 'Allow Friends'}
                </label>
                <div>
                  <input
                    type="password"
                    value={createPassword}
                    onChange={(e) => setCreatePassword(e.target.value)}
                    placeholder={isUz ? 'Dunyo paroli (ixtiyoriy)' : 'World Password (optional)'}
                    className="w-full rounded-lg border border-white/15 bg-[#0d2233] px-3 py-2 text-sm text-white outline-none focus:border-[#f4b942]"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#f4b942] py-3 text-sm font-bold text-[#091824] hover:bg-[#ffc95c] disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                {isUz ? 'Dunyo yaratish va kirish' : 'Create & Open Lobby'}
              </button>
            </form>
          )}

          {/* FRIENDS TAB */}
          {tab === 'friends' && (
            <div className="space-y-5">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-2.5 h-4 w-4 text-white/45" />
                  <input
                    value={friendQuery}
                    onChange={(e) => {
                      setFriendQuery(e.target.value);
                      mpClient.searchPlayers(e.target.value);
                    }}
                    placeholder={isUz ? 'O‘yinchi ismini qidiring...' : 'Search username...'}
                    className="w-full rounded-lg border border-white/15 bg-[#0d2233] py-2 pl-9 pr-3 text-sm text-white outline-none focus:border-[#f4b942]"
                  />
                </div>
              </div>

              {searchResults.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-white/70">
                    {isUz ? 'Qidiruv natijalari' : 'Search Results'}
                  </div>
                  {searchResults.map((r) => (
                    <div
                      key={r.playerId}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0d2233] px-4 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className="h-3 w-3 rounded-full"
                          style={{ backgroundColor: r.avatarColor || '#34b5c9' }}
                        />
                        <span className="text-sm font-medium">{r.username}</span>
                        <span className="text-[11px] text-white/50">Lv.{r.level}</span>
                      </div>
                      <button
                        onClick={async () => {
                          const ok = await mpClient.sendFriendRequest(r.playerId);
                          useGameStore
                            .getState()
                            .pushToast(
                              ok
                                ? isUz
                                  ? 'Do‘stlik so‘rovi yuborildi'
                                  : 'Request sent'
                                : isUz
                                  ? 'So‘rov yuborilmadi'
                                  : 'Could not send',
                              ok ? 'success' : 'warning'
                            );
                          mpClient.refreshFriends();
                        }}
                        className="flex items-center gap-1 rounded-lg bg-[#34b5c9]/20 px-3 py-1.5 text-xs font-semibold text-[#7ae6f5] hover:bg-[#34b5c9]/30 cursor-pointer"
                      >
                        <UserPlus className="h-3.5 w-3.5" />
                        {isUz ? 'Qo‘shish' : 'Add'}
                      </button>
                    </div>
                  ))}
                </div>
              )}

              {incomingRequests.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-[#f4b942]">
                    {isUz ? 'Kiruvchi so‘rovlar' : 'Incoming Requests'}
                  </div>
                  {incomingRequests.map((req) => (
                    <div
                      key={req.id}
                      className="flex items-center justify-between rounded-xl border border-[#f4b942]/30 bg-[#f4b942]/10 px-4 py-2.5"
                    >
                      <span className="text-sm font-medium">{req.fromName}</span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => mpClient.respondFriendRequest(req.id, true)}
                          className="rounded-lg bg-emerald-500 px-3 py-1 text-xs font-bold text-[#081520] cursor-pointer"
                        >
                          {isUz ? 'Qabul qilish' : 'Accept'}
                        </button>
                        <button
                          onClick={() => mpClient.respondFriendRequest(req.id, false)}
                          className="rounded-lg border border-white/20 px-3 py-1 text-xs text-white/80 hover:bg-white/10 cursor-pointer"
                        >
                          {isUz ? 'Rad etish' : 'Decline'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <div className="space-y-2">
                <div className="text-xs font-semibold text-white/75">
                  {isUz ? 'Do‘stlar ro‘yxati' : 'Friends List'} ({friends.length})
                </div>
                {friends.length === 0 ? (
                  <div className="rounded-xl border border-white/10 bg-[#0d2233]/60 px-4 py-6 text-center text-xs text-white/55">
                    {isUz ? 'Hozircha do‘stlar yo‘q.' : 'No friends added yet.'}
                  </div>
                ) : (
                  friends.map((f) => (
                    <div
                      key={f.playerId}
                      className="flex items-center justify-between rounded-xl border border-white/10 bg-[#0d2233] px-4 py-2.5"
                    >
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`h-2.5 w-2.5 rounded-full ${f.online ? 'bg-emerald-400' : 'bg-white/25'}`}
                        />
                        <span className="text-sm font-medium">{f.username}</span>
                        <span className="text-[11px] text-white/50">
                          {f.online ? (isUz ? 'Onlayn' : 'Online') : isUz ? 'Oflayn' : 'Offline'}
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {activeWorld && f.online && (
                          <button
                            onClick={() => mpClient.inviteFriendToWorld(f.playerId)}
                            className="rounded-lg bg-[#f4b942]/20 px-2.5 py-1 text-xs font-semibold text-[#f4b942] hover:bg-[#f4b942]/30 cursor-pointer"
                          >
                            {isUz ? 'Taklif' : 'Invite'}
                          </button>
                        )}
                        {f.currentWorldId && (
                          <button
                            onClick={() => handleJoinByCode(f.currentWorldId!)}
                            className="rounded-lg bg-emerald-500/20 px-2.5 py-1 text-xs font-semibold text-emerald-300 cursor-pointer"
                          >
                            {isUz ? 'Kirish' : 'Join'}
                          </button>
                        )}
                        <button
                          onClick={() => mpClient.removeFriend(f.playerId)}
                          className="rounded-lg px-2 py-1 text-xs text-rose-300 hover:bg-rose-500/15 cursor-pointer"
                        >
                          {isUz ? 'O‘chirish' : 'Remove'}
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>

              {outgoingRequests.length > 0 && (
                <div className="text-[11px] text-white/55">
                  {isUz ? 'Yuborilgan so‘rovlar' : 'Pending outgoing'}: {outgoingRequests.length}
                </div>
              )}
            </div>
          )}

          {/* PROFILE TAB */}
          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="flex items-center gap-4 rounded-xl border border-white/10 bg-[#0d2233] p-4">
                <div
                  className="flex h-14 w-14 items-center justify-center rounded-2xl text-xl font-bold text-[#081520]"
                  style={{ backgroundColor: avatarColor }}
                >
                  {(usernameInput[0] || 'S').toUpperCase()}
                </div>
                <div>
                  <div className="font-display text-lg font-bold">{usernameInput || 'Sardor'}</div>
                  <div className="text-xs text-white/60">
                    Lv.{profile?.level || 1} · {profile?.achievements?.length || 0}{' '}
                    {isUz ? 'yutuq' : 'achievements'}
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-white/75">
                  {isUz ? 'Foydalanuvchi nomi (yagona)' : 'Unique Username'}
                </label>
                <input
                  required
                  minLength={2}
                  maxLength={20}
                  value={usernameInput}
                  onChange={(e) => setUsernameInput(e.target.value)}
                  className="w-full rounded-lg border border-white/15 bg-[#0d2233] px-3 py-2 text-sm text-white outline-none focus:border-[#f4b942]"
                />
              </div>

              <div>
                <span className="mb-1.5 block text-xs font-medium text-white/75">
                  {isUz ? 'Avatar rangi' : 'Avatar Color'}
                </span>
                <div className="flex gap-2.5">
                  {AVATAR_COLORS.map((col) => (
                    <button
                      type="button"
                      key={col}
                      onClick={() => setAvatarColor(col)}
                      className={`h-8 w-8 rounded-full border-2 cursor-pointer ${
                        avatarColor === col ? 'border-white scale-110' : 'border-transparent'
                      }`}
                      style={{ backgroundColor: col }}
                    />
                  ))}
                </div>
              </div>

              <div className="space-y-2 rounded-xl border border-white/10 bg-[#0d2233] p-4">
                <div className="mb-1 flex items-center gap-2 text-xs font-semibold text-white/80">
                  <Shield className="h-4 w-4 text-[#34b5c9]" />
                  {isUz ? 'Maxfiylik sozlamalari' : 'Privacy Settings'}
                </div>
                <label className="flex items-center gap-2.5 text-xs text-white/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowInvites}
                    onChange={(e) => setAllowInvites(e.target.checked)}
                    className="h-4 w-4 accent-[#f4b942]"
                  />
                  {isUz ? 'Dunyo takliflarini qabul qilish' : 'Allow world invites'}
                </label>
                <label className="flex items-center gap-2.5 text-xs text-white/85 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowInteractions}
                    onChange={(e) => setAllowInteractions(e.target.checked)}
                    className="h-4 w-4 accent-[#f4b942]"
                  />
                  {isUz ? 'Savdo va o‘zaro ta’sirga ruxsat' : 'Allow trades & interactions'}
                </label>
              </div>

              <button
                type="submit"
                disabled={busy}
                className="flex items-center gap-2 rounded-xl bg-[#f4b942] px-6 py-2.5 text-sm font-bold text-[#091824] hover:bg-[#ffc95c] disabled:opacity-50 cursor-pointer"
              >
                <UserCheck className="h-4 w-4" />
                {isUz ? 'Profilni saqlash' : 'Save Profile'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
