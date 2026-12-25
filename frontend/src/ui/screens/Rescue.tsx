import { Component, type ReactNode } from "react";
import { useUi } from "../uiStore";
import { MenuButton } from "./MenuButton";

/** If a screen breaks, the player gets a way back to the menu instead of a black page. */
export class Rescue extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };

  static getDerivedStateFromError() {
    return { broken: true };
  }

  private readonly back = () => {
    useUi.getState().goTo("menu");
    this.setState({ broken: false });
  };

  render() {
    if (!this.state.broken) return this.props.children;
    return (
      <div className="death-screen">
        <h1>একটা সমস্যা হয়েছে</h1>
        <p>মূল মেনুতে ফিরে যাও। তোমার সেভ ঠিক আছে।</p>
        <MenuButton bn="মূল মেনু" en="Main Menu" onClick={this.back} />
      </div>
    );
  }
}
