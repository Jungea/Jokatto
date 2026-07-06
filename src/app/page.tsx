import Link from 'next/link';

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-br from-green-900 to-emerald-950 flex items-center justify-center p-4">
      <div className="text-center">
        <div className="text-7xl mb-4">🃏</div>
        <h1 className="text-4xl font-bold text-white mb-2">Jokatto</h1>
        <p className="text-green-300 mb-10 text-sm">족보를 만들어 점수를 겨루는 카드 게임</p>

        <div className="flex flex-col gap-4 max-w-xs mx-auto">
          <Link
            href="/single"
            className="py-4 px-8 bg-yellow-500 hover:bg-yellow-400 text-white rounded-2xl font-bold text-lg transition-colors shadow-lg"
          >
            싱글 플레이
          </Link>
          <Link
            href="/lobby"
            className="py-4 px-8 bg-purple-600 hover:bg-purple-500 text-white rounded-2xl font-bold text-lg transition-colors shadow-lg"
          >
            멀티 플레이
          </Link>
        </div>

        <p className="text-green-600 text-xs mt-10">
          8장 손패 · 버리기 3회 · 조커 21종
        </p>
      </div>
    </div>
  );
}
