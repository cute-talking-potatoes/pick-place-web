import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { MapPin, Search } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import { TopNav } from '../components/TopNav';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { getPlaceList } from '../api/placeList';

const sorts = [
  { value: 'NEWEST', label: '최신순' },
  { value: 'OLDEST', label: '오래된순' },
  { value: 'NAME', label: '이름순' },
];

function readablePage(value) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page >= 0 ? page : 0;
}

export function SpotsListPage() {
  const [params, setParams] = useSearchParams();
  const tab = ['visited', 'bookmarks'].includes(params.get('tab')) ? params.get('tab') : 'all';
  const keyword = params.get('keyword')?.trim() || '';
  const region = params.get('region')?.trim() || '';
  const requestedSort = params.get('sort');
  const sort = sorts.some((item) => item.value === requestedSort) ? requestedSort : 'NEWEST';
  const page = readablePage(params.get('page'));
  const [retryCount, setRetryCount] = useState(0);
  const requestKey = JSON.stringify([keyword, region, sort, page, retryCount]);
  const [response, setResponse] = useState({ key: null, result: null, error: '' });

  useEffect(() => {
    if (tab !== 'all') return;
    let active = true;
    getPlaceList({ keyword, region, sort, page }).then((data) => {
      if (active) setResponse({ key: requestKey, result: data, error: '' });
    }).catch((failure) => {
      if (active) setResponse({ key: requestKey, result: null, error: failure.message });
    });
    return () => { active = false; };
  }, [tab, keyword, region, sort, page, requestKey]);

  function changeParams(changes) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (value == null || value === '') next.delete(key);
        else next.set(key, String(value));
      }
      return next;
    });
  }

  function search(event) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    changeParams({ keyword: String(form.get('keyword') || '').trim(), region: String(form.get('region') || '').trim(), page: null });
  }

  const loading = tab === 'all' && response.key !== requestKey;
  const error = response.key === requestKey ? response.error : '';
  const result = response.key === requestKey ? response.result : null;
  const items = result?.items || [];

  return <div className="min-h-screen bg-gray-50 pb-20 lg:pb-4">
    <TopNav title="📍 스팟 리스트" showBack />
    <main className="pt-14">
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-5">
        <Tabs value={tab} onValueChange={(value) => changeParams({ tab: value === 'all' ? null : value })}>
          <TabsList className="grid grid-cols-3 w-full h-auto bg-white p-1">
            <TabsTrigger value="all" className="py-3">전체 스팟</TabsTrigger>
            <TabsTrigger value="visited" className="py-3">방문 기록</TabsTrigger>
            <TabsTrigger value="bookmarks" className="py-3">북마크</TabsTrigger>
          </TabsList>

          <TabsContent value="all" className="space-y-5">
            <form key={`${keyword}\u0000${region}`} aria-label="스팟 검색" onSubmit={search} className="bg-white rounded-2xl shadow-sm p-4 grid gap-3 sm:grid-cols-[1fr_1fr_auto]">
              <Input name="keyword" aria-label="스팟 이름 또는 설명" defaultValue={keyword}
                placeholder="스팟 이름, 설명, 주소 검색" />
              <Input name="region" aria-label="지역" defaultValue={region} placeholder="지역 또는 주소" />
              <Button type="submit" className="bg-[#6F8C67] hover:bg-[#5e7957]"><Search className="size-4 mr-2" />검색</Button>
            </form>

            <div className="flex items-center justify-between gap-3">
              <p role="status" className="text-sm text-gray-600">{!loading && !error && result ? `총 ${result.totalElements}개 스팟` : '스팟 목록'}</p>
              <select aria-label="정렬" value={sort} onChange={(event) => changeParams({ sort: event.target.value, page: null })}
                className="h-10 rounded-lg border border-gray-200 bg-white px-3 text-sm text-gray-700">
                {sorts.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
              </select>
            </div>

            {loading ? <p role="status" className="bg-white rounded-2xl p-8 text-center text-gray-600">스팟을 불러오는 중이에요.</p>
              : error ? <div className="bg-white rounded-2xl p-8 text-center">
                <p role="alert" className="text-red-600 mb-4">{error}</p>
                <Button type="button" variant="outline" onClick={() => setRetryCount((count) => count + 1)}>다시 시도</Button>
              </div> : items.length === 0 ? <div className="bg-white rounded-2xl p-8 text-center">
                <h2 className="font-semibold text-gray-900">{keyword || region ? '검색 결과가 없어요.' : '등록된 스팟이 없어요.'}</h2>
                <p className="text-sm text-gray-600 mt-2">{keyword || region ? '다른 검색어나 지역을 입력해 보세요.' : '새 스팟이 등록되면 여기에서 볼 수 있어요.'}</p>
              </div> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {items.map((place) => <Link key={place.plSrl} to={`/spot/${place.plSrl}`}
                  className="block bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow focus-visible:outline-2 focus-visible:outline-[#6F8C67]">
                  <div className="h-48 bg-[#EEF5E8]">
                    {place.coverImageUrl ? <img src={place.coverImageUrl} alt="" className="w-full h-full object-cover" />
                      : <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">등록된 사진이 없어요</div>}
                  </div>
                  <div className="p-4 space-y-2">
                    <h2 className="font-bold text-lg text-gray-900 line-clamp-1">{place.plNm}</h2>
                    <p className="text-sm text-gray-600 line-clamp-2">{place.plDesc || '소개가 아직 등록되지 않았어요.'}</p>
                    <p className="flex items-start gap-1 text-sm text-gray-500"><MapPin className="size-4 mt-0.5 shrink-0" />
                      <span className="line-clamp-1">{[place.plAddr1, place.plAddr2].filter(Boolean).join(' ') || '주소 정보 없음'}</span></p>
                  </div>
                </Link>)}
              </div>}

            {!loading && !error && result && result.totalPages > 1 && <nav aria-label="스팟 페이지" className="flex items-center justify-center gap-4 pt-2">
              <Button type="button" variant="outline" disabled={page === 0} onClick={() => changeParams({ page: page - 1 })}>이전</Button>
              <span className="text-sm text-gray-600">{result.page + 1} / {result.totalPages}</span>
              <Button type="button" variant="outline" disabled={!result.hasNext} onClick={() => changeParams({ page: page + 1 })}>다음</Button>
            </nav>}
          </TabsContent>

          <TabsContent value="visited" className="bg-white rounded-2xl p-8 text-center">
            <h2 className="font-semibold text-gray-900">방문 기록은 준비 중이에요.</h2>
            <p className="text-sm text-gray-600 mt-2">곧 방문한 스팟을 이곳에서 확인할 수 있어요.</p>
          </TabsContent>
          <TabsContent value="bookmarks" className="bg-white rounded-2xl p-8 text-center">
            <h2 className="font-semibold text-gray-900">북마크는 준비 중이에요.</h2>
            <p className="text-sm text-gray-600 mt-2">곧 저장한 스팟을 이곳에서 확인할 수 있어요.</p>
          </TabsContent>
        </Tabs>
      </div>
    </main>
    <BottomNav />
  </div>;
}
