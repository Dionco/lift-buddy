import { afterEach, describe, expect, it, vi } from 'vitest';
import { shareFile } from '@/lib/shareFile';

describe('shareFile', () => {
  const file = new File(['x'], 'lift-buddy-new-best.png', { type: 'image/png' });
  const setup = (canShare: boolean, share = vi.fn().mockResolvedValue(undefined)) => {
    vi.stubGlobal('navigator', { canShare: () => canShare, share });
    URL.createObjectURL = vi.fn(() => 'blob:x');
    return { share, download: vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {}) };
  };
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('opens the share sheet', async () => {
    const { share, download } = setup(true);
    await shareFile(file);
    expect(share).toHaveBeenCalledWith({ files: [file] });
    expect(download).not.toHaveBeenCalled();
  });

  it('does nothing more when the share sheet is closed', async () => {
    const { download } = setup(true, vi.fn().mockRejectedValue(new DOMException('', 'AbortError')));
    await shareFile(file);
    expect(download).not.toHaveBeenCalled();
  });

  it.each([
    ['files cannot be shared', () => setup(false)],
    ['sharing fails', () => setup(true, vi.fn().mockRejectedValue(new DOMException('', 'NotAllowedError')))],
  ])('downloads when %s', async (_, prepare) => {
    const { download } = prepare();
    await shareFile(file);
    expect(download).toHaveBeenCalledOnce();
  });
});
