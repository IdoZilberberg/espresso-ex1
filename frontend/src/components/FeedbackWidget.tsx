import { Affix, Button, Input, Modal, Rating, Stack, Text, Textarea } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import { notifications } from '@mantine/notifications';
import { useState } from 'react';
import type { JSX } from 'react';

const AFFIX_OFFSET_PX = 20;

export const FeedbackWidget = (): JSX.Element => {
  const [opened, { open, close }] = useDisclosure(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const canSend = comment.trim().length > 0;

  const send = (): void => {
    notifications.show({ message: 'Thanks for your feedback' });
    setRating(0);
    setComment('');
    close();
  };

  return (
    <>
      <Affix position={{ bottom: AFFIX_OFFSET_PX, right: AFFIX_OFFSET_PX }}>
        <Button onClick={open}>Feedback</Button>
      </Affix>
      <Modal opened={opened} onClose={close} title="Send feedback">
        <Stack>
          <Text size="sm">Demo: feedback is not sent anywhere.</Text>
          <Input.Wrapper label="Rating">
            <Rating value={rating} onChange={setRating} />
          </Input.Wrapper>
          <Textarea
            label="Comment"
            rows={3}
            value={comment}
            onChange={(event) => setComment(event.currentTarget.value)}
          />
          <Button onClick={send} disabled={!canSend}>
            Send
          </Button>
        </Stack>
      </Modal>
    </>
  );
};
