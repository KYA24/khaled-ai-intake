import React from 'react';
import { createRoot } from 'react-dom/client';
import { ChakraProvider, createSystem, defaultConfig, defineConfig } from '@chakra-ui/react';
import App from './App.jsx';
import './site.css';

const system = createSystem(defaultConfig, defineConfig({
  theme: { tokens: { fonts: { body: { value: '"IBM Plex Sans Arabic", sans-serif' }, heading: { value: '"IBM Plex Sans Arabic", sans-serif' } } } },
}));

createRoot(document.getElementById('root')).render(
  <ChakraProvider value={system}><App /></ChakraProvider>,
);
