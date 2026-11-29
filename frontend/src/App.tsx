import { AppShell, Container, Group, Title } from '@mantine/core';
import type { JSX } from 'react';
import { NavLink, Route, Routes } from 'react-router';

import { DashboardPage } from './pages/DashboardPage';
import { IssuesPage } from './pages/IssuesPage';

const HEADER_HEIGHT = 60;

export const App = (): JSX.Element => (
  <AppShell header={{ height: HEADER_HEIGHT }} padding="md">
    <AppShell.Header>
      <Group h="100%" px="md" gap="xl">
        <Title order={3}>Trial Issue Log</Title>
        <Group gap="md" component="nav">
          <NavLink to="/" end>
            Issues
          </NavLink>
          <NavLink to="/dashboard">Dashboard</NavLink>
        </Group>
      </Group>
    </AppShell.Header>
    <AppShell.Main>
      <Container size="xl">
        <Routes>
          <Route path="/" element={<IssuesPage />} />
          <Route path="/dashboard" element={<DashboardPage />} />
        </Routes>
      </Container>
    </AppShell.Main>
  </AppShell>
);
