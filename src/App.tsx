import { BrowserRouter, Routes, Route } from "react-router-dom";
import DashboardPage from "@/pages/DashboardPage";
import EditorPage from "@/pages/EditorPage";

export default function App() {
  return (
    <BrowserRouter basename="/codraft">
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/doc/:roomId" element={<EditorPage />} />
      </Routes>
    </BrowserRouter>
  );
}
