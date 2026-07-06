'use client';

import { useEffect, useState, useMemo, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { JokerId } from '@/types/game';
import { calcScoreWithDiscards } from '@/lib/handEvaluator';
import { cardFromId } from '@/lib/cards';
import { JOKER_DEFS } from '@/lib/jokers';
import HandDisplay from '@/components/game/HandDisplay';
import ScorePreview from '@/components/game/ScorePreview';
import JokerCard from '@/components/game/JokerCard';

interface MatchRow {
  id: string;
  host_id: string;
  total_rounds: number;
  current_round: number;
  elimination_mode: string;
  joker_mode: string;
  round_target_scores: number[];
  discard_limit: number;
  joker_pool: string[];
  players: string[];
  phase: string;
}

interface PlayerStateRow {
  player_id: string;
  player_name: string;
  round: number;
  hand: string[];
  discards_left: number;
  has_played: boolean;
  round_score: number;
  round_hand: string | null;
  total_score: number;
  jokers: string[];
  eliminated: boolean;
}

interface DraftRow {
  round: number;
  ranking_order: string[];
  draft_offers: string[];
  draft_turn_index: number;
  draft_picks: Record<string, string | null>;
  joker_mode?: string;
}

function getPlayerId(): string {
  if (typeof window === 'undefined') return '';
  let id = localStorage.getItem('poker_player_id');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('poker_player_id', id); }
  return id;
}
function getPlayerName(): string {
  if (typeof window === 'undefined') return '';
  return localStorage.getItem('poker_player_name') ?? '플레이어';
}

export default function RoomPage() {
  const params = useParams();
  const matchId = params.matchId as string;
  const router = useRouter();
  const playerId = useMemo(() => getPlayerId(), []);
  const [playerName, setPlayerName] = useState(() => getPlayerName());
  const [nameInput, setNameInput] = useState('');
  const [nameConfirmed, setNameConfirmed] = useState(() => !!getPlayerName());

  const [match, setMatch] = useState<MatchRow | null>(null);
  const [myState, setMyState] = useState<PlayerStateRow | null>(null);
  const [allStates, setAllStates] = useState<PlayerStateRow[]>([]);
  const [draft, setDraft] = useState<DraftRow | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [lastResult, setLastResult] = useState<ReturnType<typeof calcScoreWithDiscards> | null>(null);

  function confirmName() {
    const name = nameInput.trim();
    if (!name) return;
    localStorage.setItem('poker_player_name', name);
    setPlayerName(name);
    setNameConfirmed(true);
  }

  const fetchAll = useCallback(async () => {
    const [{ data: m }, { data: ps }, { data: ds }] = await Promise.all([
      supabase.from('matches').select('*').eq('id', matchId).single(),
      supabase.from('player_states').select('*').eq('match_id', matchId),
      supabase.from('draft_states').select('*').eq('match_id', matchId).order('round', { ascending: false }).limit(1),
    ]);
    if (m) setMatch(m as MatchRow);
    if (ps) {
      const round = (m as MatchRow)?.current_round ?? 1;
      const roundStates = (ps as PlayerStateRow[]).filter(s => s.round === round);
      setAllStates(roundStates);
      const mine = roundStates.find(s => s.player_id === playerId);
      if (mine) setMyState(mine);
    }
    if (ds && ds.length > 0) setDraft(ds[0] as DraftRow);
  }, [matchId, playerId]);

  // Initial join + fetch (only after name is confirmed)
  useEffect(() => {
    if (!nameConfirmed) return;
    async function joinAndFetch() {
      await fetch('/api/match/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, playerId, playerName }),
      });
      await fetchAll();
    }
    joinAndFetch();
  }, [matchId, playerId, playerName, nameConfirmed, fetchAll]);

  // Realtime subscriptions
  useEffect(() => {
    const channel = supabase
      .channel(`room:${matchId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` },
        () => fetchAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'player_states', filter: `match_id=eq.${matchId}` },
        () => fetchAll())
      .on('postgres_changes', { event: '*', schema: 'public', table: 'draft_states', filter: `match_id=eq.${matchId}` },
        () => fetchAll())
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [matchId, fetchAll]);

  function toggleCard(id: string) {
    if (!myState || myState.has_played) return;
    setSelected(prev => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function handleStart() {
    await supabase.from('matches').update({ phase: 'playing' }).eq('id', matchId);
  }

  async function handleDiscard() {
    if (!myState || selected.size === 0 || loading) return;
    setLoading(true);
    await fetch('/api/match/discard', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId, playerId, cardIds: [...selected] }),
    });
    setSelected(new Set());
    setLoading(false);
    await fetchAll();
  }

  async function handlePlay() {
    if (!myState || selected.size === 0 || loading) return;
    setLoading(true);
    const res = await fetch('/api/match/play', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId, playerId, cardIds: [...selected] }),
    });
    const data = await res.json();
    if (data.result) setLastResult(data.result);
    setSelected(new Set());
    setLoading(false);
    await fetchAll();
  }

  async function handleLeave() {
    await fetch('/api/match/leave', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId, playerId }),
    });
    router.push('/');
  }

  async function handleDraftPick(jokerId: string) {
    if (!draft || loading) return;
    const currentPicker = draft.ranking_order[draft.draft_turn_index];
    if (currentPicker !== playerId) return;
    setLoading(true);
    await fetch('/api/match/draft', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId, playerId, jokerId }),
    });
    setLoading(false);
    await fetchAll();
  }

  const hand = useMemo(
    () => (myState?.hand ?? []).map(id => cardFromId(id)),
    [myState]
  );
  const selectedCards = useMemo(
    () => hand.filter(c => selected.has(c.id)),
    [hand, selected]
  );
  const discardsUsed = myState ? (match?.discard_limit ?? 3) - myState.discards_left : 0;

  if (!nameConfirmed) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-900 to-emerald-950 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-8 max-w-sm w-full shadow-2xl text-center">
          <div className="text-4xl mb-3">🃏</div>
          <h2 className="text-xl font-bold mb-1">닉네임 설정</h2>
          <p className="text-gray-400 text-sm mb-4">방 코드: <span className="font-mono font-bold text-purple-700">{matchId}</span></p>
          <input
            value={nameInput}
            onChange={e => setNameInput(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && confirmName()}
            placeholder="닉네임 입력"
            className="w-full border rounded-lg px-3 py-2 text-sm mb-3 focus:outline-none focus:ring-2 focus:ring-green-400"
            maxLength={12}
            autoFocus
          />
          <button
            onClick={confirmName}
            disabled={!nameInput.trim()}
            className="w-full py-3 bg-green-500 text-white rounded-xl font-bold disabled:opacity-40"
          >
            참가하기
          </button>
        </div>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-900 to-emerald-950 flex items-center justify-center text-white">
        <div className="text-center">
          <div className="text-4xl mb-4 animate-pulse">🃏</div>
          <div>방 로딩 중...</div>
        </div>
      </div>
    );
  }

  // === LOBBY ===
  if (match.phase === 'lobby') {
    return (
      <div className="min-h-screen bg-gradient-to-br from-green-900 to-emerald-950 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
          <div className="flex justify-between items-center mb-1">
            <h2 className="text-xl font-bold">방 코드</h2>
            <button onClick={handleLeave} className="text-sm text-gray-400 hover:text-gray-600">나가기</button>
          </div>
          <div className="text-4xl font-mono font-bold text-center text-purple-700 mb-4 tracking-widest">
            {matchId}
          </div>
          <div className="text-sm text-gray-500 text-center mb-4">
            총 {match.total_rounds}라운드 · 버리기 {match.discard_limit}회
          </div>
          <div className="mb-4">
            <div className="text-sm font-semibold text-gray-600 mb-2">참가자 ({match.players.length}명)</div>
            {allStates.map(s => (
              <div key={s.player_id} className="flex items-center gap-2 py-1">
                <span className="w-2 h-2 rounded-full bg-green-500" />
                <span className={s.player_id === playerId ? 'font-bold' : ''}>{s.player_name}</span>
                {s.player_id === match.host_id && <span className="text-xs text-yellow-600">방장</span>}
              </div>
            ))}
          </div>
          {match.host_id === playerId && (
            <button
              onClick={handleStart}
              disabled={match.players.length < 1}
              className="w-full py-3 bg-green-500 text-white rounded-xl font-bold disabled:opacity-40"
            >
              게임 시작
            </button>
          )}
          {match.host_id !== playerId && (
            <div className="text-center text-gray-400 text-sm">방장이 시작하기를 기다리는 중...</div>
          )}
        </div>
      </div>
    );
  }

  // === DRAFT ===
  if (match.phase === 'draft' && draft) {
    const isCommon = (draft.joker_mode ?? match.joker_mode) === 'common';
    const picker1st = draft.ranking_order[0];
    const myPick = draft.draft_picks[playerId];
    const currentPicker = isCommon ? picker1st : draft.ranking_order[draft.draft_turn_index];
    const isMyTurn = currentPicker === playerId;
    const pickerState = allStates.find(s => s.player_id === currentPicker);
    const commonPicked = isCommon ? (draft.draft_picks[picker1st] ?? null) : null;

    return (
      <div className="min-h-screen bg-gradient-to-br from-purple-900 to-indigo-950 flex flex-col items-center p-4 gap-4">
        <div className="text-white text-center relative w-full max-w-lg">
          <button onClick={handleLeave} className="absolute right-0 top-0 text-xs text-white/50 hover:text-white/80">나가기</button>
          <div className="text-xl font-bold">
            {isCommon ? '🤝 공통 조커 선택' : '🃏 조커 드래프트'}
          </div>
          <div className="text-sm opacity-80">라운드 {draft.round} 종료</div>
        </div>

        {/* 라운드 결과 + 족보 공개 */}
        <div className="w-full max-w-lg bg-white/10 rounded-xl p-3">
          <div className="text-white text-sm font-semibold mb-2">이번 라운드 결과</div>
          {draft.ranking_order.map((pid, i) => {
            const s = allStates.find(st => st.player_id === pid);
            return (
              <div key={pid} className="flex justify-between items-center text-white py-1.5 border-b border-white/10 last:border-b-0">
                <div className="flex items-center gap-2">
                  <span className="text-white/50 text-sm w-5">{i + 1}</span>
                  <span>{s?.player_name ?? pid.slice(0, 6)}</span>
                  {s?.round_hand && (
                    <span className="text-xs bg-white/20 px-1.5 py-0.5 rounded text-purple-200">{s.round_hand}</span>
                  )}
                </div>
                <span className="font-bold text-yellow-300">{s?.round_score.toLocaleString() ?? 0} pts</span>
              </div>
            );
          })}
        </div>

        {/* 공통 모드: 1등만 픽, 나머지 대기 / 드래프트 모드: 순번 표시 */}
        {isCommon ? (
          commonPicked ? (
            <div className="w-full max-w-lg text-center">
              <div className="text-white/80 text-sm mb-2">이번 라운드 공통 조커 — 전원 적용</div>
              <div className="flex justify-center">
                <JokerCard jokerId={commonPicked as JokerId} />
              </div>
            </div>
          ) : (
            <>
              <div className={`w-full max-w-lg rounded-xl p-3 text-center font-bold ${isMyTurn ? 'bg-yellow-500 text-white' : 'bg-white/10 text-white'}`}>
                {isMyTurn
                  ? '👑 1등! 공통 조커를 골라주세요'
                  : `👑 ${pickerState?.player_name ?? '1등'} 선택 중...`}
              </div>
              {isMyTurn && (
                <div className="flex flex-wrap justify-center gap-3">
                  {draft.draft_offers.map(jid => (
                    <JokerCard
                      key={jid}
                      jokerId={jid as JokerId}
                      onClick={() => handleDraftPick(jid)}
                    />
                  ))}
                </div>
              )}
            </>
          )
        ) : (
          <>
            <div className={`w-full max-w-lg rounded-xl p-3 text-center font-bold ${isMyTurn ? 'bg-yellow-500 text-white' : 'bg-white/10 text-white'}`}>
              {isMyTurn ? '🎯 내 차례입니다! 조커를 선택하세요' : `${pickerState?.player_name ?? '?'} 선택 중...`}
            </div>
            {myPick == null ? (
              <div className="flex flex-wrap justify-center gap-3">
                {draft.draft_offers.map(jid => {
                  const alreadyTaken = Object.values(draft.draft_picks).some(p => p === jid);
                  if (alreadyTaken) return null;
                  return (
                    <JokerCard
                      key={jid}
                      jokerId={jid as JokerId}
                      onClick={isMyTurn ? () => handleDraftPick(jid) : undefined}
                    />
                  );
                })}
              </div>
            ) : (
              <div className="text-white text-center">
                <div className="text-sm mb-2">내가 선택한 조커:</div>
                <JokerCard jokerId={myPick as JokerId} />
              </div>
            )}
          </>
        )}
      </div>
    );
  }

  // === FINISHED ===
  if (match.phase === 'finished') {
    const sorted = [...allStates].sort((a, b) => b.total_score - a.total_score);
    return (
      <div className="min-h-screen bg-gradient-to-br from-yellow-900 to-amber-950 flex flex-col items-center justify-center p-4 gap-4">
        <div className="text-white text-3xl font-bold">🏆 게임 종료</div>
        <div className="w-full max-w-sm bg-white rounded-2xl p-6 shadow-2xl">
          {sorted.map((s, i) => (
            <div key={s.player_id} className={`flex justify-between items-center py-2 border-b last:border-b-0 ${i === 0 ? 'text-yellow-700 font-bold text-lg' : ''}`}>
              <span>{i + 1}위 {s.player_name} {i === 0 ? '👑' : ''}</span>
              <span>{s.total_score.toLocaleString()} pts</span>
            </div>
          ))}
        </div>
        <button onClick={handleLeave} className="text-white/60 hover:text-white text-sm">나가기</button>
      </div>
    );
  }

  // === PLAYING ===
  const targetScore = match.round_target_scores[match.current_round - 1] ?? 0;
  const playedCount = allStates.filter(s => s.has_played).length;

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-900 to-emerald-950 flex flex-col items-center p-3 gap-3">
      {/* Header */}
      <div className="w-full max-w-lg bg-white/10 rounded-xl p-3 text-white">
        <div className="flex justify-between items-center">
          <span className="text-sm">라운드 {match.current_round} / {match.total_rounds}</span>
          <div className="flex items-center gap-3">
            {targetScore > 0 && <span className="text-yellow-300 font-bold">목표: {targetScore.toLocaleString()}</span>}
            <button onClick={handleLeave} className="text-xs text-white/50 hover:text-white/80">나가기</button>
          </div>
        </div>
        <div className="flex justify-between mt-1 text-sm">
          <span>버리기: {myState?.discards_left ?? 0}회 남음</span>
          <span>{playedCount} / {match.players.length}명 완료</span>
        </div>
      </div>

      {/* My jokers */}
      {(myState?.jokers ?? []).length > 0 && (
        <div className="w-full max-w-lg">
          <div className="flex flex-wrap gap-2">
            {(myState!.jokers as JokerId[]).map(jid => (
              <JokerCard key={jid} jokerId={jid} compact />
            ))}
          </div>
        </div>
      )}

      {/* 전체 플레이어 현황 */}
      <div className="w-full max-w-lg flex gap-2 flex-wrap">
        {[...allStates].sort((a, b) => b.total_score - a.total_score).map((s, i) => (
          <div key={s.player_id} className={`rounded-lg px-3 py-2 text-white text-xs ${s.player_id === playerId ? 'bg-white/20 ring-1 ring-white/40' : 'bg-white/10'}`}>
            <div className="font-semibold">{i + 1}. {s.player_name}</div>
            <div className={s.has_played ? 'text-green-300' : 'text-gray-300'}>
              {s.has_played ? `완료 ${s.round_score.toLocaleString()}pts` : '진행 중...'}
            </div>
            <div className="text-yellow-300 font-bold">{s.total_score.toLocaleString()} pts</div>
          </div>
        ))}
      </div>

      {/* Last result */}
      {myState?.has_played && lastResult && (
        <div className="w-full max-w-lg bg-green-500/80 rounded-xl p-3 text-white text-center">
          <div className="font-bold text-lg">{lastResult.label}</div>
          <div className="text-2xl font-bold">{lastResult.finalScore.toLocaleString()} pts</div>
          {match.elimination_mode === 'targetScore' && targetScore > 0 && (
            <div className={lastResult.finalScore >= targetScore ? 'text-white' : 'text-red-200'}>
              {lastResult.finalScore >= targetScore ? '✓ 목표 달성' : '✗ 목표 미달'}
            </div>
          )}
        </div>
      )}

      {/* Score preview */}
      {!myState?.has_played && (
        <div className="w-full max-w-lg bg-white rounded-xl p-3">
          <ScorePreview
            selectedCards={selectedCards}
            jokers={(myState?.jokers ?? []) as JokerId[]}
            discardsUsed={discardsUsed}
          />
        </div>
      )}

      {/* Hand */}
      <div className="w-full max-w-lg bg-white/10 rounded-xl">
        <HandDisplay
          hand={hand}
          selectedIds={selected}
          onToggle={toggleCard}
          disabled={myState?.has_played ?? true}
        />
      </div>

      {/* Action buttons */}
      {myState && !myState.has_played && (
        <div className="flex gap-3 w-full max-w-lg">
          <button
            onClick={handleDiscard}
            disabled={selected.size === 0 || (myState.discards_left ?? 0) <= 0 || loading}
            className="flex-1 py-3 rounded-xl bg-gray-600 text-white font-bold disabled:opacity-40 active:scale-95 transition-transform"
          >
            버리기 ({myState.discards_left}회)
          </button>
          <button
            onClick={handlePlay}
            disabled={selected.size === 0 || loading}
            className="flex-1 py-3 rounded-xl bg-yellow-500 text-white font-bold disabled:opacity-40 active:scale-95 transition-transform shadow-lg"
          >
            플레이 ▶
          </button>
        </div>
      )}

      {myState?.has_played && (
        <div className="text-white/60 text-sm">다른 플레이어를 기다리는 중...</div>
      )}
    </div>
  );
}
