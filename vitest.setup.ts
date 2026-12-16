import "@testing-library/jest-dom/vitest";

// jsdom has no canvas. Components that draw (the snowfall) get no 2D context and skip drawing.
HTMLCanvasElement.prototype.getContext = () => null;
