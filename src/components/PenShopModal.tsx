import {
  Activity,
  Check,
  Coins,
  Gauge,
  Lock,
  ShoppingBag,
  Sparkles,
  Weight,
  X,
  Zap,
} from 'lucide-react';
import { PEN_CATALOG } from '../data/catalog';
import { PlayerProfile } from '../types/game';
import { PenIllustration } from './PenIllustration';

interface PenShopModalProps {
  profile: PlayerProfile;
  sessionUnlockedPens: string[];
  onSelectPen: (penId: string) => void;
  onUnlockPenWithCoins: (penId: string, cost: number) => void;
  onTrialPenWithAd: (penId: string) => void;
  onClose: () => void;
}

function ShopStatMeter({
  icon,
  label,
  value,
  colorClass,
}: {
  icon: React.ReactNode;
  label: string;
  value: number;
  colorClass: string;
}) {
  return (
    <div
      className="flex items-center gap-1.5"
      title={`${label}: ${value}/5`}
      aria-label={`${label} ${value} out of 5`}
    >
      <span className="text-[#D6C7B2]">{icon}</span>
      <div className="flex items-center gap-0.5">
        {[1, 2, 3, 4, 5].map((pip) => (
          <span
            key={pip}
            className={`h-1.5 w-2.5 rounded-xs ${
              pip <= value ? colorClass : 'bg-[#FAF6EE]/15'
            }`}
          />
        ))}
      </div>
    </div>
  );
}

export function PenShopModal({
  profile,
  sessionUnlockedPens,
  onSelectPen,
  onUnlockPenWithCoins,
  onTrialPenWithAd,
  onClose,
}: PenShopModalProps) {
  const isPenAvailable = (penId: string) =>
    profile.unlockedPenIds.includes(penId) || sessionUnlockedPens.includes(penId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#140E0A]/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#FAF6EE]/15 bg-[#231A13] shadow-2xl">
        <header className="flex items-center justify-between gap-3 border-b border-[#FAF6EE]/10 px-5 py-4 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#F59E0B] text-[#1E1610]">
              <ShoppingBag className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#FAF6EE]">
                Pen Shop
              </h2>
              <p className="text-xs text-[#D6C7B2]">
                Unlock heavier, faster, or bouncier pens for your next CPU duel
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <span className="flex items-center gap-1.5 rounded-lg border border-[#F59E0B]/35 bg-[#1B140E] px-3 py-1.5 font-mono-tabular text-sm font-bold text-[#FCD34D]">
              <Coins className="h-4 w-4" />
              {profile.coins}
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close pen shop"
              className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#2E231A] text-[#FAF6EE] hover:bg-[#3B2D22] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </header>

        <div className="flex-1 space-y-2.5 overflow-y-auto p-5 sm:p-6">
          {PEN_CATALOG.map((pen) => {
            const unlocked = isPenAvailable(pen.id);
            const isTrial =
              !profile.unlockedPenIds.includes(pen.id) &&
              sessionUnlockedPens.includes(pen.id);
            const isSelected = profile.selectedP1Pen === pen.id;
            const canAfford = profile.coins >= pen.unlockCost;

            return (
              <div
                key={pen.id}
                className={`rounded-xl border p-3 transition-colors ${
                  isSelected
                    ? 'border-[#10B981]/70 bg-[#332519]'
                    : 'border-[#FAF6EE]/10 bg-[#1B140E]'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="flex h-12 w-32 shrink-0 items-center justify-center rounded-lg bg-[#2A1F17] px-1.5">
                      <PenIllustration
                        spec={pen}
                        primaryColor="#E11D48"
                        secondaryColor="#9F1239"
                        className="h-9 w-28"
                      />
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate font-display text-sm font-bold text-[#FAF6EE]">
                          {pen.name}
                        </span>
                        {isTrial && (
                          <span className="text-[11px] font-bold text-[#F59E0B] whitespace-nowrap">
                            · Trial
                          </span>
                        )}
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-xs text-[#A89680]">
                        {pen.tagline}
                      </p>

                      <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                        <ShopStatMeter
                          icon={<Weight className="h-3.5 w-3.5 text-[#FCD34D]" />}
                          label="Mass"
                          value={pen.statPower}
                          colorClass="bg-[#F59E0B]"
                        />
                        <ShopStatMeter
                          icon={<Gauge className="h-3.5 w-3.5 text-[#38BDF8]" />}
                          label="Speed"
                          value={pen.statSpeed}
                          colorClass="bg-[#38BDF8]"
                        />
                        <ShopStatMeter
                          icon={<Activity className="h-3.5 w-3.5 text-[#34D399]" />}
                          label="Bounce"
                          value={pen.statBounce}
                          colorClass="bg-[#10B981]"
                        />
                      </div>

                      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-[#FCD34D]">
                        <Zap className="h-3 w-3 shrink-0 text-[#F59E0B]" />
                        <span className="font-bold whitespace-nowrap">
                          Powerdrive: {pen.powerdrive.name}
                        </span>
                        <span className="truncate text-[#A89680]">
                          — {pen.powerdrive.description}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {unlocked ? (
                      <button
                        type="button"
                        onClick={() => onSelectPen(pen.id)}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap cursor-pointer ${
                          isSelected
                            ? 'bg-[#10B981] text-[#052E16]'
                            : 'bg-[#3B2D22] text-[#FAF6EE] hover:bg-[#4D3B2D]'
                        }`}
                      >
                        {isSelected && <Check className="h-3.5 w-3.5" />}
                        <span>{isSelected ? 'Equipped' : 'Equip'}</span>
                      </button>
                    ) : (
                      <>
                        <button
                          type="button"
                          disabled={!canAfford}
                          onClick={() => onUnlockPenWithCoins(pen.id, pen.unlockCost)}
                          title={
                            canAfford
                              ? `Buy for ${pen.unlockCost} Coins`
                              : `Need ${pen.unlockCost} Coins`
                          }
                          className={`inline-flex items-center gap-1 rounded-lg px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                            canAfford
                              ? 'bg-[#F59E0B] text-[#1E1610] hover:bg-[#FBBF24] cursor-pointer'
                              : 'bg-[#2A2017] text-[#7D6D5B] cursor-not-allowed'
                          }`}
                        >
                          <Lock className="h-3.5 w-3.5" />
                          <span>Buy {pen.unlockCost}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onTrialPenWithAd(pen.id)}
                          title="Try this pen free for this session"
                          className="inline-flex items-center gap-1 rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/10 px-3 py-2 text-xs font-bold text-[#FCD34D] transition-colors hover:bg-[#F59E0B]/20 whitespace-nowrap cursor-pointer"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>Try (Ad)</span>
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <footer className="border-t border-[#FAF6EE]/10 px-5 py-3.5 sm:px-6">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-[#FAF6EE] px-4 py-3 font-display text-sm font-extrabold text-[#1E1610] hover:bg-white cursor-pointer"
          >
            Back to Match Results
          </button>
        </footer>
      </div>
    </div>
  );
}
