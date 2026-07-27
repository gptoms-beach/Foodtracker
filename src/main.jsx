import React from "react";
import ReactDOM from "react-dom/client";
import "./storagePolyfill.js";
import PlateLog from "./PlateLog.jsx";

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <PlateLog />
  </React.StrictMode>
);
