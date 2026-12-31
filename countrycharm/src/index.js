import React, { StrictMode, Suspense, lazy } from "react";
import ReactDOM from "react-dom/client";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ToastContainer } from "react-toastify";

// Bootstrap first, so our own styles win
import "bootstrap/dist/css/bootstrap.min.css";
import "react-toastify/dist/ReactToastify.css";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./index.css";
import App from "./containers/App";
import { AuthProvider } from "./components/AuthContext";
import reportWebVitals from "./reportWebVitals";

// Each of these pages is downloaded only when someone opens it
const StoryPage = lazy(() => import("./containers/StoryPage"));
const SharePage = lazy(() => import("./containers/SharePage"));
const SavedPage = lazy(() => import("./containers/SavedPage"));
const MapPage = lazy(() => import("./containers/MapPage"));
const LoginPage = lazy(() => import("./containers/LoginPage"));
const AccountPage = lazy(() => import("./containers/AccountPage"));

const root = ReactDOM.createRoot(document.getElementById("root"));
root.render(
  <StrictMode>
    <BrowserRouter basename={process.env.PUBLIC_URL}>
      {/* Outside the pages, so a message stays visible while the page changes */}
      <ToastContainer position="top-right" autoClose={4000} newestOnTop theme="light" />
      <AuthProvider>
        <Suspense fallback={<p className="text-center py-5">Loading...</p>}>
          <Routes>
            <Route path="/" element={<App />} />
            <Route path="/posts/:id" element={<StoryPage />} />
            <Route path="/posts/:id/edit" element={<SharePage key="edit" isEdit />} />
            <Route path="/share" element={<SharePage key="new" />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/saved" element={<SavedPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);

// If you want to start measuring performance in your app, pass a function
// to log results (for example: reportWebVitals(console.log))
// or send to an analytics endpoint. Learn more: https://bit.ly/CRA-vitals
reportWebVitals();
