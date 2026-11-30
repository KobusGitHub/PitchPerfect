import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import SaveButton from './SaveButton';

describe('SaveButton', () => {
  it('shows Save when idle', () => {
    render(<SaveButton saving={false} disabled={false} onClick={vi.fn()} />);
    expect(screen.getByText('Save')).toBeTruthy();
  });

  it('shows a spinner and is disabled while saving', () => {
    const { container } = render(<SaveButton saving disabled={false} onClick={vi.fn()} />);
    expect(screen.getByText('Saving...')).toBeTruthy();
    expect(container.querySelector('ion-spinner')).not.toBeNull();
    // React sets `disabled` as a property on Ionic's custom element, not as an attribute.
    expect((container.querySelector('ion-button') as HTMLIonButtonElement).disabled).toBe(true);
  });
});
