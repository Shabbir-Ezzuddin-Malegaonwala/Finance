import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Avatar, getInitials } from '@/components/common/Avatar';

describe('getInitials', () => {
  it('uses the first letter of the first and last word for a full name', () => {
    expect(getInitials('Sara Khan')).toBe('SK');
  });

  it('takes the first two letters of a single word', () => {
    expect(getInitials('Cher')).toBe('CH');
  });

  it('falls back to "?" for an empty name', () => {
    expect(getInitials('  ')).toBe('?');
  });
});

describe('Avatar', () => {
  it('shows initials immediately when there is no image url', () => {
    render(<Avatar name="Sara Khan" />);
    expect(screen.getByText('SK')).toBeInTheDocument();
    expect(screen.queryByRole('img')).toBeNull();
  });

  it('falls back to initials when the image fails to load', () => {
    const { container } = render(
      <Avatar src="https://example.com/broken.png" name="Aarav Mehta" />,
    );
    const image = container.querySelector('img');
    expect(image).not.toBeNull();

    fireEvent.error(image!);

    expect(screen.getByText('AM')).toBeInTheDocument();
  });
});
