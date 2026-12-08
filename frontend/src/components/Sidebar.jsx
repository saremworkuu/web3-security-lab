import { NavLink } from "react-router-dom";
import { LABS } from "../labsConfig.js";
import { useSecurityMode } from "../context/SecurityModeContext.jsx";

/**
 * Left menu linking to Home, Words you will meet (glossary), and Labs 1 to 4.
 */
export default function Sidebar() {
  const { mode } = useSecurityMode();

  return (
    <aside className="sidebar" aria-label="Menu">
      <div className="sidebar-section">
        <p className="sidebar-heading">Menu</p>
        <nav className="sidebar-nav">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link--active" : ""}`
            }
          >
            Home
          </NavLink>

          <NavLink
            to="/glossary"
            className={({ isActive }) =>
              `sidebar-link ${isActive ? "sidebar-link--active" : ""}`
            }
          >
            Words you will meet
          </NavLink>

          <p className="sidebar-subheading">Practice Labs</p>

          {LABS.map((lab) => (
            <NavLink
              key={lab.id}
              to={lab.path}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "sidebar-link--active" : ""}`
              }
            >
              <span className="sidebar-link__short">{lab.shortLabel}</span>
              <span className="sidebar-link__title">
                {lab.title.replace(/^Lab \d+:\s*/, "")}
              </span>
            </NavLink>
          ))}
        </nav>
      </div>

      <div className="sidebar-footer">
        <p className="sidebar-meta-label">Current version</p>
        <p
          className={`sidebar-mode-value ${
            mode === "vulnerable"
              ? "sidebar-mode-value--vulnerable"
              : "sidebar-mode-value--fixed"
          }`}
        >
          {mode === "vulnerable" ? "Unsafe version" : "Safe version"}
        </p>
        <p className="sidebar-meta-hint">
          Use the switch at the top to compare the unsafe and safe versions.
        </p>
      </div>
    </aside>
  );
}
