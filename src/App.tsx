import {
  BrowserRouter,
  Navigate,
  Routes,
  Route,
  useLocation,
} from "react-router-dom";
import DashboardPage from "@/pages/DashboardPage";
import EditorPage from "@/pages/EditorPage";
import WelcomePage from "@/pages/WelcomePage";
import { useUser } from "@/hooks/useUser";

function RequireUser({ children }: { children: React.ReactNode }) {
  const { user, isLoading } = useUser();
  const location = useLocation();
  if (isLoading) return null;
  if (!user) {
    return (
      <Navigate
        to="/welcome"
        replace
        state={{
          from: `${location.pathname}${location.search}${location.hash}`,
        }}
      />
    );
  }
  return <>{children}</>;
}

export default function App() {
  return (
    <BrowserRouter basename="/codraft">
      <Routes>
        <Route path="/welcome" element={<WelcomePage />} />
        <Route
          path="/"
          element={
            <RequireUser>
              <DashboardPage />
            </RequireUser>
          }
        />
        <Route
          path="/doc/:roomId"
          element={
            <RequireUser>
              <EditorPage />
            </RequireUser>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
