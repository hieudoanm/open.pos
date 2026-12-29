import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import Home from '../page';

describe('Home', () => {
  it('renders the hero, features, control, workflow and install sections', () => {
    render(<Home />);
    expect(
      screen.getByRole('heading', {
        level: 1,
        name: /Restaurant operations, from order to close/,
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'A complete front-of-house and back-of-house system',
      })
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        name: 'Control is architectural, not bolted on',
      })
    ).toBeInTheDocument();
    expect(screen.getByText('Order')).toBeInTheDocument();
    expect(screen.getByText('Run it locally')).toBeInTheDocument();
    expect(screen.getByText('8+')).toBeInTheDocument();
  });

  it('renders researched POS modules and report families', () => {
    render(<Home />);
    expect(
      screen.getAllByText('Register and order capture').length
    ).toBeGreaterThan(0);
    expect(screen.getAllByText('Inventory and recipes').length).toBeGreaterThan(
      0
    );
    expect(screen.getByText('Shift reconciliation')).toBeInTheDocument();
    expect(
      screen.getByText('Delivery marketplace order intake')
    ).toBeInTheDocument();
  });
});
