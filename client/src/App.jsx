import React from "react";
import { createBrowserRouter, RouterProvider, Navigate } from "react-router-dom";
import Register from "./pages/Register";
import Profile from "./pages/Profile";
import Flats from "./pages/Flats";
import SearchFlats from "./pages/SearchFlats";
import Admin from "./pages/Admin";
import Messages from "./pages/Messages";
import "./styles.css";

const router = createBrowserRouter([
  { path: "/", element: <Register /> },
  { path: "/profile/:id", element: <Profile /> },
  { path: "/flats", element: <Flats /> },
  { path: "/search", element: <SearchFlats /> },
  { path: "/admin", element: <Admin /> },
  { path: "/messages/:me", element: <Messages /> },
  { path: "*", element: <Navigate to="/" replace /> },
]);

export default function App() {
  return <RouterProvider router={router} />;
}
