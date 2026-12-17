import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { ChevronRight } from 'lucide-react';
import { Button } from '../components/ui/button';
import { categories, timePreferences, photoStyles } from '../data/mockData';
import { getOnboarding, saveOnboarding } from '../api/userProfile';
import { useAuth } from '../context/AuthContext';

const steps = [
  { category: 'BACKGROUND', title: '어떤 배경을 좋아하시나요?', description: '원하는 배경 유형을 모두 선택해주세요', options: categories },
  { category: 'TIME_SLOT', title: '선호하는 시간대는?', description: '촬영하고 싶은 시간대를 선택해주세요', options: timePreferences },
  { category: 'STYLE', title: '어떤 스타일을 선호하시나요?', description: '좋아하는 사진 스타일을 선택해주세요', options: photoStyles },
];
const emptySelection = () => ({ BACKGROUND: [], TIME_SLOT: [], STYLE: [] });

function splitPreferences(preferences) {
  const selected = emptySelection();
  const mood = [];
  for (const preference of preferences) {
    if (Object.hasOwn(selected, preference.category)) {
      if (!selected[preference.category].includes(preference.value)) selected[preference.category].push(preference.value);
    } else if (preference.category === 'MOOD') {
      mood.push(preference);
    }
  }
  return { selected, mood };
}

export function OnboardingPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { updateUser } = useAuth();
  const from = searchParams.get('from');
  const [stepIndex, setStepIndex] = useState(0);
  const [selected, setSelected] = useState(emptySelection);
  const [restoredOptions, setRestoredOptions] = useState(emptySelection);
  const [mood, setMood] = useState([]);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const [status, setStatus] = useState('loading');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const submitting = useRef(false);
  const mounted = useRef(false);

  useLayoutEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);


  useEffect(() => {
    let active = true;
    getOnboarding().then((data) => {
      if (!active) return;
      const initial = splitPreferences(data.preferences || []);
      setSelected(initial.selected);
      setRestoredOptions(initial.selected);
      setMood(initial.mood);
      setStatus('ready');
    }).catch((failure) => {
      if (!active) return;
      setError(failure.message);
      setStatus('error');
    });
    return () => { active = false; };
  }, [loadAttempt]);

  function retry() {
    setError('');
    setStatus('loading');
    setLoadAttempt((attempt) => attempt + 1);
  }

  function toggle(category, value) {
    setSelected((current) => {
      const values = current[category];
      return { ...current, [category]: values.includes(value) ? values.filter((item) => item !== value) : [...values, value] };
    });
    setError('');
  }

  async function handleNext() {
    if (stepIndex < steps.length - 1) {
      setStepIndex((index) => index + 1);
      setError('');
      return;
    }
    if (submitting.current) return;
    submitting.current = true;
    setSaving(true);
    setError('');
    const preferences = steps.flatMap(({ category }) => selected[category].map((value) => ({ category, value })));
    try {
      const saved = await saveOnboarding([...preferences, ...mood]);
      if (saved.onboardingCompleted !== true) throw new Error('취향 설정 완료 상태를 확인하지 못했습니다.');
      if (!mounted.current) return;
      updateUser({ onboardingCompleted: true });
      const destination = from === 'spots' ? '/spots?tab=recommended' : from === 'profile' ? '/profile' : '/main';
      navigate(destination, { replace: true });
    } catch (failure) {
      if (mounted.current) setError(failure.message);
    } finally {
      submitting.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  if (status === 'loading') return <main className="min-h-screen flex items-center justify-center px-4"><p role="status">취향 정보를 불러오고 있어요.</p></main>;
  if (status === 'error') return <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-4">
    <p role="alert">{error}</p>
    <Button type="button" onClick={retry}>다시 시도</Button>
  </main>;

  const currentStep = steps[stepIndex];
  const chosen = selected[currentStep.category];
  const availableOptions = [
    ...currentStep.options,
    ...restoredOptions[currentStep.category].filter((value) => !currentStep.options.some((option) => option.label === value))
      .map((value) => ({ id: value, label: value })),
  ];

  return <div className="min-h-screen bg-gradient-to-br from-[#FFFBB1]/30 via-white to-[#D8E983]/20 flex flex-col">
    <div className="bg-white border-b border-gray-200">
      <div className="max-w-7xl mx-auto px-4 py-4">
        <div className="flex items-center justify-between mb-2">
          <span className="text-sm text-gray-600">취향 설정</span>
          <span className="text-sm font-medium text-gray-900">{stepIndex + 1} / {steps.length}</span>
        </div>
        <div className="w-full bg-gray-200 rounded-full h-2">
          <div className="h-2 rounded-full transition-all duration-300" style={{
            width: `${(stepIndex + 1) / steps.length * 100}%`,
            background: 'linear-gradient(90deg, #A5C89E 0%, #AEB877 100%)',
          }} />
        </div>
      </div>
    </div>

    <main className="flex-1 flex flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-7xl">
        <div className="text-center mb-8">
          <h1 className="text-3xl font-bold text-gray-900 mb-3">{currentStep.title}</h1>
          <p className="text-gray-600">{currentStep.description}</p>
        </div>
        <div className={stepIndex === 1 ? 'grid grid-cols-2 gap-6' : 'grid grid-cols-2 sm:grid-cols-3 gap-4'}>
          {availableOptions.map((option) => {
            const active = chosen.includes(option.label);
            return <button key={option.id} type="button" aria-pressed={active} disabled={saving}
              onClick={() => toggle(currentStep.category, option.label)}
              className={`p-6 rounded-2xl border-2 transition-all ${active ? 'border-[#A5C89E] bg-[#A5C89E]/10 shadow-md' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
              {option.icon && <div className={stepIndex === 1 ? 'text-6xl mb-3' : 'text-4xl mb-2'}>{option.icon}</div>}
              <div className="font-medium text-gray-900">{option.label}</div>
            </button>;
          })}
        </div>
      </div>
    </main>

    <div className="bg-white border-t border-gray-200 p-4">
      <div className="max-w-7xl mx-auto">
        {error && <p role="alert" className="text-sm text-red-600 mb-3">{error}</p>}
        <div className="flex gap-3">
          {stepIndex > 0 && <Button type="button" variant="outline" disabled={saving}
            onClick={() => { setStepIndex((index) => index - 1); setError(''); }} className="flex-1">이전</Button>}
          <Button type="button" onClick={handleNext} disabled={chosen.length === 0 || saving}
            className={`h-14 ${stepIndex === 0 ? 'w-full' : 'flex-1'}`}
            style={{ background: chosen.length ? 'linear-gradient(90deg, #A5C89E 0%, #AEB877 100%)' : undefined }}>
            {saving ? '저장 중…' : stepIndex === steps.length - 1 ? '완료' : '다음'}
            <ChevronRight className="w-5 h-5 ml-2" />
          </Button>
        </div>
      </div>
    </div>
  </div>;
}
