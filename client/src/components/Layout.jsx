import { Outlet, NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext.jsx";
import "./Layout.css";

export default function Layout() {
  const { user, logout } = useAuth();

  return (
    <div className="layout">
      <header className="header" role="banner">
        <NavLink to="/" className="logo" aria-label="MinLish trang chủ">
          <span className="logo-mark">M</span>
          MinLish
        </NavLink>
        <nav className="nav" aria-label="Chính">
          <NavLink to="/" end className={({ isActive }) => (isActive ? "nav-a active" : "nav-a")}>
            Bảng điều khiển
          </NavLink>
          <NavLink to="/sets" className={({ isActive }) => (isActive ? "nav-a active" : "nav-a")}>
            Bộ từ
          </NavLink>
          <NavLink to="/study" className={({ isActive }) => (isActive ? "nav-a active" : "nav-a")}>
            Học
          </NavLink>
          <NavLink to="/games" className={({ isActive }) => (isActive ? "nav-a active" : "nav-a")}>
            Trò chơi
          </NavLink>
          <NavLink to="/profile" className={({ isActive }) => (isActive ? "nav-a active" : "nav-a")}>
            Hồ sơ
          </NavLink>
        </nav>
        <div className="header-user">
          <span className="user-name">{user?.name}</span>
          <button type="button" className="btn-ghost" onClick={logout}>
            Đăng xuất
          </button>
        </div>
      </header>
      <main className="main" id="main-content">
        <Outlet />
      </main>
    </div>
  );
}
