import { useCallback, useEffect, useState } from 'react';
import { formatRupiah } from '../../data/economy/prices';
import { getAffinityTier, NPC_PROFILES } from '../../data/npc/dialogues';
import { useGameStore } from '../../game/core/gameStore';
import { useJobStore } from '../../game/jobs/jobStore';
import { useLifeStore } from '../../game/life/lifeStore';
import { saveGameToIndexedDb } from '../../game/save/saveManager';
import { CloseIcon } from '../hud/HudIcons';

export function NpcDialogueModal() {
  const activeModal = useLifeStore((s) => s.activeModal);
  const activeNpcId = useLifeStore((s) => s.activeNpcId);
  const npcAffinity = useLifeStore((s) => s.npcAffinity);
  const cash = useLifeStore((s) => s.cash);
  const closeModal = useLifeStore((s) => s.closeModal);
  const interactNpcSocial = useLifeStore((s) => s.interactNpcSocial);

  const [replyText, setReplyText] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const profile = activeNpcId ? NPC_PROFILES[activeNpcId] : undefined;

  useEffect(() => {
    setReplyText(null);
    setNotice(null);
  }, [activeModal, activeNpcId]);

  const handleChoice = useCallback(
    (kind: 'chat' | 'tip' | 'treat') => {
      if (!profile) return;
      const res = interactNpcSocial(profile.id, kind);
      setNotice({ ok: res.ok, text: res.message });
      if (res.ok) {
        const line =
          kind === 'chat'
            ? profile.chatReply
            : kind === 'tip'
              ? profile.localTip
              : profile.treatReply;
        setReplyText(line);
        if (profile.id === 'npc-sari') {
          const aff = useLifeStore.getState().npcAffinity['npc-sari'] ?? 0;
          if (aff >= 25) {
            useJobStore.getState().markChapter3Flag('befriendedSari');
          }
        }
        useGameStore.getState().showFeedback(profile.name, line);
        void saveGameToIndexedDb();
      }
    },
    [profile, interactNpcSocial]
  );

  useEffect(() => {
    if (activeModal !== 'npc' || !profile) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal();
      } else if (event.key === '1') {
        event.preventDefault();
        handleChoice('chat');
      } else if (event.key === '2') {
        event.preventDefault();
        handleChoice('tip');
      } else if (event.key === '3') {
        event.preventDefault();
        handleChoice('treat');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeModal, profile, closeModal, handleChoice]);

  if (activeModal !== 'npc' || !profile) return null;

  const affinity = Math.round(npcAffinity[profile.id] ?? 0);
  const tier = getAffinityTier(affinity);

  return (
    <div
      className="game-dialogue-layer"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <section
        className="game-dialogue-bar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="npc-modal-title"
      >
        <div className="game-dialogue-top">
          <div className="game-speaker-plate">
            <h2 id="npc-modal-title" className="game-speaker-name">
              {profile.name}
            </h2>
            <span className="game-speaker-role">{profile.role}</span>
          </div>

          <div className="game-affinity-inline">
            <span className="game-affinity-label">
              {tier} · {affinity}%
            </span>
            <div
              className="game-affinity-track"
              role="progressbar"
              aria-label={`Keakraban dengan ${profile.name}`}
              aria-valuenow={affinity}
              aria-valuemin={0}
              aria-valuemax={100}
            >
              <div className="stat-bar-fill" style={{ width: `${affinity}%` }} />
            </div>
            {profile.perkLabel && <span className="game-perk-tag">{profile.perkLabel}</span>}
          </div>

          <button
            type="button"
            className="game-close-btn"
            onClick={closeModal}
            aria-label="Akhiri percakapan"
            title="Tutup [Esc]"
          >
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="game-dialogue-content">
          <div className="game-dialogue-speech">
            <p className="npc-speech-quote">"{replyText ?? profile.greeting}"</p>
            {notice && (
              <div
                className={notice.ok ? 'game-dialogue-status' : 'game-dialogue-status game-dialogue-err'}
                role="status"
              >
                {notice.text}
              </div>
            )}
          </div>

          <div className="game-dialogue-choices">
            <button
              type="button"
              className="game-choice-btn"
              onClick={() => handleChoice('chat')}
            >
              <kbd className="game-key-badge">1</kbd>
              <span className="game-choice-label">Ngobrol santai</span>
              <small>+8 Akrab</small>
            </button>

            <button
              type="button"
              className="game-choice-btn"
              onClick={() => handleChoice('tip')}
            >
              <kbd className="game-key-badge">2</kbd>
              <span className="game-choice-label">Tanya info sekitar</span>
              <small>+4 Akrab</small>
            </button>

            <button
              type="button"
              className="game-choice-btn"
              onClick={() => handleChoice('treat')}
              title={`Kas saat ini ${formatRupiah(cash)}`}
            >
              <kbd className="game-key-badge">3</kbd>
              <span className="game-choice-label">Traktir Es Teh ({formatRupiah(4_000)})</span>
              <small>+18 Akrab</small>
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
