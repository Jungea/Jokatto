'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { EliminationMode, JokerMode } from '@/types/game';

function getOrCreatePlayerId(): string {
  let id = localStorage.getItem('poker_player_id');
  if (!id) { id = crypto.randomUUID(); localStorage.setItem('poker_player_id', id); }
  return id;
}

export default function LobbyPage() {
  const router = useRouter();
  const [playerName, setPlayerName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [totalRounds, setTotalRounds] = useState(5);
  const [eliminationMode, setEliminationMode] = useState<EliminationMode>('none');
  const [jokerMode, setJokerMode] = useState<JokerMode>('draft');
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<'create' | 'join'>('create');

  useEffect(() => {
    const saved = localStorage.getItem('poker_player_name');
    if (saved) setPlayerName(saved);
  }, []);

  function saveName(name: string) {
    setPlayerName(name);
    localStorage.setItem('poker_player_name', name);
  }

  async function handleCreate() {
    if (!playerName.trim()) return;
    setLoading(true);
    const playerId = getOrCreatePlayerId();
    const res = await fetch('/api/match', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        hostId: playerId,
        hostName: playerName.trim(),
        totalRounds,
        eliminationMode,
        jokerMode,
        discardLimit: 3,
      }),
    });
    const data = await res.json();
    setLoading(false);
    if (data.matchId) router.push(`/room/${data.matchId}`);
  }

  async function handleJoin() {
    if (!playerName.trim() || !joinCode.trim()) return;
    setLoading(true);
    const playerId = getOrCreatePlayerId();
    const code = joinCode.trim().toUpperCase();
    const res = await fetch('/api/match/join', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ matchId: code, playerId, playerName: playerName.trim() }),
    });
    const data = await res.json();
    setLoading(false);
    if (data.matchId) router.push(`/room/${data.matchId}`);
    else alert('방을 찾을 수 없습니다');
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-green-900 to-emerald-950 flex items-center justify-center p-4">
      <div className="bg-white rounded-2xl p-6 max-w-sm w-full shadow-2xl">
        <h1 className="text-2xl font-bold text-center mb-4">🃏 포커 멀티</h1>

        {/* Name input */}
        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">닉네임</label>
          <input
            value={playerName}
            onChange={e => saveName(e.target.value)}
            placeholder="닉네임 입력"
            className="w-full border rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-green-400"
            maxLength={12}
          />
        </div>

        {/* Tabs */}
        <div className="flex mb-4 rounded-lg overflow-hidden border">
          {(['create', 'join'] as const).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`flex-1 py-2 text-sm font-semibold transition-colors ${tab === t ? 'bg-green-500 text-white' : 'bg-white text-gray-600'}`}
            >
              {t === 'create' ? '방 만들기' : '참가하기'}
            </button>
          ))}
        </div>

        {tab === 'create' && (
          <div className="flex flex-col gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">라운드 수</label>
              <select
                value={totalRounds}
                onChange={e => setTotalRounds(Number(e.target.value))}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              >
                {[3,5,7,10].map(n => <option key={n} value={n}>{n}라운드</option>)}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">탈락 시스템</label>
              <select
                value={eliminationMode}
                onChange={e => setEliminationMode(e.target.value as EliminationMode)}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              >
                <option value="none">탈락 없음</option>
                <option value="targetScore">목표 점수 탈락</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">조커 모드</label>
              <select
                value={jokerMode}
                onChange={e => setJokerMode(e.target.value as JokerMode)}
                className="w-full border rounded-lg px-3 py-2 text-sm"
              >
                <option value="draft">드래프트 — 순위별로 각자 픽</option>
                <option value="common">공통 — 1등이 골라 전원 적용</option>
              </select>
            </div>
            <button
              onClick={handleCreate}
              disabled={!playerName.trim() || loading}
              className="w-full py-3 bg-green-500 text-white rounded-xl font-bold disabled:opacity-40"
            >
              {loading ? '생성 중...' : '방 만들기'}
            </button>
          </div>
        )}

        {tab === 'join' && (
          <div className="flex flex-col gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">방 코드</label>
              <input
                value={joinCode}
                onChange={e => setJoinCode(e.target.value.toUpperCase())}
                placeholder="예: AB3D7X"
                className="w-full border rounded-lg px-3 py-2 text-sm font-mono tracking-widest uppercase focus:outline-none focus:ring-2 focus:ring-green-400"
                maxLength={6}
              />
            </div>
            <button
              onClick={handleJoin}
              disabled={!playerName.trim() || joinCode.length < 4 || loading}
              className="w-full py-3 bg-blue-500 text-white rounded-xl font-bold disabled:opacity-40"
            >
              {loading ? '참가 중...' : '참가하기'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
