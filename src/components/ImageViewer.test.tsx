import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import ImageViewer from './ImageViewer';

const describePhoto = (position: number) => `Photo ${position}`;

describe('ImageViewer', () => {
  it('opens on the tapped photo', () => {
    render(
      <ImageViewer images={['a.jpg', 'b.jpg', 'c.jpg']} startIndex={1} describe={describePhoto} onClose={vi.fn()} />,
    );
    expect(screen.getByAltText('Photo 2').getAttribute('src')).toBe('b.jpg');
    expect(screen.getByText('2 / 3')).toBeTruthy();
  });

  it('moves between photos and wraps around', () => {
    render(<ImageViewer images={['a.jpg', 'b.jpg']} startIndex={1} describe={describePhoto} onClose={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: 'Next photo' }));
    expect(screen.getByAltText('Photo 1')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Previous photo' }));
    expect(screen.getByAltText('Photo 2')).toBeTruthy();
  });

  it('has no previous or next buttons for a single photo', () => {
    render(<ImageViewer images={['a.jpg']} startIndex={0} describe={describePhoto} onClose={vi.fn()} />);
    expect(screen.queryByRole('button', { name: 'Next photo' })).toBeNull();
  });

  it('closes from the close button', () => {
    const onClose = vi.fn();
    render(<ImageViewer images={['a.jpg']} startIndex={0} describe={describePhoto} onClose={onClose} />);
    fireEvent.click(screen.getByRole('button', { name: 'Close photo' }));
    expect(onClose).toHaveBeenCalled();
  });
});
