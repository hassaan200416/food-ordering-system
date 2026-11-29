import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../context/useAuth";
import toast from "react-hot-toast";
import { UtensilsCrossed } from "lucide-react";

export default function Register() {
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    password: "",
  });
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);
  const { signUp } = useAuth();
  const navigate = useNavigate();

  function validate() {
    const e = {};
    if (!form.fullName.trim()) e.fullName = "Full name is required";
    if (!form.email.trim()) e.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      e.email = "Please enter a valid email address.";
    if (!form.phone.trim()) e.phone = "Phone number is required";
    else if (!/^\+?[0-9][0-9 ()-]{6,19}$/.test(form.phone.trim())) e.phone = "Enter a valid phone number.";
    if (!form.password) e.password = "Password is required";
    else if (form.password.length < 6)
      e.password = "Password must be at least 6 characters";
    return e;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const errs = validate();
    setErrors(errs);
    if (Object.keys(errs).length > 0) return;
    setLoading(true);
    const { error, alreadyRegistered, needsVerification } = await signUp(
      form.email.trim(),
      form.password,
      form.fullName.trim(),
      form.phone.trim(),
    );
    if (error || alreadyRegistered) {
      if (alreadyRegistered || error.code === "user_already_exists" || error.message.includes("already registered"))
        setErrors({
          email:
            "This email is already registered. Please use a different email.",
        });
      else if (error.code === "over_email_send_rate_limit")
        setErrors({ form: "The canteen has reached its verification email limit. Wait before trying again." });
      else if (error.code === "email_address_not_authorized")
        setErrors({ form: "Verification emails are currently limited to approved addresses. Contact the canteen for access." });
      else setErrors({ form: error.message });
      setLoading(false);
      return;
    }
    toast.success(needsVerification ? "Account created. Check your email to verify it." : "Account created. You can sign in now.");
    navigate("/login");
  }

  const field = (key, label, type = "text", placeholder = "") => (
    <div>
      <label htmlFor={key} className="block text-sm font-medium text-gray-300 mb-1.5">
        {label}
      </label>
      <input
        id={key}
        aria-invalid={Boolean(errors[key])}
        aria-describedby={errors[key] ? key + "-error" : undefined}
        type={type}
        value={form[key]}
        placeholder={placeholder}
        onChange={(e) => {
          setForm((p) => ({ ...p, [key]: e.target.value }));
          setErrors((p) => ({ ...p, [key]: "" }));
        }}
        className={`w-full bg-gray-800 border rounded-xl px-4 py-3 text-white placeholder-gray-500 focus:outline-none transition-colors ${errors[key] ? "border-red-500" : "border-gray-700 focus:border-orange-500"}`}
      />
      {errors[key] && (
        <p role="alert" id={key + "-error"} className="text-red-400 text-sm mt-1">{errors[key]}</p>
      )}
    </div>
  );

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-16 h-16 bg-orange-500 rounded-2xl mb-4">
            <UtensilsCrossed size={32} className="text-white" />
          </div>
          <h1 className="text-3xl font-bold text-white">Create account</h1>
          <p className="text-gray-400 mt-2">Start ordering delicious food</p>
        </div>
        <form
          noValidate
          onSubmit={handleSubmit}
          className="bg-gray-900 rounded-2xl p-8 border border-gray-800 space-y-5"
        >
          {field("fullName", "Full Name", "text", "Ali Hassan")}
          {field("email", "Email Address", "email", "ali@test.com")}
          {field("phone", "Phone Number", "tel", "03001234567")}
          {field("password", "Password", "password", "••••••••")}
          {errors.form && <p role="alert" className="text-red-400">{errors.form}</p>}
          <button
            type="submit"
            disabled={loading}
            className="w-full bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-semibold py-3 rounded-xl transition-colors"
          >
            {loading ? "Creating account..." : "Create account"}
          </button>
          <p className="text-center text-gray-400 text-sm">
            Already have an account?{" "}
            <Link
              to="/login"
              className="text-orange-500 hover:text-orange-400 font-medium"
            >
              Sign in
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
