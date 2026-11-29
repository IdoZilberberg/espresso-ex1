import { AppShell, Container, Group, Image } from '@mantine/core';
import type { JSX } from 'react';
import { NavLink, Route, Routes } from 'react-router';

import classes from './App.module.css';
import logoUrl from './assets/logo.png';
import { AppFooter } from './components/AppFooter';
import { FeedbackWidget } from './components/FeedbackWidget';
import { DashboardPage } from './pages/DashboardPage';
import { IssuesPage } from './pages/IssuesPage';

const HEADER_HEIGHT = 64;

export const App = (): JSX.Element => (
  <AppShell header={{ height: HEADER_HEIGHT }} className={classes.shell}>
    <AppShell.Header className={classes.header}>
      <Group h="100%" px="md" gap="xl">
        <Group gap="xs">
          <Image src={logoUrl} alt="Trial Issue Log logo" className={classes.logo} />
          <span className={classes.brandName}>Trial Issue Log</span>
        </Group>
        <Group gap="xs" component="nav">
          <NavLink to="/" end className={classes.navLink}>
            Issues
          </NavLink>
          <NavLink to="/dashboard" className={classes.navLink}>
            Dashboard
          </NavLink>
        </Group>
      </Group>
    </AppShell.Header>
    <AppShell.Main className={classes.main}>
      <Container size="xl" py="md">
        <Routes>
          <Route path="/" element={<IssuesPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
        </Routes>
      </Container>
    </AppShell.Main>
    <AppFooter />
    <FeedbackWidget />
  </AppShell>
);
