import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router';
import { Camera, MapPin } from 'lucide-react';
import { getPlaceDetail, getPlaceReviews } from '../api/placeDetail';
import { TopNav } from '../components/TopNav';
import { Button } from '../components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';

function PlaceReviews({ placeId }) {
  const [page, setPage] = useState(0);
  const [retryKey, setRetryKey] = useState(0);
  const requestKey = `${placeId}:${page}:${retryKey}`;
  const [response, setResponse] = useState({ key: null, data: null, error: '' });

  useEffect(() => {
    let active = true;
    getPlaceReviews(placeId, page).then((data) => {
      if (!active) return;
      if (Number.isInteger(data?.totalPages) && page > Math.max(0, data.totalPages - 1)) {
        setPage(Math.max(0, data.totalPages - 1));
        return;
      }
      setResponse({ key: requestKey, data, error: '' });
    }).catch((failure) => {
      if (active) setResponse({ key: requestKey, data: null, error: failure.message });
    });
    return () => { active = false; };
  }, [placeId, page, requestKey]);

  if (response.key !== requestKey) return <p role="status" className="py-10 text-center text-gray-600">리뷰를 불러오는 중이에요.</p>;
  if (response.error) return <div className="py-10 text-center">
    <p role="alert" className="text-red-600">{response.error}</p>
    <Button type="button" variant="outline" className="mt-4" onClick={() => setRetryKey((key) => key + 1)}>다시 시도</Button>
  </div>;

  const reviews = response.data?.content || [];
  if (reviews.length === 0) return <p className="py-10 text-center text-gray-600">등록된 리뷰가 없어요.</p>;

  return <div className="space-y-4">
    {reviews.map((review) => <article key={review.plReviewSrl} className="border-b border-gray-100 pb-4 last:border-0 last:pb-0">
      <div className="flex items-center justify-between gap-3 text-sm">
        <span className="font-semibold text-gray-900">{review.nickname || '사용자'}</span>
        {review.plReviewRating != null && <span className="text-[#6F8C67]">★ {review.plReviewRating}</span>}
      </div>
      <p className="mt-2 whitespace-pre-wrap text-gray-700">{review.plReviewCont}</p>
      {review.plVisitedAt && <p className="mt-2 text-xs text-gray-500">방문 {String(review.plVisitedAt).slice(0, 10)}</p>}
    </article>)}
    {response.data.totalPages > 1 && <nav aria-label="리뷰 페이지" className="flex items-center justify-center gap-4 pt-2">
      <Button type="button" variant="outline" disabled={page === 0} onClick={() => setPage((value) => value - 1)}>이전</Button>
      <span className="text-sm text-gray-600">{response.data.page + 1} / {response.data.totalPages}</span>
      <Button type="button" variant="outline" disabled={!response.data.hasNext} onClick={() => setPage((value) => value + 1)}>다음</Button>
    </nav>}
  </div>;
}

function SpotDetailPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { id } = useParams();
  const [reloadKey, setReloadKey] = useState(0);
  const validId = /^[1-9]\d*$/.test(id ?? '');
  const requestKey = `${id}:${reloadKey}`;
  const [view, setView] = useState({ key: null, status: 'loading', place: null, message: '' });

  useEffect(() => {
    if (!validId) return;

    let active = true;
    getPlaceDetail(id).then((place) => {
      if (active) setView({ key: requestKey, status: 'ready', place, message: '' });
    }).catch((error) => {
      if (!active) return;
      const notFound = error.code === 'ERR_PLACE_NOT_FOUND' || error.status === 404;
      setView({
        key: requestKey,
        status: notFound ? 'not-found' : 'error',
        place: null,
        message: notFound ? '' : error.message,
      });
    });
    return () => { active = false; };
  }, [id, requestKey, validId]);

  const status = !validId ? 'not-found' : view.key === requestKey ? view.status : 'loading';
  const place = view.key === requestKey ? view.place : null;
  const message = view.key === requestKey ? view.message : '';
  const photos = Array.isArray(place?.photos)
    ? place.photos.filter((photo) => photo?.imageUrl)
    : [];
  const address = [place?.plAddr1, place?.plAddr2].filter(Boolean).join(' ');

  const goBack = () => {
    if (location.state?.fromSpotList === true) {
      navigate(-1);
    } else {
      navigate('/spots', { replace: true });
    }
  };

  return <div className="min-h-screen bg-gray-50 pb-8">
    <TopNav title="스팟 상세" showBack onBack={goBack} />
    <main className="pt-14">
      {status === 'loading' && <div role="status" className="mx-auto max-w-5xl px-4 py-20 text-center text-gray-600">장소 정보를 불러오는 중입니다.</div>}

      {status === 'not-found' && <div className="mx-auto max-w-5xl px-4 py-20 text-center">
        <h1 className="text-xl font-semibold text-gray-900">장소를 찾을 수 없습니다.</h1>
        <p className="mt-2 text-gray-600">삭제되었거나 주소가 올바르지 않은 장소입니다.</p>
        <Button asChild className="mt-6"><Link to="/spots">스팟 목록으로</Link></Button>
      </div>}

      {status === 'error' && <div role="alert" className="mx-auto max-w-5xl px-4 py-20 text-center">
        <h1 className="text-xl font-semibold text-gray-900">장소 정보를 불러오지 못했습니다.</h1>
        <p className="mt-2 text-gray-600">{message || '잠시 후 다시 시도해 주세요.'}</p>
        <Button className="mt-6" onClick={() => setReloadKey((key) => key + 1)}>다시 시도</Button>
      </div>}

      {status === 'ready' && place && <div className="mx-auto max-w-5xl">
        <div className="h-64 bg-[#EEF5E8] sm:h-80 lg:h-96">
          {photos.length > 0
            ? <img src={photos[0].imageUrl} alt={`${place.plNm} 대표 사진`} className="h-full w-full object-cover" />
            : <div className="flex h-full flex-col items-center justify-center gap-2 text-[#6F8C67]"><Camera className="h-10 w-10" aria-hidden="true" /><span>등록된 사진이 없습니다.</span></div>}
        </div>

        <div className="space-y-6 px-4 py-6">
          <header>
            <h1 className="text-2xl font-bold text-gray-900 sm:text-3xl">{place.plNm}</h1>
            {address && <p className="mt-2 flex items-start gap-2 text-gray-600"><MapPin className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" /><span>{address}</span></p>}
            <Button asChild className="mt-4 bg-[#6F8C67] hover:bg-[#5e7957]">
              <Link to={`/upload?source=server-spot&spotId=${place.plSrl}`}>사진 올리기</Link>
            </Button>
          </header>

          <Tabs key={id} defaultValue="info">
            <TabsList className="h-auto w-full bg-white p-1">
              <TabsTrigger value="info" className="py-2.5">정보</TabsTrigger>
              <TabsTrigger value="photos" className="py-2.5">사진{photos.length > 0 ? ` ${photos.length}` : ''}</TabsTrigger>
              <TabsTrigger value="reviews" className="py-2.5">리뷰</TabsTrigger>
            </TabsList>

            <TabsContent value="info" className="mt-4 space-y-4">
              <section className="rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-gray-900">장소 소개</h2>
                <p className="mt-3 whitespace-pre-wrap leading-relaxed text-gray-700">{place.plDesc || '등록된 소개가 없습니다.'}</p>
                {place.tags?.length > 0 && <div className="mt-4 flex flex-wrap gap-2" aria-label="장소 태그">
                  {place.tags.map((tag) => <span key={`${tag.category}:${tag.value}`}
                    className="rounded-full bg-[#EEF5E8] px-3 py-1 text-sm text-[#53764C]">{tag.value}</span>)}
                </div>}
              </section>
              <section className="rounded-2xl bg-white p-5 shadow-sm">
                <h2 className="text-lg font-semibold text-gray-900">위치 정보</h2>
                <p className="mt-3 text-gray-700">{address || '등록된 주소가 없습니다.'}</p>
                {place.plCd && <p className="mt-1 text-sm text-gray-500">우편번호 {place.plCd}</p>}
                {Number.isFinite(place.plLat) && Number.isFinite(place.plLng) && <p className="mt-2 text-sm text-gray-500">위도 {place.plLat}, 경도 {place.plLng}</p>}
              </section>
            </TabsContent>

            <TabsContent value="photos" className="mt-4 rounded-2xl bg-white p-5 shadow-sm">
              {photos.length === 0
                ? <p className="py-10 text-center text-gray-600">등록된 사진이 없습니다.</p>
                : <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  {photos.map((photo) => <div key={photo.photoFileSrl} className="aspect-square overflow-hidden rounded-xl bg-gray-100">
                    <img src={photo.imageUrl} alt={`${place.plNm} 사진`} className="h-full w-full object-cover" loading="lazy" />
                  </div>)}
                </div>}
            </TabsContent>

            <TabsContent value="reviews" className="mt-4 rounded-2xl bg-white p-5 shadow-sm">
              <PlaceReviews placeId={id} />
            </TabsContent>
          </Tabs>
        </div>
      </div>}
    </main>
  </div>;
}

export { SpotDetailPage };
