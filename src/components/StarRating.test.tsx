import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import StarRating from './StarRating';

describe('StarRating', () => {
  it('describes a read-only rating as stars out of 5', () => {
    render(<StarRating value={3} />);
    expect(screen.getByRole('img', { name: '3 out of 5 stars' })).toBeTruthy();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });

  it('sets the rating to the tapped star', () => {
    const onChange = vi.fn();
    render(<StarRating value={2} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '4 stars' }));
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('clears the rating to 0 when the only selected star is tapped again', () => {
    const onChange = vi.fn();
    render(<StarRating value={1} onChange={onChange} />);
    fireEvent.click(screen.getByRole('button', { name: '1 star' }));
    expect(onChange).toHaveBeenCalledWith(0);
  });

  it('marks the selected star as pressed', () => {
    render(<StarRating value={3} onChange={vi.fn()} />);
    expect(screen.getByRole('button', { name: '3 stars' }).getAttribute('aria-pressed')).toBe('true');
    expect(screen.getByRole('button', { name: '4 stars' }).getAttribute('aria-pressed')).toBe('false');
  });
});
