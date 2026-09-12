import { screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { HelpPage } from '@/features/help/HelpPage';
import { renderWithProviders } from '@/test/renderWithProviders';

describe('HelpPage', () => {
  it('renders the getting started, page guide, glossary and FAQ sections', () => {
    renderWithProviders(<HelpPage />);

    expect(screen.getByRole('heading', { name: 'What is Loopr?' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Getting started in 3 steps' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'What each page does' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Glossary' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'FAQ' })).toBeInTheDocument();

    expect(screen.getByRole('cell', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByText('Revenue minus expenses, including what is still pending.')).toBeInTheDocument();
    expect(
      screen.getByText('How do I get my data into Excel?'),
    ).toBeInTheDocument();
  });
});
