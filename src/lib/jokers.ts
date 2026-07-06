import { JokerId, JokerDef } from '@/types/game';

export const JOKER_DEFS: Record<JokerId, JokerDef> = {
  j01: { id: 'j01', name: '페어 마스터',      description: '원페어 이상 낼 때 Mult +3' },
  j02: { id: 'j02', name: '트리플 헌터',      description: '트리플 이상 낼 때 Mult ×1.5' },
  j03: { id: 'j03', name: '플러시 프리크',    description: '플러시 낼 때 Mult +8' },
  j04: { id: 'j04', name: '스트레이트 워커',  description: '스트레이트 낼 때 Mult +8' },
  j05: { id: 'j05', name: '풀하우스 로열티',  description: '풀하우스 낼 때 Mult ×2' },
  j06: { id: 'j06', name: '하트 컬렉터',      description: '낸 카드 중 하트 1장당 Chips +5' },
  j07: { id: 'j07', name: '다이아몬드 디렉터',description: '낸 카드 중 다이아 1장당 Chips +5' },
  j08: { id: 'j08', name: '스페이드 스나이퍼',description: '낸 카드 중 스페이드 1장당 Mult +1' },
  j09: { id: 'j09', name: '클로버 클라이머',  description: '낸 카드 중 클로버 1장당 Mult +1' },
  j10: { id: 'j10', name: '모노크롬',          description: '낸 카드가 전부 같은 무늬면 Mult ×2' },
  j11: { id: 'j11', name: '그림카드 로열',    description: 'J/Q/K 1장당 Chips +10' },
  j12: { id: 'j12', name: '에이스 하이',      description: '에이스 1장당 Mult +2' },
  j13: { id: 'j13', name: '낮은 숫자꾼',      description: '2~6짜리 카드만 냈으면 Chips +30' },
  j14: { id: 'j14', name: '알뜰 살림꾼',      description: '버리기 0회 사용 후 플레이하면 Mult ×1.5' },
  j15: { id: 'j15', name: '막판 스퍼트',      description: '버리기 2회 이상 사용 후 플레이하면 Chips +20' },
  j16: { id: 'j16', name: '미니멀리스트',     description: '2장 이하로 플레이해도 Mult +5' },
  j17: { id: 'j17', name: '올인 도박꾼',      description: '5장 모두 쓰는 족보일 때만 Mult ×3' },
  j18: { id: 'j18', name: '레드 유니티',      description: '하트+다이아를 같은 무늬로 취급 (플러시 판정)' },
  j19: { id: 'j19', name: '블랙 유니티',      description: '클로버+스페이드를 같은 무늬로 취급 (플러시 판정)' },
  j20: { id: 'j20', name: '레드 파워',        description: '낸 카드가 전부 레드이면 Mult ×2' },
  j21: { id: 'j21', name: '블랙 파워',        description: '낸 카드가 전부 블랙이면 Mult ×2' },
};

export const ALL_JOKER_IDS = Object.keys(JOKER_DEFS) as JokerId[];

export function makeJokerPool(): JokerId[] {
  // Shuffle all 21 jokers for a match pool
  const pool = [...ALL_JOKER_IDS];
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pool;
}
