import { Anchor, Group, Modal, Text } from '@mantine/core';
import { useDisclosure } from '@mantine/hooks';
import type { JSX } from 'react';

import { formatDateTime } from '../dates';
import classes from './AppFooter.module.css';

const CONTACT_EMAIL = 'izilberberg@gmail.com';
const REPO_URL = 'https://github.com/IdoZilberberg/espresso-ex1';

export const AppFooter = (): JSX.Element => {
  const [aboutOpened, { open: openAbout, close: closeAbout }] = useDisclosure(false);

  return (
    <footer className={classes.footer}>
      <Group justify="space-between">
        <Group gap="lg">
          <Anchor component="button" className={classes.link} onClick={openAbout}>
            About
          </Anchor>
          <Anchor href={`mailto:${CONTACT_EMAIL}`} className={classes.link}>
            Contact us
          </Anchor>
          <Anchor
            href={REPO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className={classes.link}
          >
            GitHub
          </Anchor>
          <span aria-disabled="true" className={classes.disabled}>
            Privacy (coming soon)
          </span>
        </Group>
        <span>Built as a home assignment by Ido Zilberberg © 2026</span>
      </Group>
      <div className={classes.buildInfo} data-testid="build-info">
        Built {formatDateTime(__BUILD_TIME__)}
      </div>
      <Modal opened={aboutOpened} onClose={closeAbout} title="About Trial Issue Log">
        <Text>
          Trial Issue Log records issues found during clinical-trial site visits. You can create,
          edit, resolve and delete issues, filter the list, import a CSV file, and see counts on the
          dashboard.
        </Text>
      </Modal>
    </footer>
  );
};
