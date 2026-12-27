import { useEffect, useState } from 'react';
import {
  ECONOMY_CONFIG,
  formatRupiah,
  LOCATION_META,
  RX_KING_UPGRADES,
  ShopMenuItem,
} from '../../data/economy/prices';
import { getRxKingPaint, RX_KING_PAINTS } from '../../data/items/items';
import { WORLD_CONFIG } from '../../game/core/config';
import { runtimeSim, useGameStore } from '../../game/core/gameStore';
import { useJobStore } from '../../game/jobs/jobStore';
import { useLifeStore } from '../../game/life/lifeStore';
import { saveGameToIndexedDb } from '../../game/save/saveManager';
import { BagIcon, BankIcon, CloseIcon, FuelIcon, WalletIcon, WrenchIcon } from '../hud/HudIcons';

function formatEffects(item: ShopMenuItem): string {
  const parts: string[] = [];
  if (item.hungerDelta) parts.push(`+${item.hungerDelta} Lapar`);
  if (item.energyDelta) parts.push(`+${item.energyDelta} Energi`);
  if (item.hygieneDelta) parts.push(`+${item.hygieneDelta} Kebersihan`);
  if (item.moodDelta) parts.push(`+${item.moodDelta} Mood`);
  if (item.fuelDelta) parts.push(`+${item.fuelDelta}% BBM`);
  return parts.join(' · ');
}

export function ActionModal() {
  const activeModal = useLifeStore((s) => s.activeModal);
  const cash = useLifeStore((s) => s.cash);
  const bank = useLifeStore((s) => s.bank);
  const day = useLifeStore((s) => s.day);
  const kosRentedUntilDay = useLifeStore((s) => s.kosRentedUntilDay);
  const vehicleFuel = useLifeStore((s) => s.vehicleFuel);
  const vehicleCondition = useLifeStore((s) => s.vehicleCondition);
  const vehicleCleanliness = useLifeStore((s) => s.vehicleCleanliness);
  const vehiclePaintId = useLifeStore((s) => s.vehiclePaintId);
  const vehicleUpgrades = useLifeStore((s) => s.vehicleUpgrades);
  const inventory = useLifeStore((s) => s.inventory);
  const npcAffinity = useLifeStore((s) => s.npcAffinity);

  const closeModal = useLifeStore((s) => s.closeModal);
  const buyShopItem = useLifeStore((s) => s.buyShopItem);
  const buyToInventory = useLifeStore((s) => s.buyToInventory);
  const washMotorcycle = useLifeStore((s) => s.washMotorcycle);
  const serviceMotorcycle = useLifeStore((s) => s.serviceMotorcycle);
  const repaintMotorcycle = useLifeStore((s) => s.repaintMotorcycle);
  const installMotorcycleUpgrade = useLifeStore((s) => s.installMotorcycleUpgrade);
  const withdrawCash = useLifeStore((s) => s.withdrawCash);
  const depositCash = useLifeStore((s) => s.depositCash);
  const rentKosWeekly = useLifeStore((s) => s.rentKosWeekly);
  const rentKosMonthly = useLifeStore((s) => s.rentKosMonthly);
  const sleepAtKos = useLifeStore((s) => s.sleepAtKos);
  const showerAtKos = useLifeStore((s) => s.showerAtKos);

  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);

  const isServiceModal =
    activeModal !== null &&
    activeModal !== 'status' &&
    activeModal !== 'jobs' &&
    activeModal !== 'map' &&
    activeModal !== 'inventory' &&
    activeModal !== 'npc';

  useEffect(() => {
    setNotice(null);
  }, [activeModal]);

  useEffect(() => {
    if (!isServiceModal) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        closeModal();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isServiceModal, closeModal]);

  if (!isServiceModal || !activeModal) {
    return null;
  }

  const meta = LOCATION_META[activeModal];
  const isKosRented = kosRentedUntilDay >= day;
  const currentPaint = getRxKingPaint(vehiclePaintId);
  const hasWarungDiscount =
    activeModal === 'warung' && (npcAffinity['npc-sari'] ?? 0) >= 25;

  const enterKosRoom = () => {
    const game = useGameStore.getState();
    const [ox, oy, oz] = WORLD_CONFIG.kosInteriorOrigin;
    game.setSeatedTarget(null);
    game.setControlMode('foot');
    game.setActiveZone('kos-interior');
    runtimeSim.playerTeleportTarget = [ox, oy + 0.15, oz + 1.35];
    runtimeSim.playerFacingYaw = Math.PI;
    closeModal();
    game.showFeedback(
      'Masuk Kamar Kos',
      'Dekati kasur, meja belajar, lemari, atau pintu keluar lalu tekan E.'
    );
  };

  const handleResult = (
    res: { ok: boolean; message: string },
    opts?: {
      storyKey?: 'ateFood' | 'restedAtKos';
      chapter2Key?: 'servicedBike' | 'repaintedBike' | 'bankedOrRented';
      chapter4Key?: 'upgradedBike';
    }
  ) => {
    setNotice({ ok: res.ok, text: res.message });
    if (res.ok) {
      if (opts?.storyKey) {
        useJobStore.getState().markStoryFlag(opts.storyKey);
      }
      if (opts?.chapter2Key) {
        useJobStore.getState().markChapter2Flag(opts.chapter2Key);
      }
      if (opts?.chapter4Key) {
        useJobStore.getState().markChapter4Flag(opts.chapter4Key);
      }
      const lifeNow = useLifeStore.getState();
      if (lifeNow.cash + lifeNow.bank >= 1_000_000) {
        useJobStore.getState().markChapter4Flag('savedOneMillion');
      }
      useGameStore.getState().showFeedback(meta.title, res.message);
      void saveGameToIndexedDb();
    }
  };

  return (
    <div
      className="game-vendor-layer"
      role="presentation"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) closeModal();
      }}
    >
      <aside
        className="game-vendor-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="action-modal-title"
      >
        <div className="game-vendor-header">
          <div>
            <span className="game-vendor-kicker">LAYANAN LOKAL</span>
            <h2 id="action-modal-title" className="game-vendor-title">
              {meta.title}
            </h2>
            <p className="game-vendor-sub">{meta.subtitle}</p>
          </div>
          <button
            type="button"
            className="game-close-btn"
            onClick={closeModal}
            aria-label="Tutup panel layanan"
            title="Tutup [Esc]"
          >
            <CloseIcon size={15} />
          </button>
        </div>

        <div className="game-vendor-wallet">
          <span className="game-bal-cash" title="Uang Tunai">
            <WalletIcon size={14} /> {formatRupiah(cash)}
          </span>
          <span className="game-bal-bank" title="Saldo Bank">
            <BankIcon size={14} /> {formatRupiah(bank)}
          </span>
          {activeModal === 'spbu' && (
            <span className="game-bal-bank" title="Bahan Bakar Motor">
              <FuelIcon size={14} /> {Math.round(vehicleFuel)}%
            </span>
          )}
          {activeModal === 'bengkel' && (
            <span className="game-bal-bank" title="Kondisi RX-King">
              <WrenchIcon size={14} /> {Math.round(vehicleCondition)}% · {Math.round(vehicleCleanliness)}%
            </span>
          )}
        </div>

        {notice && (
          <div
            className={notice.ok ? 'game-notice game-notice-ok' : 'game-notice game-notice-err'}
            role="status"
          >
            {notice.text}
          </div>
        )}

        <div className="game-vendor-scroll">
          {activeModal === 'kos' ? (
            <div className="game-list">
              <div className="game-list-row game-list-row-featured">
                <div className="game-row-info">
                  <strong>Masuk ke Dalam Kamar Kos</strong>
                  <p>Jelajahi interior kamar kos 3D (kasur, meja belajar, lemari, dan pintu keluar).</p>
                </div>
                <button type="button" className="game-btn game-btn-primary" onClick={enterKosRoom}>
                  Masuk Kamar
                </button>
              </div>

              <div className="game-list-row game-list-row-stack">
                <div className="game-row-info">
                  <strong>Status Sewa Kamar Kos</strong>
                  <p>
                    {isKosRented
                      ? `Aktif sampai Hari ${kosRentedUntilDay} (tidur dan mandi gratis).`
                      : `Belum menyewa. Bisa bayar mingguan atau bulanan via tunai/bank.`}
                  </p>
                </div>
                <div className="game-row-actions">
                  <button
                    type="button"
                    className="game-btn"
                    onClick={() =>
                      handleResult(rentKosWeekly(), {
                        storyKey: 'restedAtKos',
                        chapter2Key: 'bankedOrRented',
                      })
                    }
                  >
                    7 Hari · {formatRupiah(ECONOMY_CONFIG.weeklyKosRent)}
                  </button>
                  <button
                    type="button"
                    className="game-btn game-btn-primary"
                    disabled={isKosRented}
                    onClick={() =>
                      handleResult(rentKosMonthly(), {
                        storyKey: 'restedAtKos',
                        chapter2Key: 'bankedOrRented',
                      })
                    }
                  >
                    {isKosRented
                      ? 'Aktif'
                      : `30 Hari · ${formatRupiah(ECONOMY_CONFIG.monthlyKosRent)}`}
                  </button>
                </div>
              </div>

              <div className="game-list-row">
                <div className="game-row-info">
                  <strong>Tidur 6 Jam</strong>
                  <p>
                    +66 Energi & +10 Mood.{' '}
                    {isKosRented
                      ? 'Gratis (penghuni kos).'
                      : `Harian ${formatRupiah(ECONOMY_CONFIG.dailyKosStay)}.`}
                  </p>
                </div>
                <button
                  type="button"
                  className="game-btn"
                  onClick={() => handleResult(sleepAtKos(6), { storyKey: 'restedAtKos' })}
                >
                  {isKosRented ? 'Gratis' : formatRupiah(ECONOMY_CONFIG.dailyKosStay)}
                </button>
              </div>

              <div className="game-list-row">
                <div className="game-row-info">
                  <strong>Mandi di Kamar Mandi Kos</strong>
                  <p>Kebersihan 100% dan +8 Mood (+20 menit).</p>
                </div>
                <button
                  type="button"
                  className="game-btn"
                  onClick={() => handleResult(showerAtKos())}
                >
                  Mandi
                </button>
              </div>
            </div>
          ) : activeModal === 'bengkel' ? (
            <div className="game-list">
              <div className="game-list-row">
                <div className="game-row-info">
                  <strong>Servis Mesin 2-Tak</strong>
                  <p>Stel karburator, busi, dan oli samping (performa 100%).</p>
                  <span className="game-reward-line">Mesin: {Math.round(vehicleCondition)}%</span>
                </div>
                <button
                  type="button"
                  className="game-btn game-btn-primary"
                  disabled={vehicleCondition >= 98}
                  onClick={() => handleResult(serviceMotorcycle(), { chapter2Key: 'servicedBike' })}
                >
                  {vehicleCondition >= 98
                    ? 'Prima'
                    : formatRupiah(ECONOMY_CONFIG.motorcycleServicePrice)}
                </button>
              </div>

              <div className="game-list-row">
                <div className="game-row-info">
                  <strong>Cuci Motor RX-King</strong>
                  <p>Bilas cipratan hujan agar cat bodi kembali mengilap.</p>
                  <span className="game-reward-line">Bersih: {Math.round(vehicleCleanliness)}%</span>
                </div>
                <button
                  type="button"
                  className="game-btn game-btn-primary"
                  disabled={vehicleCleanliness >= 98}
                  onClick={() => handleResult(washMotorcycle(), { chapter2Key: 'servicedBike' })}
                >
                  {vehicleCleanliness >= 98
                    ? 'Bersih'
                    : formatRupiah(ECONOMY_CONFIG.motorcycleWashPrice)}
                </button>
              </div>

              <div className="game-paint-section">
                <h3 className="game-sub-title">Upgrade Performa Yamaha RX-King</h3>
                <div className="game-list">
                  {RX_KING_UPGRADES.map((upg) => {
                    const owned = Boolean(vehicleUpgrades[upg.id]);
                    return (
                      <div className="game-list-row" key={upg.id}>
                        <div className="game-row-info">
                          <strong>{upg.name}</strong>
                          <p>{upg.description}</p>
                          <span className="game-reward-line">{upg.effectLabel}</span>
                        </div>
                        <button
                          type="button"
                          className={owned ? 'game-btn' : 'game-btn game-btn-primary'}
                          disabled={owned}
                          onClick={() =>
                            handleResult(installMotorcycleUpgrade(upg.id), {
                              chapter4Key: 'upgradedBike',
                            })
                          }
                        >
                          {owned ? 'Terpasang' : formatRupiah(upg.price)}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="game-paint-section">
                <div className="game-paint-head">
                  <h3 className="game-sub-title">Cat Tangki & Bodi RX-King</h3>
                  <span className="game-reward-line">
                    {currentPaint.name} · {formatRupiah(ECONOMY_CONFIG.motorcycleRepaintPrice)}
                  </span>
                </div>
                <div className="paint-swatch-grid">
                  {RX_KING_PAINTS.map((paint) => {
                    const active = paint.id === vehiclePaintId;
                    return (
                      <button
                        key={paint.id}
                        type="button"
                        className={
                          active ? 'paint-swatch-btn paint-swatch-btn-active' : 'paint-swatch-btn'
                        }
                        aria-pressed={active}
                        onClick={() =>
                          handleResult(repaintMotorcycle(paint.id), { chapter2Key: 'repaintedBike' })
                        }
                      >
                        <span
                          className="paint-swatch-dot"
                          style={{ backgroundColor: paint.hex }}
                          aria-hidden="true"
                        />
                        <span>{paint.name}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          ) : (
            <div className="game-list">
              {hasWarungDiscount && (
                <div className="game-notice game-notice-ok" role="status">
                  Diskon Akrab Bu Sari aktif: potongan 15% semua menu Warung.
                </div>
              )}

              {meta.items.map((item) => {
                const effects = formatEffects(item);
                const shownPrice = hasWarungDiscount ? Math.round(item.price * 0.85) : item.price;
                const affordable = cash >= shownPrice;
                const bagCount = inventory[item.id] ?? 0;
                const isFuelReserve = item.id === 'bensin-botol';

                return (
                  <div className="game-list-row game-list-row-stack" key={item.id}>
                    <div className="game-row-info">
                      <strong>
                        {item.name}
                        {bagCount > 0 && <span className="modal-bag-badge">Tas: {bagCount}</span>}
                      </strong>
                      <p>{item.description}</p>
                      {effects && <span className="game-reward-line">{effects}</span>}
                    </div>
                    <div className="game-row-actions">
                      {!isFuelReserve && (
                        <button
                          type="button"
                          className={affordable ? 'game-btn game-btn-primary' : 'game-btn'}
                          onClick={() =>
                            handleResult(buyShopItem(activeModal, item), {
                              storyKey: item.hungerDelta ? 'ateFood' : undefined,
                            })
                          }
                        >
                          {formatRupiah(shownPrice)}
                        </button>
                      )}
                      {item.storable && (
                        <button
                          type="button"
                          className={
                            isFuelReserve && affordable ? 'game-btn game-btn-primary' : 'game-btn'
                          }
                          title={`Simpan ${item.name} ke Tas (${formatRupiah(shownPrice)})`}
                          onClick={() => handleResult(buyToInventory(activeModal, item))}
                        >
                          <BagIcon size={14} />
                          <span>
                            {isFuelReserve ? `Tas · ${formatRupiah(shownPrice)}` : 'Ke Tas'}
                          </span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}

              {activeModal === 'minimarket' && (
                <div className="game-atm-block">
                  <h3 className="game-sub-title">Mesin ATM Minimarket</h3>
                  <div className="game-action-wrap">
                    <button
                      type="button"
                      className="game-btn"
                      onClick={() =>
                        handleResult(withdrawCash(50_000), { chapter2Key: 'bankedOrRented' })
                      }
                    >
                      Tarik Rp50.000
                    </button>
                    <button
                      type="button"
                      className="game-btn"
                      onClick={() =>
                        handleResult(withdrawCash(100_000), { chapter2Key: 'bankedOrRented' })
                      }
                    >
                      Tarik Rp100.000
                    </button>
                    <button
                      type="button"
                      className="game-btn"
                      onClick={() =>
                        handleResult(depositCash(25_000), { chapter2Key: 'bankedOrRented' })
                      }
                    >
                      Setor Rp25.000
                    </button>
                    <button
                      type="button"
                      className="game-btn"
                      onClick={() =>
                        handleResult(depositCash(50_000), { chapter2Key: 'bankedOrRented' })
                      }
                    >
                      Setor Rp50.000
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
