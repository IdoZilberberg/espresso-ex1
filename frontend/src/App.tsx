import { AppShell, Container, Group, Image } from '@mantine/core';
import { IconSettings } from '@tabler/icons-react';
import type { JSX } from 'react';
import { NavLink, Route, Routes } from 'react-router';

import classes from './App.module.css';
import logoUrl from './assets/logo.png';
import { AppFooter } from './components/AppFooter';
import { FeedbackWidget } from './components/FeedbackWidget';
import { AdminPage } from './pages/AdminPage';
import { DashboardPage } from './pages/DashboardPage';
import { IssuesPage } from './pages/IssuesPage';

const HEADER_HEIGHT = 64;
const NAV_ICON_SIZE = 18;

export const App = (): JSX.Element => (
  <AppShell header={{ height: HEADER_HEIGHT }} className={classes.shell}>
    <AppShell.Header className={classes.header}>
      <Group h="100%" px="md" gap="xl">
        <Group gap="xs">
          <Image src={logoUrl} alt="Trial Issue Log logo" className={classes.logo} />
          <span className={classes.brandName}>Trial Issue Log</span>
        </Group>
        <Group gap="xs" component="nav" className={classes.nav}>
          <NavLink to="/" end className={classes.navLink}>
            Issues
          </NavLink>
          <NavLink to="/dashboard" className={classes.navLink}>
            Dashboard
          </NavLink>
          <NavLink to="/admin" className={`${classes.navLink} ${classes.adminLink}`}>
            <IconSettings size={NAV_ICON_SIZE} aria-hidden />
            Admin
          </NavLink>
        </Group>
      </Group>
    </AppShell.Header>
    <AppShell.Main className={classes.main}>
      <Container size="xl" py="md">
        <Routes>
          <Route path="/" element={<IssuesPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
          <Route path="/admin" element={<AdminPage />} />
        </Routes>
      </Container>
    </AppShell.Main>
    <AppFooter />
    <FeedbackWidget />
  </AppShell>
);
