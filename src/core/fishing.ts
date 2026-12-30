import type { ConsumableType, FishingPhase } from '../types/game';

export type CatchType = 'grilled_istavrit' | 'grilled_lufer' | 'oyster';

export interface OysterResult {
  outcome: 'empty' | 'white_pearl' | 'blue_pearl' | 'red_pearl';
  label: string;
  itemType?: ConsumableType;
}

export function rollFishCatch(rng: () => number = Math.random): {
  itemType: CatchType;
  label: string;
} {
  const r = rng();
  if (r < 0.36) {
    return { itemType: 'oyster', label: 'İstiridye' };
  }
  if (r < 0.68) {
    return { itemType: 'grilled_lufer', label: 'Lüfer' };
  }
  return { itemType: 'grilled_istavrit', label: 'İstavrit' };
}

/**
 * Classic Metin2 Oyster -> Pearl table:
 * - 50%: Empty / stone shard
 * - 25%: Beyaz İnci (+7 boost)
 * - 15%: Mavi İnci (+8 boost)
 * - 10%: Kırmızı İnci (+9 boost)
 */
export function openOyster(rng: () => number = Math.random): OysterResult {
  const r = rng();
  if (r < 0.5) {
    return { outcome: 'empty', label: 'İstiridye boş çıktı (küçük bir taş parçası).' };
  }
  if (r < 0.75) {
    return { outcome: 'white_pearl', label: 'İstiridyeden Beyaz İnci çıktı!', itemType: 'white_pearl' };
  }
  if (r < 0.9) {
    return { outcome: 'blue_pearl', label: 'İstiridyeden Mavi İnci çıktı!', itemType: 'blue_pearl' };
  }
  return { outcome: 'red_pearl', label: 'İstiridyeden Kırmızı İnci çıktı!', itemType: 'red_pearl' };
}

export class FishingController {
  public active = false;
  public phase: FishingPhase = 'idle';
  public timer = 0;
  public biteWindow = 2.0;
  public lastCatch: string | null = null;

  public toggle(nearWater: boolean): { ok: boolean; message: string } {
    if (this.active) {
      this.active = false;
      this.phase = 'idle';
      this.timer = 0;
      return { ok: true, message: 'Balıkçılık modu kapatıldı.' };
    }
    if (!nearWater) {
      return { ok: false, message: 'Balık tutmak için güneydeki sahil iskelesine git!' };
    }
    this.active = true;
    this.phase = 'idle';
    return { ok: true, message: 'Olta hazır! Space ile oltayı Boğaz sularına at.' };
  }

  public pressSpace(rng: () => number = Math.random): {
    action: 'cast' | 'caught' | 'missed' | 'early' | 'noop';
    catchResult?: { itemType: CatchType; label: string };
    message: string;
  } {
    if (!this.active) return { action: 'noop', message: '' };
    if (this.phase === 'idle') {
      this.phase = 'waiting';
      this.timer = 3.0 + rng() * 3.0; // 3..6s wait
      return { action: 'cast', message: 'Olta atıldı... Balık vurmasını bekle!' };
    }
    if (this.phase === 'waiting') {
      this.phase = 'idle';
      this.timer = 0;
      return { action: 'early', message: 'Çok erken çektin! Balık kaçtı.' };
    }
    if (this.phase === 'biting') {
      const catchResult = rollFishCatch(rng);
      this.lastCatch = catchResult.label;
      this.phase = 'idle';
      this.timer = 0;
      return {
        action: 'caught',
        catchResult,
        message: `Tebrikler! ${catchResult.label} yakaladın!`,
      };
    }
    return { action: 'noop', message: '' };
  }

  public tick(dt: number, rng: () => number = Math.random): 'bite_started' | 'missed' | null {
    if (!this.active || this.phase === 'idle') return null;
    this.timer -= dt;
    if (this.phase === 'waiting' && this.timer <= 0) {
      this.phase = 'biting';
      this.biteWindow = 1.5 + rng() * 1.3; // 1.5..2.8s window
      this.timer = this.biteWindow;
      return 'bite_started';
    }
    if (this.phase === 'biting' && this.timer <= 0) {
      this.phase = 'idle';
      this.timer = 0;
      return 'missed';
    }
    return null;
  }
}
