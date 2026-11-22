import "@testing-library/jest-dom";

// Polyfill ResizeObserver for Recharts in JSDOM tests
class ResizeObserverMock {
  observe() {}
  unobserve() {}
  disconnect() {}
}

globalThis.ResizeObserver = ResizeObserverMock;
