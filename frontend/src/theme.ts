import { Button, createTheme } from '@mantine/core';
import type { MantineColorsTuple } from '@mantine/core';

const brand: MantineColorsTuple = [
  '#edfcf6',
  '#d3f8e8',
  '#a8f1d2',
  '#7cebbd',
  '#50e8a8',
  '#40b986',
  '#2f9a6d',
  '#1c7c55',
  '#145e40',
  '#0c402b',
];

export const theme = createTheme({
  colors: { brand },
  primaryColor: 'brand',
  primaryShade: 4,
  autoContrast: true,
  black: '#111111',
  fontFamily: "'Inter Tight', system-ui, sans-serif",
  headings: { fontFamily: "'Inter Tight', system-ui, sans-serif", fontWeight: '600' },
  defaultRadius: 'md',
  components: {
    Button: Button.extend({ defaultProps: { radius: 'xl' } }),
  },
});
