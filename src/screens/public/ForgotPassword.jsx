import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { MdArrowBack, MdMarkEmailRead } from "react-icons/md";
import { Button, IconButton, Notice, TextField } from "../../ui";
import { forgotPassword } from "../../core/api/auth.api";
import { setSystemBars } from "../../core/native";
import { useGoBack } from "../../core/nav";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPassword() {
  const goBack = useGoBack();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [sentTo, setSentTo] = useState(null);

  useEffect(() => {
    setSystemBars({ onDark: true });
  }, []);

  const submit = async (e) => {
    e.preventDefault();
    const address = email.trim();
    if (!EMAIL.test(address)) {
      setError("Enter the email address you signed up with.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await forgotPassword(address);
      setSentTo(address);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <div className="auth-top">
        <IconButton icon={<MdArrowBack />} label="Back" onClick={() => goBack("/login")} />
        <h1>{sentTo ? "Check your email" : "Forgot password?"}</h1>
        <p>{sentTo ? "Your reset link is on its way." : "We'll email you a link to choose a new one."}</p>
      </div>

      {sentTo ? (
        <div className="auth-sheet" role="status">
          <div className="reset-sent">
            <MdMarkEmailRead aria-hidden="true" />
            <p>
              If <strong>{sentTo}</strong> has a Fixer account, we've sent it a link to reset your password. It works
              once and expires in 30 minutes.
            </p>
          </div>
          <Notice>
            <p>Open the email on this phone and tap the link. If it opens in your browser, you can reset there, or copy the link and paste it here.</p>
          </Notice>
          <Button size="lg" block onClick={() => navigate("/reset-password")}>
            I have the link
          </Button>
          <Button variant="text" onClick={() => setSentTo(null)}>
            Use a different email
          </Button>
          <p className="center muted" style={{ margin: 0 }}>
            Remembered it? <Link to="/login">Sign in</Link>
          </p>
        </div>
      ) : (
        <form className="auth-sheet" onSubmit={submit} noValidate>
          <TextField
            label="Email"
            type="email"
            inputMode="email"
            autoComplete="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null);
            }}
          />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" block loading={busy}>
            Send reset link
          </Button>
          <p className="center muted" style={{ margin: 0 }}>
            Remembered it? <Link to="/login">Sign in</Link>
          </p>
        </form>
      )}
    </div>
  );
}
