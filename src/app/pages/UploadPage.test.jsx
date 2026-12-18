import { expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { UploadPage } from './UploadPage';

it('서버 장소에서는 목업 게시글 작성 폼 대신 업로드 준비 상태를 보여준다', () => {
  const saveDraft = vi.spyOn(Storage.prototype, 'setItem');
  try {
    render(<MemoryRouter initialEntries={['/upload?source=server-spot&spotId=7']}><UploadPage /></MemoryRouter>);
    expect(screen.getByRole('heading', { name: '이 장소의 사진 업로드는 준비 중이에요.' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: '장소로 돌아가기' })).toHaveAttribute('href', '/spot/7');
    expect(screen.queryByRole('button', { name: '📤 게시하기' })).not.toBeInTheDocument();
    expect(saveDraft).not.toHaveBeenCalled();
  } finally {
    saveDraft.mockRestore();
  }
});
