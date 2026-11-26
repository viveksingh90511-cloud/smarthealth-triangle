import React from "react";

/**
 * Isolates decorative WebGL / 3D layers so a rendering failure can never blank the whole page.
 */
export default class SceneErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { failed: false };
  }

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    if (import.meta.env.MODE !== "test") {
      // eslint-disable-next-line no-console
      console.warn("3D scene disabled after error:", error?.message || error);
    }
  }

  render() {
    if (this.state.failed) return this.props.fallback ?? null;
    return this.props.children;
  }
}
