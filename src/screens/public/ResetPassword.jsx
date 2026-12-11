import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { MdArrowBack, MdVisibility, MdVisibilityOff, MdCheckCircle } from "react-icons/md";
import { Button, IconButton, Loading, Notice, TextField } from "../../ui";
import { resetPassword, tokenFromResetLink, verifyResetToken } from "../../core/api/auth.api";
import { clearSession } from "../../core/session";
import { setSystemBars } from "../../core/native";
import { newPasswordProblem } from "../shared/ChangePassword";

/**
 * Reached from the reset email (the link opens the app when Android App
 * Links are set up — see README) or by pasting the link in by hand.
 */
export default function ResetPassword() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [token, setToken] = useState(() => tokenFromResetLink(params.get("token")));
  const [state, setState] = useState(token ? "checking" : "paste"); // paste | checking | ready | invalid | done
  const [pasted, setPasted] = useState("");
  const [email, setEmail] = useState("");
  const [form, setForm] = useState({ next: "", confirm: "" });
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    setSystemBars({ onDark: true });
  }, []);

  // Don't keep the token in the in-app history.
  useEffect(() => {
    if (params.has("token")) navigate("/reset-password", { replace: true });
  }, [params, navigate]);

  useEffect(() => {
    if (!token) return undefined;
    let cancelled = false;
    setState("checking");
    verifyResetToken(token)
      .then((r) => {
        if (cancelled) return;
        setEmail(r.email || "");
        setState("ready");
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err.status === 400 ? null : err.message);
        setState("invalid");
      });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const usePasted = (e) => {
    e.preventDefault();
    const t = tokenFromResetLink(pasted);
    if (!t) {
      setError("That doesn't look like a Fixer reset link. Copy the whole link from the email.");
      return;
    }
    setError(null);
    setToken(t);
  };

  const set = (k) => (e) => {
    setForm((f) => ({ ...f, [k]: e.target.value }));
    setError(null);
  };

  const submit = async (e) => {
    e.preventDefault();
    const problem = newPasswordProblem(form);
    if (problem) {
      setError(problem);
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await resetPassword({ token, password: form.next });
      await clearSession(); // every session ended, including this phone's
      setState("done");
    } catch (err) {
      if (err.code === "INVALID_LINK") setState("invalid");
      else setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const titles = {
    paste: ["Reset password", "Paste the link from your reset email."],
    checking: ["Reset password", "Checking your link…"],
    ready: ["Choose a new password", email ? `For ${email}` : "Use 8 to 72 characters."],
    invalid: ["This link doesn't work", "It may have expired or already been used."],
    done: ["Password reset", "You've been signed out on every device."],
  };
  const [title, subtitle] = titles[state];
  const type = show ? "text" : "password";

  return (
    <div className="screen">
      <div className="auth-top">
        <IconButton icon={<MdArrowBack />} label="Back" onClick={() => navigate("/login", { replace: true })} />
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>

      {state === "checking" && (
        <div className="auth-sheet">
          <Loading label="Checking your link…" />
        </div>
      )}

      {state === "paste" && (
        <form className="auth-sheet" onSubmit={usePasted} noValidate>
          <TextField
            label="Reset link"
            value={pasted}
            onChange={(e) => {
              setPasted(e.target.value);
              setError(null);
            }}
            supporting="Starts with https://fixerng.app/reset-password"
            autoComplete="off"
            autoCapitalize="off"
            spellCheck={false}
          />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" block>
            Continue
          </Button>
          <p className="center muted" style={{ margin: 0 }}>
            No email? <Link to="/forgot-password">Send a new link</Link>
          </p>
        </form>
      )}

      {state === "invalid" && (
        <div className="auth-sheet" role="alert">
          <p className="muted" style={{ margin: 0 }}>
            {error ||
              "Reset links expire after 30 minutes and work once. If you asked for more than one, only the newest works."}
          </p>
          <Button size="lg" block onClick={() => navigate("/forgot-password", { replace: true })}>
            Send me a new link
          </Button>
        </div>
      )}

      {state === "done" && (
        <div className="auth-sheet" role="status">
          <div className="reset-sent">
            <MdCheckCircle aria-hidden="true" />
            <p>Your password has been changed. Sign in with your new password.</p>
          </div>
          <Button size="lg" block onClick={() => navigate("/login", { replace: true })}>
            Sign in
          </Button>
        </div>
      )}

      {state === "ready" && (
        <form className="auth-sheet" onSubmit={submit} noValidate>
          <TextField
            label="New password"
            type={type}
            autoComplete="new-password"
            value={form.next}
            onChange={set("next")}
            supporting={`8 to 72 characters${form.next ? ` (${form.next.length} so far)` : ""}`}
            trailing={<IconButton icon={show ? <MdVisibilityOff /> : <MdVisibility />} label={show ? "Hide passwords" : "Show passwords"} onClick={() => setShow(!show)} />}
          />
          <TextField label="Confirm new password" type={type} autoComplete="new-password" value={form.confirm} onChange={set("confirm")} />
          {error && <Notice tone="error">{error}</Notice>}
          <Button type="submit" size="lg" block loading={busy}>
            Reset password
          </Button>
        </form>
      )}
    </div>
  );
}
