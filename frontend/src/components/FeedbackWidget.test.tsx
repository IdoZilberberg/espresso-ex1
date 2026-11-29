import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';

import { renderWithProviders } from '../testUtils';
import { FeedbackWidget } from './FeedbackWidget';

describe('FeedbackWidget', () => {
  it('says the feedback is a demo and is not sent', async () => {
    renderWithProviders(<FeedbackWidget />);
    await userEvent.setup().click(screen.getByRole('button', { name: 'Feedback' }));
    expect(await screen.findByText('Demo: feedback is not sent anywhere.')).toBeInTheDocument();
  });

  it('enables Send only after a comment is typed', async () => {
    renderWithProviders(<FeedbackWidget />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Feedback' }));

    const send = await screen.findByRole('button', { name: 'Send' });
    expect(send).toBeDisabled();
    await user.type(screen.getByRole('textbox', { name: 'Comment' }), 'Nice');
    expect(send).toBeEnabled();
  });

  it('thanks the user and closes the dialog on Send', async () => {
    renderWithProviders(<FeedbackWidget />);
    const user = userEvent.setup();
    await user.click(screen.getByRole('button', { name: 'Feedback' }));
    await user.type(await screen.findByRole('textbox', { name: 'Comment' }), 'Nice');
    await user.click(screen.getByRole('button', { name: 'Send' }));

    expect(await screen.findByText('Thanks for your feedback')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
  });
});
