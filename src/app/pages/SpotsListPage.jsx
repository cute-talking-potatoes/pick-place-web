import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { MapPin, Search } from 'lucide-react';
import { BottomNav } from '../components/BottomNav';
import { TopNav } from '../components/TopNav';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { categories, photoStyles, timePreferences } from '../data/mockData';
import { getPlaceList, getPlaceRecommendations, PLACE_LIST_PAGE_SIZE } from '../api/placeList';

const sorts = [
  { value: 'NEWEST', label: '최신순' },
  { value: 'OLDEST', label: '오래된순' },
  { value: 'NAME', label: '이름순' },
];

// The API rejects offsets at or above the maximum signed 32-bit integer.
const MAX_PLACE_LIST_PAGE = Math.floor((2_147_483_647 - 1) / PLACE_LIST_PAGE_SIZE);

function readablePage(value) {
  const page = Number(value);
  return Number.isSafeInteger(page) && page >= 0 && page <= MAX_PLACE_LIST_PAGE ? page : 0;
}

const tagGroups = [
  { key: 'background', label: '배경', options: categories },
  { key: 'timeSlot', label: '시간대', options: timePreferences },
  { key: 'style', label: '사진 스타일', options: photoStyles },
];

function PlaceCard({ place, recommended = false }) {
  const tags = recommended ? place.matchingTags : place.tags;
  return <Link to={`/spot/${place.plSrl}`} state={{ fromSpotList: true }}
    className="block bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-lg transition-shadow focus-visible:outline-2 focus-visible:outline-[#6F8C67]">
    <div className="h-48 bg-[#EEF5E8]">
      {place.coverImageUrl ? <img src={place.coverImageUrl} alt="" className="w-full h-full object-cover" />
        : <div className="w-full h-full flex items-center justify-center text-sm text-gray-500">등록된 사진이 없어요</div>}
    </div>
    <div className="p-4 space-y-2">
      {recommended && <p className="text-xs font-semibold text-[#53764C]">내 취향 {place.matchCount}개 일치</p>}
      <h2 className="font-bold text-lg text-gray-900 line-clamp-1">{place.plNm}</h2>
      <p className="text-sm text-gray-600 line-clamp-2">{place.plDesc || '소개가 아직 등록되지 않았어요.'}</p>
      {tags?.length > 0 && <div className="flex flex-wrap gap-1.5" aria-label={recommended ? '일치한 취향' : '장소 태그'}>
        {tags.slice(0, 3).map((tag) => <span key={`${tag.category}:${tag.value}`}
          className="rounded-full bg-[#EEF5E8] px-2 py-0.5 text-xs text-[#53764C]">{tag.value}</span>)}
      </div>}
      <p className="flex items-start gap-1 text-sm text-gray-500"><MapPin className="size-4 mt-0.5 shrink-0" />
        <span className="line-clamp-1">{[place.plAddr1, place.plAddr2].filter(Boolean).join(' ') || '주소 정보 없음'}</span></p>
    </div>
  </Link>;
}

export function SpotsListPage() {
  const [params, setParams] = useSearchParams();
  const tab = ['recommended', 'visited', 'bookmarks'].includes(params.get('tab')) ? params.get('tab') : 'all';
  const keyword = params.get('keyword')?.trim() || '';
  const region = params.get('region')?.trim() || '';
  const requestedSort = params.get('sort');
  const sort = sorts.some((item) => item.value === requestedSort) ? requestedSort : 'NEWEST';
  const page = readablePage(params.get('page'));
  const filterKey = JSON.stringify({
    backgrounds: params.getAll('background').filter(Boolean),
    timeSlots: params.getAll('timeSlot').filter(Boolean),
    styles: params.getAll('style').filter(Boolean),
  });
  const selectedFilters = JSON.parse(filterKey);
  const hasFilters = Object.values(selectedFilters).some((values) => values.length > 0);
  const [retryCount, setRetryCount] = useState(0);
  const requestKey = JSON.stringify([keyword, region, sort, page, filterKey, retryCount]);
  const [response, setResponse] = useState({ key: null, result: null, error: '' });
  const [recommendationRetryCount, setRecommendationRetryCount] = useState(0);
  const recommendationKey = String(recommendationRetryCount);
  const [recommendation, setRecommendation] = useState({ key: null, result: null, error: '' });

  useEffect(() => {
    if (tab !== 'all') return;
    let active = true;
    getPlaceList({ keyword, region, sort, page, ...JSON.parse(filterKey) }).then((data) => {
      if (!active) return;
      // A saved URL can point past the end when matching places are removed.
      if (Number.isInteger(data?.totalPages) && page > Math.max(0, data.totalPages - 1)) {
        const lastPage = Math.max(0, data.totalPages - 1);
        setParams((current) => {
          const next = new URLSearchParams(current);
          if (lastPage === 0) next.delete('page');
          else next.set('page', String(lastPage));
          return next;
        }, { replace: true });
        return;
      }
      setResponse({ key: requestKey, result: data, error: '' });
    }).catch((failure) => {
      if (active) setResponse({ key: requestKey, result: null, error: failure.message });
    });
    return () => { active = false; };
  }, [tab, keyword, region, sort, page, filterKey, requestKey, setParams]);

  useEffect(() => {
    if (tab !== 'recommended') return;
    let active = true;
    getPlaceRecommendations().then((data) => {
      if (!active) return;
      if (!Array.isArray(data?.items)) {
        throw new Error('추천 장소를 불러오지 못했어요.');
      }
      setRecommendation({ key: recommendationKey, result: data, error: '' });
    }).catch((failure) => {
      if (active) setRecommendation({ key: recommendationKey, result: null, error: failure.message });
    });
    return () => { active = false; };
  }, [tab, recommendationKey]);

  function changeParams(changes) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      for (const [key, value] of Object.entries(changes)) {
        if (Array.isArray(value)) {
          next.delete(key);
          value.forEach((item) => next.append(key, item));
        } else if (value == null || value === '') next.delete(key);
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

  function toggleFilter(key, value) {
    const selected = params.getAll(key);
    changeParams({ [key]: selected.includes(value) ? selected.filter((item) => item !== value) : [...selected, value], page: null });
  }

  const loading = tab === 'all' && response.key !== requestKey;
  const error = response.key === requestKey ? response.error : '';
  const result = response.key === requestKey ? response.result : null;
  const items = result?.items || [];

  return <div className="min-h-screen bg-gray-50 pb-20 lg:pb-4">
    <TopNav title="📍 스팟 리스트" showBack />
    <main className="pt-14">
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-5">
        <Tabs value={tab} onValueChange={(value) => {
          changeParams({ tab: value === 'all' ? null : value });
          if (value === 'recommended') setRecommendationRetryCount((count) => count + 1);
        }}>
          <TabsList className="grid grid-cols-2 sm:grid-cols-4 w-full h-auto bg-white p-1">
            <TabsTrigger value="all" className="py-3">전체 스팟</TabsTrigger>
            <TabsTrigger value="recommended" className="py-3">취향 추천</TabsTrigger>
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

            <details className="rounded-2xl bg-white px-4 py-3 shadow-sm" open={hasFilters || undefined}>
              <summary className="cursor-pointer text-sm font-semibold text-gray-800">취향 태그로 좁히기{hasFilters ? ' · 선택됨' : ''}</summary>
              <div className="mt-4 space-y-4">
                {tagGroups.map((group) => <fieldset key={group.key}>
                  <legend className="mb-2 text-sm font-medium text-gray-700">{group.label}</legend>
                  <div className="flex flex-wrap gap-2">
                    {group.options.map((option) => {
                      const checked = params.getAll(group.key).includes(option.label);
                      return <label key={option.id} className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[#6F8C67] ${checked
                        ? 'border-[#6F8C67] bg-[#EEF5E8] text-[#405F39]' : 'border-gray-200 text-gray-600'}`}>
                        <input type="checkbox" className="sr-only" checked={checked}
                          onChange={() => toggleFilter(group.key, option.label)} />{option.label}
                      </label>;
                    })}
                  </div>
                </fieldset>)}
                {hasFilters && <Button type="button" variant="ghost" className="h-8 px-2 text-sm"
                  onClick={() => changeParams({ background: [], timeSlot: [], style: [], page: null })}>필터 초기화</Button>}
              </div>
            </details>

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
                <h2 className="font-semibold text-gray-900">{keyword || region || hasFilters ? '검색 결과가 없어요.' : '등록된 스팟이 없어요.'}</h2>
                <p className="text-sm text-gray-600 mt-2">{keyword || region || hasFilters ? '다른 검색어나 필터를 선택해 보세요.' : '새 스팟이 등록되면 여기에서 볼 수 있어요.'}</p>
              </div> : <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {items.map((place) => <PlaceCard key={place.plSrl} place={place} />)}
              </div>}

            {!loading && !error && result && result.totalPages > 1 && <nav aria-label="스팟 페이지" className="flex items-center justify-center gap-4 pt-2">
              <Button type="button" variant="outline" disabled={page === 0} onClick={() => changeParams({ page: page - 1 })}>이전</Button>
              <span className="text-sm text-gray-600">{result.page + 1} / {result.totalPages}</span>
              <Button type="button" variant="outline" disabled={!result.hasNext} onClick={() => changeParams({ page: page + 1 })}>다음</Button>
            </nav>}
          </TabsContent>

          <TabsContent value="recommended" className="space-y-5">
            <div className="rounded-2xl bg-white px-5 py-4 shadow-sm">
              <h2 className="text-lg font-semibold text-gray-900">내 취향에 맞는 스팟</h2>
              <p className="mt-1 text-sm text-gray-600">설정한 배경·시간대·스타일과 일치하는 장소를 보여드려요.</p>
            </div>
            {recommendation.key !== recommendationKey
              ? <p role="status" className="rounded-2xl bg-white p-8 text-center text-gray-600">추천 장소를 찾고 있어요.</p>
              : recommendation.error ? <div className="rounded-2xl bg-white p-8 text-center">
                <p role="alert" className="mb-4 text-red-600">{recommendation.error}</p>
                <Button type="button" variant="outline" onClick={() => setRecommendationRetryCount((count) => count + 1)}>다시 시도</Button>
              </div> : recommendation.result?.reason === 'NO_PREFERENCES' ? <div className="rounded-2xl bg-white p-8 text-center">
                <h3 className="font-semibold text-gray-900">아직 설정한 취향이 없어요.</h3>
                <p className="mt-2 text-sm text-gray-600">좋아하는 배경과 사진 스타일을 선택하면 맞는 장소를 찾을 수 있어요.</p>
                <Button asChild className="mt-5 bg-[#6F8C67] hover:bg-[#5e7957]"><Link to="/onboarding?from=spots">취향 설정하기</Link></Button>
              </div> : recommendation.result?.items?.length === 0 ? <div className="rounded-2xl bg-white p-8 text-center">
                <h3 className="font-semibold text-gray-900">일치하는 장소가 아직 없어요.</h3>
                <p className="mt-2 text-sm text-gray-600">취향 태그가 등록된 장소가 늘어나면 이곳에 표시돼요.</p>
              </div> : <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {recommendation.result?.items?.map((place) => <PlaceCard key={place.plSrl} place={place} recommended />)}
              </div>}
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
