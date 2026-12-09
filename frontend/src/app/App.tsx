import Home from "../pages/Home";
import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Login from "../pages/Login";
import SignUp from "../pages/SignUp";
import UserBoard from "../pages/UserBoard";
import ForgotPassword from "../pages/ForgotPassword";
import PublicVault from "../pages/PublicVault";
import PublicBoard from "../pages/PublicBoard";
import OtpPage from "../pages/OtpPage";
import ResetPassword from "../pages/ResetPassword";

export default function App() {
  return (
    <Router>
      <div className="App">
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/login" element={<Login />} />
          <Route path="/signup" element={<SignUp />} />
          <Route path="/userPage" element={<UserBoard />} />
          <Route path="/public/vault" element={<PublicVault />} />
          <Route path="/brain/:hash" element={<PublicBoard />} />
          <Route path="/otp" element={<OtpPage />} />
          <Route path="/forgotPass" element={<ForgotPassword />} />
          <Route path="/reset-password" element={<ResetPassword />} />
        </Routes>
      </div>
    </Router>
  );
}
