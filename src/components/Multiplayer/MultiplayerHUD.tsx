import { useState } from 'react';
import {
  ArrowLeftRight,
  Ban,
  Box,
  Check,
  Copy,
  Flag,
  LogOut,
  MessageSquare,
  Send,
  Shield,
  Smile,
  Trash2,
  Trophy,
  UserMinus,
  Users,
  X,
} from 'lucide-react';
import { ITEMS } from '../../game/data';
import { mpClient } from '../../game/multiplayer/mpClient';
import type { ChatChannel, EmoteType, WorldPermissions } from '../../game/multiplayer/mpTypes';
import type { InventorySlot, ItemId } from '../../game/types';
import { useGameStore } from '../../stores/gameStore';
import { useMpStore } from '../../stores/mpStore';

interface MultiplayerHUDProps {
  onLeaveWorld: () => void;
}

type SidePanel = 'none' | 'storage' | 'coop' | 'admin';

const EMOTES: { id: EmoteType; labelUz: string; labelEn: string }[] = [
  { id: 'wave', labelUz: 'Salom', labelEn: 'Wave' },
  { id: 'greet', labelUz: 'Hurmat', labelEn: 'Greet' },
  { id: 'sit', labelUz: 'O‘tirish', labelEn: 'Sit' },
  { id: 'dance', labelUz: 'Raqs', labelEn: 'Dance' },
  { id: 'point', labelUz: 'Ko‘rsatish', labelEn: 'Point' },
];

export function MultiplayerHUD({ onLeaveWorld }: MultiplayerHUDProps) {
  const { settings, inventory } = useGameStore();
  const isUz = settings.language === 'uz';
  const lang = settings.language;

  const {
    profile,
    status,
    pingMs,
    activeWorld,
    remotePlayers,
    coopQuests,
    sharedStorage,
    chatMessages,
    chatOpen,
    setChatOpen,
    activeTrade,
    pendingInvite,
    setPendingInvite,
  } = useMpStore();

  const [sidePanel, setSidePanel] = useState<SidePanel>('none');
  const [emotesOpen, setEmotesOpen] = useState(false);

  // Chat state
  const [channel, setChannel] = useState<ChatChannel>('world');
  const [chatInput, setChatInput] = useState('');
  const [privateTargetId, setPrivateTargetId] = useState<string>('');

  // Admin state
  const [adminName, setAdminName] = useState(activeWorld?.name || '');
  const [adminCopied, setAdminCopied] = useState(false);

  // Trade local offer staging
  const [tradeOfferQty, setTradeOfferQty] = useState(1);

  if (!activeWorld) return null;

  const remoteList = Object.values(remotePlayers).filter((p) => p.playerId !== profile?.playerId);
  const totalOnline = remoteList.length + 1;
  const isOwner = profile?.playerId === activeWorld.ownerId;
  const isMod = isOwner || (profile ? activeWorld.moderators?.includes(profile.playerId) : false);

  const statusColor =
    status === 'connected'
      ? 'bg-emerald-400'
      : status === 'reconnecting' || status === 'connecting'
        ? 'bg-amber-400'
        : 'bg-rose-400';

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatInput.trim();
    if (!text) return;
    mpClient.sendChat(channel, text, channel === 'private' ? privateTargetId || undefined : undefined);
    setChatInput('');
  };

  const visibleMessages = chatMessages.filter((m) => {
    if (channel === 'global') return m.channel === 'global';
    if (channel === 'world') return m.channel === 'world' || m.channel === 'nearby';
    if (channel === 'nearby') return m.channel === 'nearby';
    return m.channel === 'private';
  });

  const togglePermission = (key: keyof WorldPermissions) => {
    const next: WorldPermissions = {
      ...activeWorld.permissions,
      [key]: !activeWorld.permissions[key],
    };
    mpClient.updateWorldSettings(activeWorld.worldId, { permissions: next });
  };

  const addTradeOfferItem = (itemId: ItemId) => {
    if (!activeTrade || !profile) return;
    const isSender = activeTrade.fromId === profile.playerId;
    const current = isSender ? activeTrade.fromOffer : activeTrade.toOffer;
    const qty = Math.max(1, tradeOfferQty);
    const owned = inventory
      .filter((s) => s && s.itemId === itemId)
      .reduce((sum, s) => sum + (s?.quantity || 0), 0);
    const already = current.find((s) => s.itemId === itemId)?.quantity || 0;
    if (already + qty > owned) return;
    const next: InventorySlot[] = current.some((s) => s.itemId === itemId)
      ? current.map((s) => (s.itemId === itemId ? { ...s, quantity: s.quantity + qty } : s))
      : [...current, { itemId, quantity: qty }];
    mpClient.setTradeOffer(activeTrade.id, next);
  };

  const clearMyTradeOffer = () => {
    if (!activeTrade) return;
    mpClient.setTradeOffer(activeTrade.id, []);
  };

  return (
    <div className="pointer-events-none absolute inset-0 z-30">
      {/* Top-center compact Network Status & Social Action Bar */}
      <div className="pointer-events-auto absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-2 rounded-xl border border-white/15 bg-[#091824]/88 px-3 py-1.5 text-xs text-white shadow-lg">
        <div className="flex items-center gap-1.5 pr-2 border-r border-white/10">
          <span className={`h-2 w-2 rounded-full ${statusColor}`} />
          <span className="font-semibold hidden sm:inline">
            {status === 'connected'
              ? isUz
                ? 'Ulangan'
                : 'Connected'
              : status === 'reconnecting'
                ? isUz
                  ? 'Qayta ulanmoqda'
                  : 'Reconnecting'
                : isUz
                  ? 'Uzilgan'
                  : 'Offline'}
          </span>
          <span className="font-mono text-[11px] text-white/65">{pingMs}ms</span>
        </div>

        <div className="flex items-center gap-1.5 pr-2 border-r border-white/10">
          <Users className="h-3.5 w-3.5 text-[#34b5c9]" />
          <span className="font-semibold">{totalOnline}</span>
          <span className="font-mono text-[10px] text-white/50 hidden md:inline">{activeWorld.worldId}</span>
        </div>

        <button
          onClick={() => setChatOpen(!chatOpen)}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
            chatOpen ? 'bg-[#34b5c9] text-[#081520]' : 'hover:bg-white/10 text-white/85'
          }`}
          title="Chat"
        >
          <MessageSquare className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Chat</span>
        </button>

        <button
          onClick={() => setEmotesOpen(!emotesOpen)}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
            emotesOpen ? 'bg-[#f4b942] text-[#081520]' : 'hover:bg-white/10 text-white/85'
          }`}
          title={isUz ? 'Emotsiyalar' : 'Emotes'}
        >
          <Smile className="h-3.5 w-3.5" />
        </button>

        <button
          onClick={() => setSidePanel(sidePanel === 'storage' ? 'none' : 'storage')}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
            sidePanel === 'storage' ? 'bg-[#f4b942] text-[#081520]' : 'hover:bg-white/10 text-white/85'
          }`}
          title={isUz ? 'Umumiy ombor & savdo' : 'Shared Storage & Trade'}
        >
          <Box className="h-3.5 w-3.5" />
          <span className="hidden md:inline">{isUz ? 'Ombor' : 'Storage'}</span>
        </button>

        <button
          onClick={() => setSidePanel(sidePanel === 'coop' ? 'none' : 'coop')}
          className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
            sidePanel === 'coop' ? 'bg-emerald-400 text-[#081520]' : 'hover:bg-white/10 text-white/85'
          }`}
          title={isUz ? 'Hamkorlik topshiriqlari' : 'Co-op Quests'}
        >
          <ArrowLeftRight className="h-3.5 w-3.5" />
          <span className="hidden md:inline">Co-op</span>
        </button>

        <button
          onClick={() => useGameStore.getState().setActivePanel('progression')}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-[#f4b942] hover:bg-white/10 transition cursor-pointer"
          title={isUz ? 'Yutuqlar & Reyting' : 'Progress & Leaderboards'}
        >
          <Trophy className="h-3.5 w-3.5" />
        </button>

        {isMod && (
          <button
            onClick={() => {
              setAdminName(activeWorld.name);
              setSidePanel(sidePanel === 'admin' ? 'none' : 'admin');
            }}
            className={`flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold transition cursor-pointer ${
              sidePanel === 'admin' ? 'bg-[#f4b942] text-[#081520]' : 'hover:bg-white/10 text-[#f4b942]'
            }`}
            title={isUz ? 'Boshqaruv' : 'World Admin'}
          >
            <Shield className="h-3.5 w-3.5" />
          </button>
        )}

        <button
          onClick={onLeaveWorld}
          className="flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
          title={isUz ? 'Dunyodan chiqish' : 'Leave World'}
        >
          <LogOut className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Emotes Bar */}
      {emotesOpen && (
        <div className="pointer-events-auto absolute left-1/2 top-14 flex -translate-x-1/2 items-center gap-1.5 rounded-xl border border-white/15 bg-[#091824]/92 px-2.5 py-1.5 shadow-xl">
          {EMOTES.map((em) => (
            <button
              key={em.id}
              onClick={() => {
                mpClient.sendEmote(em.id);
                setEmotesOpen(false);
              }}
              className="rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-medium text-white hover:bg-[#f4b942] hover:text-[#081520] cursor-pointer"
            >
              {isUz ? em.labelUz : em.labelEn}
            </button>
          ))}
        </div>
      )}

      {/* Pending World Invite Banner */}
      {pendingInvite && (
        <div className="pointer-events-auto absolute right-4 top-16 w-72 rounded-xl border border-[#f4b942]/50 bg-[#091824]/95 p-3 text-xs text-white shadow-2xl">
          <div className="font-semibold text-[#f4b942]">
            {isUz ? 'Dunyoga taklif!' : 'World Invite!'}
          </div>
          <p className="mt-1 text-white/85">
            {pendingInvite.fromName} → <span className="font-semibold">{pendingInvite.worldName}</span>
          </p>
          <div className="mt-2.5 flex gap-2">
            <button
              onClick={async () => {
                const code = pendingInvite.inviteCode;
                setPendingInvite(null);
                await mpClient.joinWorld(code);
              }}
              className="flex-1 rounded-lg bg-[#f4b942] py-1.5 font-bold text-[#081520] cursor-pointer"
            >
              {isUz ? 'Qo‘shilish' : 'Accept'}
            </button>
            <button
              onClick={() => setPendingInvite(null)}
              className="rounded-lg border border-white/20 px-3 py-1.5 text-white/80 hover:bg-white/10 cursor-pointer"
            >
              {isUz ? 'Yo‘q' : 'Dismiss'}
            </button>
          </div>
        </div>
      )}

      {/* Collapsible Chat Panel */}
      {chatOpen && (
        <div className="pointer-events-auto absolute bottom-28 left-4 flex h-72 w-80 max-w-[90vw] flex-col rounded-2xl border border-white/15 bg-[#091824]/92 text-xs text-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 px-3 py-2">
            <div className="flex gap-1">
              {(['world', 'global', 'nearby', 'private'] as ChatChannel[]).map((ch) => (
                <button
                  key={ch}
                  onClick={() => setChannel(ch)}
                  className={`rounded-md px-2 py-0.5 text-[10px] font-bold uppercase cursor-pointer ${
                    channel === ch ? 'bg-[#34b5c9] text-[#081520]' : 'text-white/60 hover:bg-white/10'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
            <button
              onClick={() => setChatOpen(false)}
              className="rounded p-0.5 text-white/60 hover:text-white cursor-pointer"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          {channel === 'private' && (
            <div className="border-b border-white/10 px-3 py-1.5">
              <select
                value={privateTargetId}
                onChange={(e) => setPrivateTargetId(e.target.value)}
                className="w-full rounded bg-[#0d2233] px-2 py-1 text-[11px] text-white outline-none"
              >
                <option value="">{isUz ? 'O‘yinchini tanlang...' : 'Select player...'}</option>
                {remoteList.map((p) => (
                  <option key={p.playerId} value={p.playerId}>
                    {p.username}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="flex-1 space-y-1.5 overflow-y-auto px-3 py-2">
            {visibleMessages.length === 0 ? (
              <div className="py-8 text-center text-[11px] text-white/40">
                {isUz ? 'Xabarlar yo‘q' : 'No messages yet'}
              </div>
            ) : (
              visibleMessages.map((m) => (
                <div key={m.id} className="group flex items-start justify-between gap-2 rounded px-1.5 py-1 hover:bg-white/5">
                  <div className="min-w-0 break-words">
                    <span className="font-semibold text-[#f4b942]">{m.senderName}: </span>
                    <span className="text-white/90">{m.text}</span>
                  </div>
                  {m.senderId !== profile?.playerId && (
                    <div className="flex shrink-0 items-center gap-1 opacity-0 transition group-hover:opacity-100">
                      <button
                        onClick={() => {
                          mpClient.reportMessage(m.id, 'spam/abuse');
                          useGameStore.getState().pushToast(isUz ? 'Shikoyat yuborildi' : 'Reported', 'info');
                        }}
                        className="text-white/45 hover:text-amber-400 cursor-pointer"
                        title={isUz ? 'Shikoyat' : 'Report'}
                      >
                        <Flag className="h-3 w-3" />
                      </button>
                      <button
                        onClick={() => {
                          mpClient.blockPlayer(m.senderId);
                          useGameStore.getState().pushToast(isUz ? 'Bloklandi' : 'Blocked', 'info');
                        }}
                        className="text-white/45 hover:text-rose-400 cursor-pointer"
                        title={isUz ? 'Bloklash' : 'Block'}
                      >
                        <Ban className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>

          <form onSubmit={handleSendChat} className="flex gap-1.5 border-t border-white/10 p-2">
            <input
              maxLength={220}
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder={isUz ? 'Xabar yozing...' : 'Type message...'}
              className="flex-1 rounded-lg border border-white/15 bg-[#0d2233] px-2.5 py-1.5 text-[11px] text-white outline-none focus:border-[#34b5c9]"
            />
            <button
              type="submit"
              className="flex items-center justify-center rounded-lg bg-[#34b5c9] px-2.5 text-[#081520] hover:bg-[#52cee0] cursor-pointer"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </form>
        </div>
      )}

      {/* Shared Storage & P2P Trade Side Panel */}
      {sidePanel === 'storage' && (
        <div className="pointer-events-auto absolute right-4 top-16 flex max-h-[75vh] w-80 max-w-[92vw] flex-col rounded-2xl border border-white/15 bg-[#091824]/95 p-4 text-xs text-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-[#f4b942]">
              <Box className="h-4 w-4" />
              {isUz ? 'Umumiy ombor' : 'Shared Storage'}
            </div>
            <button onClick={() => setSidePanel('none')} className="text-white/60 hover:text-white cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1">
            <div>
              <div className="mb-1.5 text-[11px] font-semibold text-white/70">
                {isUz ? 'Dunyoning ombori (bosib oling)' : 'World Storage (click to withdraw)'}
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {sharedStorage.map((slot, idx) => (
                  <button
                    key={idx}
                    disabled={!slot}
                    onClick={() => slot && mpClient.withdrawFromSharedStorage(idx, Math.min(slot.quantity, 1))}
                    className={`flex h-12 flex-col items-center justify-center rounded-lg border text-[10px] ${
                      slot
                        ? 'border-[#34b5c9]/40 bg-[#0d2233] text-white hover:border-[#f4b942] cursor-pointer'
                        : 'border-white/5 bg-[#081520]/70 text-white/25'
                    }`}
                  >
                    {slot ? (
                      <>
                        <span className="truncate max-w-[58px]">{ITEMS[slot.itemId]?.name[lang] || slot.itemId}</span>
                        <span className="font-bold text-[#f4b942]">x{slot.quantity}</span>
                      </>
                    ) : (
                      <span>·</span>
                    )}
                  </button>
                ))}
              </div>
            </div>

            <div className="border-t border-white/10 pt-2.5">
              <div className="mb-1.5 text-[11px] font-semibold text-white/70">
                {isUz ? 'Sumkangizdan qo‘yish (1 dona)' : 'Deposit from Inventory (1x)'}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {inventory
                  .filter((s): s is InventorySlot => Boolean(s && s.quantity > 0))
                  .slice(0, 12)
                  .map((slot, i) => (
                    <button
                      key={`${slot.itemId}_${i}`}
                      onClick={() => mpClient.depositToSharedStorage(slot.itemId, 1)}
                      className="rounded-lg border border-white/15 bg-white/5 px-2 py-1 text-[10px] hover:border-[#34b5c9] hover:bg-[#34b5c9]/15 cursor-pointer"
                    >
                      {ITEMS[slot.itemId]?.name[lang] || slot.itemId} ({slot.quantity})
                    </button>
                  ))}
              </div>
            </div>

            <div className="border-t border-white/10 pt-2.5">
              <div className="mb-1.5 flex items-center gap-1.5 text-[11px] font-semibold text-white/70">
                <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-400" />
                {isUz ? 'O‘yinchilar bilan savdo' : 'Player Trading'}
              </div>
              {remoteList.length === 0 ? (
                <div className="text-[11px] text-white/45">
                  {isUz ? 'Savdo uchun boshqa o‘yinchi yo‘q.' : 'No other players online.'}
                </div>
              ) : (
                <div className="space-y-1.5">
                  {remoteList.map((p) => (
                    <div key={p.playerId} className="flex items-center justify-between rounded-lg bg-[#0d2233] px-2.5 py-1.5">
                      <span>{p.username}</span>
                      <button
                        onClick={() => mpClient.inviteTrade(p.playerId)}
                        className="rounded bg-emerald-500/20 px-2 py-0.5 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/30 cursor-pointer"
                      >
                        {isUz ? 'Savdo' : 'Trade'}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Co-op Quests Side Panel */}
      {sidePanel === 'coop' && (
        <div className="pointer-events-auto absolute right-4 top-16 w-80 max-w-[92vw] rounded-2xl border border-white/15 bg-[#091824]/95 p-4 text-xs text-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="font-display text-sm font-bold text-emerald-300">
              {isUz ? 'Hamkorlik topshiriqlari' : 'Co-op Quests'}
            </span>
            <button onClick={() => setSidePanel('none')} className="text-white/60 hover:text-white cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="mt-3 space-y-2.5">
            {coopQuests.map((q) => {
              const pct = Math.min(100, Math.round((q.progress / Math.max(1, q.target)) * 100));
              return (
                <div key={q.id} className="rounded-xl border border-white/10 bg-[#0d2233] p-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">{isUz ? q.titleUz : q.titleEn}</span>
                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[9px] uppercase text-white/70">
                      {q.kind}
                    </span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/10">
                    <div
                      className={q.completed ? 'h-full bg-emerald-400' : 'h-full bg-[#f4b942]'}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <div className="mt-1 flex justify-between text-[10px] text-white/65">
                    <span>{q.completed ? (isUz ? 'Bajarildi' : 'Completed') : isUz ? 'Jarayonda' : 'Active'}</span>
                    <span>
                      {q.progress}/{q.target}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* World Admin / Owner Panel */}
      {sidePanel === 'admin' && isMod && (
        <div className="pointer-events-auto absolute right-4 top-16 flex max-h-[75vh] w-80 max-w-[92vw] flex-col rounded-2xl border border-[#f4b942]/35 bg-[#091824]/95 p-4 text-xs text-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="flex items-center gap-1.5 font-display text-sm font-bold text-[#f4b942]">
              <Shield className="h-4 w-4" />
              {isUz ? 'Dunyo boshqaruvi' : 'World Controls'}
            </span>
            <button onClick={() => setSidePanel('none')} className="text-white/60 hover:text-white cursor-pointer">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 flex-1 space-y-3 overflow-y-auto pr-1">
            {isOwner && (
              <>
                <div className="flex gap-1.5">
                  <input
                    value={adminName}
                    onChange={(e) => setAdminName(e.target.value)}
                    className="flex-1 rounded-lg border border-white/15 bg-[#0d2233] px-2 py-1 text-[11px] text-white"
                  />
                  <button
                    onClick={() => mpClient.updateWorldSettings(activeWorld.worldId, { name: adminName.trim() })}
                    className="rounded-lg bg-[#f4b942] px-2.5 py-1 text-[10px] font-bold text-[#081520] cursor-pointer"
                  >
                    {isUz ? 'Saqlash' : 'Save'}
                  </button>
                </div>

                <div className="flex items-center justify-between rounded-lg bg-[#0d2233] px-2.5 py-2">
                  <span>{isUz ? 'Ochiq dunyo' : 'Public World'}</span>
                  <input
                    type="checkbox"
                    checked={activeWorld.isPublic}
                    onChange={() =>
                      mpClient.updateWorldSettings(activeWorld.worldId, { isPublic: !activeWorld.isPublic })
                    }
                    className="accent-[#f4b942]"
                  />
                </div>

                <div className="space-y-1 rounded-lg bg-[#0d2233] p-2.5">
                  <div className="mb-1 text-[10px] font-semibold uppercase text-white/60">
                    {isUz ? 'Ruxsatlar' : 'Permissions'}
                  </div>
                  {(
                    [
                      ['canBuild', isUz ? 'Qurish' : 'Build'],
                      ['canEdit', isUz ? 'Tahrirlash' : 'Edit'],
                      ['canRemove', isUz ? 'O‘chirish' : 'Remove'],
                      ['canAccessStorage', isUz ? 'Umumiy ombor' : 'Storage'],
                      ['canInvite', isUz ? 'Taklif qilish' : 'Invite'],
                    ] as [keyof WorldPermissions, string][]
                  ).map(([key, label]) => (
                    <label key={key} className="flex items-center justify-between text-[11px] cursor-pointer">
                      <span>{label}</span>
                      <input
                        type="checkbox"
                        checked={activeWorld.permissions[key]}
                        onChange={() => togglePermission(key)}
                        className="accent-[#f4b942]"
                      />
                    </label>
                  ))}
                </div>

                <button
                  onClick={async () => {
                    const link = `${window.location.origin}/join/${activeWorld.inviteCode}`;
                    try {
                      await navigator.clipboard.writeText(link);
                      setAdminCopied(true);
                      setTimeout(() => setAdminCopied(false), 1600);
                    } catch {
                      // ignore
                    }
                  }}
                  className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 py-1.5 text-[11px] hover:bg-white/10 cursor-pointer"
                >
                  {adminCopied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  {adminCopied
                    ? isUz
                      ? 'Nusxa olindi'
                      : 'Copied!'
                    : `${isUz ? 'Taklif kodi' : 'Invite'}: ${activeWorld.inviteCode}`}
                </button>
              </>
            )}

            <div className="space-y-1.5 border-t border-white/10 pt-2">
              <div className="text-[10px] font-semibold uppercase text-white/60">
                {isUz ? 'O‘yinchilar' : 'Players'}
              </div>
              {remoteList.length === 0 ? (
                <div className="text-[11px] text-white/45">{isUz ? 'Boshqa o‘yinchi yo‘q' : 'None online'}</div>
              ) : (
                remoteList.map((p) => (
                  <div key={p.playerId} className="flex items-center justify-between rounded-lg bg-[#0d2233] px-2.5 py-1.5">
                    <span>{p.username}</span>
                    <div className="flex gap-1.5">
                      {isOwner && (
                        <button
                          onClick={() => mpClient.toggleModerator(p.playerId)}
                          className="rounded bg-emerald-500/20 px-1.5 py-0.5 text-[10px] text-emerald-300 cursor-pointer"
                        >
                          Mod
                        </button>
                      )}
                      <button
                        onClick={() => mpClient.kickPlayer(p.playerId)}
                        className="rounded bg-rose-500/20 p-1 text-rose-300 hover:bg-rose-500/35 cursor-pointer"
                        title="Kick"
                      >
                        <UserMinus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {isOwner && (
              <button
                onClick={() => mpClient.closeWorld(activeWorld.worldId)}
                className="flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-500/20 py-2 text-[11px] font-semibold text-rose-200 hover:bg-rose-500/35 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                {isUz ? 'Dunyoni yopish' : 'Close World'}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Active Atomic P2P Trade Modal */}
      {activeTrade && (
        <div className="pointer-events-auto absolute left-1/2 top-1/2 w-[360px] max-w-[94vw] -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-[#f4b942]/40 bg-[#091824] p-4 text-xs text-white shadow-2xl">
          <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
            <span className="font-display text-sm font-bold text-[#f4b942]">
              {isUz ? 'Savdo' : 'Trade'}: {activeTrade.fromName} ↔ {activeTrade.toName}
            </span>
            <button
              onClick={() => mpClient.cancelTrade(activeTrade.id)}
              className="text-white/60 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {activeTrade.status === 'pending' && activeTrade.toId === profile?.playerId ? (
            <div className="mt-4 space-y-3 text-center">
              <p>{activeTrade.fromName} {isUz ? 'savdo taklif qildi' : 'invited you to trade'}.</p>
              <div className="flex gap-2">
                <button
                  onClick={() => mpClient.respondTrade(activeTrade.id, true)}
                  className="flex-1 rounded-lg bg-emerald-500 py-2 font-bold text-[#081520] cursor-pointer"
                >
                  {isUz ? 'Qabul qilish' : 'Accept'}
                </button>
                <button
                  onClick={() => mpClient.respondTrade(activeTrade.id, false)}
                  className="flex-1 rounded-lg border border-white/20 py-2 text-white/80 cursor-pointer"
                >
                  {isUz ? 'Rad etish' : 'Decline'}
                </button>
              </div>
            </div>
          ) : (
            <div className="mt-3 space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-[#0d2233] p-2">
                  <div className="mb-1 text-[10px] text-white/60">
                    {activeTrade.fromName} {activeTrade.fromConfirmed ? '✓' : ''}
                  </div>
                  {activeTrade.fromOffer.length === 0 ? (
                    <div className="text-[10px] text-white/35">—</div>
                  ) : (
                    activeTrade.fromOffer.map((it) => (
                      <div key={it.itemId} className="text-[11px]">
                        {ITEMS[it.itemId]?.name[lang] || it.itemId} x{it.quantity}
                      </div>
                    ))
                  )}
                </div>
                <div className="rounded-lg bg-[#0d2233] p-2">
                  <div className="mb-1 text-[10px] text-white/60">
                    {activeTrade.toName} {activeTrade.toConfirmed ? '✓' : ''}
                  </div>
                  {activeTrade.toOffer.length === 0 ? (
                    <div className="text-[10px] text-white/35">—</div>
                  ) : (
                    activeTrade.toOffer.map((it) => (
                      <div key={it.itemId} className="text-[11px]">
                        {ITEMS[it.itemId]?.name[lang] || it.itemId} x{it.quantity}
                      </div>
                    ))
                  )}
                </div>
              </div>

              {activeTrade.status === 'open' && (
                <>
                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-white/65">{isUz ? 'Miqdor:' : 'Qty:'}</span>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={tradeOfferQty}
                      onChange={(e) => setTradeOfferQty(Number(e.target.value))}
                      className="w-16 rounded border border-white/15 bg-[#0d2233] px-2 py-0.5 text-[11px]"
                    />
                    <button
                      onClick={clearMyTradeOffer}
                      className="ml-auto text-[10px] text-white/60 hover:text-white cursor-pointer"
                    >
                      {isUz ? 'Tozalash' : 'Clear'}
                    </button>
                  </div>
                  <div className="flex max-h-24 flex-wrap gap-1 overflow-y-auto">
                    {inventory
                      .filter((s): s is InventorySlot => Boolean(s && s.quantity > 0))
                      .map((s, i) => (
                        <button
                          key={`${s.itemId}_${i}`}
                          onClick={() => addTradeOfferItem(s.itemId)}
                          className="rounded border border-white/15 bg-white/5 px-2 py-0.5 text-[10px] hover:border-[#f4b942] cursor-pointer"
                        >
                          +{ITEMS[s.itemId]?.name[lang] || s.itemId}
                        </button>
                      ))}
                  </div>
                  <div className="flex gap-2 pt-1">
                    <button
                      onClick={() => mpClient.confirmTrade(activeTrade.id)}
                      className="flex-1 rounded-lg bg-[#f4b942] py-2 font-bold text-[#081520] cursor-pointer"
                    >
                      {isUz ? 'Tasdiqlash' : 'Confirm'}
                    </button>
                    <button
                      onClick={() => mpClient.cancelTrade(activeTrade.id)}
                      className="rounded-lg border border-white/20 px-4 py-2 text-white/80 cursor-pointer"
                    >
                      {isUz ? 'Bekor' : 'Cancel'}
                    </button>
                  </div>
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
