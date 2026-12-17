import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { TopNav } from '../components/TopNav';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Avatar, AvatarFallback } from '../components/ui/avatar';
import { getProfile, saveProfile } from '../api/userProfile';
import { useAuth } from '../context/AuthContext';
import { ppGradientStyle } from '../utils/ppStyles';

const transportOptions = [
  { value: '', label: '선택하지 않음' },
  { value: 'WALK', label: '도보' },
  { value: 'PUBLIC_TRANSIT', label: '대중교통' },
  { value: 'CAR', label: '자동차' },
  { value: 'BICYCLE', label: '자전거' },
];

function validCoordinate(value, min, max) {
  return /^-?\d+(?:\.\d{1,7})?$/.test(value) && Number(value) >= min && Number(value) <= max;
}

function EditProfilePage() {
  const navigate = useNavigate();
  const { updateUser } = useAuth();
  const [profile, setProfile] = useState(null);
  const [values, setValues] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [fieldError, setFieldError] = useState('');
  const [pending, setPending] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const submitting = useRef(false);
  const mounted = useRef(false);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);


  useEffect(() => {
    let active = true;
    getProfile().then((data) => {
      if (!active) return;
      setProfile(data);
      setValues({
        nickname: data.nickname || '',
        preferredTransport: data.preferredTransport || '',
        startPoint: data.startPoint || '',
        startCode: data.startCode || '',
        latitude: data.latitude == null ? '' : String(data.latitude),
        longitude: data.longitude == null ? '' : String(data.longitude),
      });
    }).catch((failure) => {
      if (active) setLoadError(failure.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refresh]);

  function retry() {
    setLoading(true);
    setLoadError('');
    setRefresh((value) => value + 1);
  }

  function change(field, value) {
    setValues((current) => ({ ...current, [field]: value }));
    setFieldError('');
    setSaveError('');
  }

  async function handleSave(event) {
    event.preventDefault();
    if (submitting.current || !profile || !values) return;
    setFieldError('');
    setSaveError('');
    const nickname = values.nickname.trim();
    const startPoint = values.startPoint.trim();
    const startCode = values.startCode.trim();
    const latitude = values.latitude.trim();
    const longitude = values.longitude.trim();
    if (!nickname || nickname.length > 50) {
      setFieldError('닉네임은 1~50자로 입력해 주세요.');
      return;
    }
    if (startPoint.length > 255 || startCode.length > 10) {
      setFieldError('출발지는 255자, 우편번호는 10자 이내로 입력해 주세요.');
      return;
    }
    if (Boolean(latitude) !== Boolean(longitude)) {
      setFieldError('위도와 경도를 함께 입력해 주세요.');
      return;
    }
    if (latitude && (!validCoordinate(latitude, -90, 90) || !validCoordinate(longitude, -180, 180))) {
      setFieldError('위도·경도 범위와 소수점 7자리 이내를 확인해 주세요.');
      return;
    }
    submitting.current = true;
    setPending(true);
    try {
      const saved = await saveProfile({
        nickname,
        preferredTransport: values.preferredTransport || null,
        startPoint: startPoint || null,
        startCode: startCode || null,
        latitude: latitude ? Number(latitude) : null,
        longitude: longitude ? Number(longitude) : null,
        preferences: profile.preferences,
      });
      if (!mounted.current) return;
      updateUser({ nickname: saved.nickname });
      navigate('/profile');
    } catch (failure) {
      if (mounted.current) setSaveError(failure.message);
    } finally {
      submitting.current = false;
      if (mounted.current) setPending(false);
    }
  }

  return <div className="min-h-screen bg-gray-50 pb-6">
    <TopNav title="프로필 수정" showBack />
    <main className="pt-14">
      <div className="max-w-2xl mx-auto px-4 py-6">
        {loading ? <p role="status" className="bg-white rounded-2xl p-6 text-gray-600">프로필을 불러오는 중이에요.</p>
          : loadError ? <div className="bg-white rounded-2xl p-6">
            <p role="alert" className="text-red-600 mb-4">{loadError}</p>
            <Button type="button" variant="outline" onClick={retry}>다시 시도</Button>
          </div> : values && <form aria-label="프로필 수정 폼" aria-busy={pending} onSubmit={handleSave} className="space-y-4">
            <section className="bg-white rounded-2xl shadow-sm p-6 flex items-center gap-4">
              <Avatar className="w-16 h-16 ring-4 ring-[#D8E983]/30">
                <AvatarFallback className="text-xl font-semibold text-[#6F8C67] bg-[#EEF5E8]">{values.nickname[0] || '👤'}</AvatarFallback>
              </Avatar>
              <div>
                <p className="font-medium text-gray-900">{profile.userId}</p>
                <p className="text-sm text-gray-500">프로필 사진 변경은 준비 중이에요.</p>
              </div>
            </section>

            <section className="bg-white rounded-2xl shadow-sm p-6 space-y-5">
              <div>
                <Label htmlFor="nickname" className="mb-2 block">닉네임</Label>
                <Input id="nickname" name="nickname" value={values.nickname} maxLength={50} required disabled={pending}
                  onChange={(event) => change('nickname', event.target.value)} />
              </div>
              <div>
                <Label htmlFor="email" className="mb-2 block">이메일</Label>
                <Input id="email" type="email" value={profile.email || ''} disabled className="bg-gray-100" />
                <p className="text-xs text-gray-500 mt-1">이메일은 여기서 변경할 수 없어요.</p>
              </div>
              <div>
                <Label htmlFor="preferredTransport" className="mb-2 block">선호 교통수단</Label>
                <select id="preferredTransport" name="preferredTransport" value={values.preferredTransport} disabled={pending}
                  onChange={(event) => change('preferredTransport', event.target.value)}
                  className="w-full h-10 rounded-md border border-gray-200 bg-white px-3 text-sm">
                  {transportOptions.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
                </select>
              </div>
              <div>
                <Label htmlFor="startPoint" className="mb-2 block">출발지</Label>
                <Input id="startPoint" name="startPoint" value={values.startPoint} maxLength={255} disabled={pending}
                  placeholder="예: 서울특별시 중구" onChange={(event) => change('startPoint', event.target.value)} />
              </div>
              <div>
                <Label htmlFor="startCode" className="mb-2 block">우편번호</Label>
                <Input id="startCode" name="startCode" value={values.startCode} maxLength={10} disabled={pending}
                  placeholder="선택 입력" onChange={(event) => change('startCode', event.target.value)} />
              </div>
              <fieldset>
                <legend className="font-medium text-sm mb-2">위치 좌표 (선택)</legend>
                <p className="text-xs text-gray-500 mb-3">좌표를 입력한다면 위도와 경도를 함께 입력해 주세요.</p>
                <div className="grid grid-cols-2 gap-3">
                  <div><Label htmlFor="latitude" className="mb-2 block">위도</Label>
                    <Input id="latitude" name="latitude" inputMode="decimal" value={values.latitude} disabled={pending}
                      placeholder="-90 ~ 90" onChange={(event) => change('latitude', event.target.value)} /></div>
                  <div><Label htmlFor="longitude" className="mb-2 block">경도</Label>
                    <Input id="longitude" name="longitude" inputMode="decimal" value={values.longitude} disabled={pending}
                      placeholder="-180 ~ 180" onChange={(event) => change('longitude', event.target.value)} /></div>
                </div>
              </fieldset>
              <div className="flex justify-between gap-3 border-t pt-4 text-sm">
                <span className="text-gray-500">취향</span>
                <Link to="/onboarding?from=profile" className="font-medium text-[#6F8C67]">취향 수정하기</Link>
              </div>
            </section>
            {fieldError && <p role="alert" className="text-sm text-red-600">{fieldError}</p>}
            {saveError && <p role="alert" className="text-sm text-red-600">{saveError}</p>}
            <div className="flex gap-3">
              <Button type="button" variant="outline" className="flex-1" disabled={pending} onClick={() => navigate('/profile')}>취소</Button>
              <Button type="submit" className="flex-1" style={ppGradientStyle} disabled={pending}>
                {pending ? '저장 중…' : '저장하기'}
              </Button>
            </div>
          </form>}
      </div>
    </main>
  </div>;
}

export { EditProfilePage };
