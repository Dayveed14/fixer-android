import { useCallback, useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { MdArrowBack, MdVideocam, MdSchedule, MdBlock } from "react-icons/md";
import { LiveKitRoom, PreJoin, VideoConference } from "@livekit/components-react";
import "@livekit/components-styles";
import { Button, IconButton } from "../../ui";
import { getVideoCallToken } from "../../core/api/video.api";
import { getStoredUser } from "../../core/session";
import { useGoBack } from "../../core/nav";
import { setSystemBars } from "../../core/native";
import "./VideoCall.css";

// Where "back" goes if there's no history (e.g. opened from a link).
const fallbackFor = (role, bookingId) =>
  ({ technician: "/t/calls", admin: "/a/bookings" })[role] || `/c/appointments/${bookingId}`;

const MEDIA_HELP =
  "Fixer couldn't use your camera or microphone. Allow them when Android asks (or in Settings → Apps → Fixer → Permissions), close other apps using the camera, then try again.";

const RETRY_CODES = ["TOO_EARLY", "NETWORK_ERROR", "TIMEOUT", null, undefined];

/**
 * In-app video call (LiveKit). Same flow as the website's /call page:
 * check → camera/mic check → call → left (rejoin / done).
 * Android asks for camera and microphone permission the first time.
 */
export default function VideoCall() {
  const { bookingId } = useParams();
  const goBack = useGoBack();
  const role = getStoredUser()?.role || "user";
  const leave = () => goBack(fallbackFor(role, bookingId));

  const [step, setStep] = useState("check"); // check | lobby | joining | call | left | problem
  const [pass, setPass] = useState(null);
  const [problem, setProblem] = useState(null);
  const [choices, setChoices] = useState(null);

  useEffect(() => {
    setSystemBars({ onDark: true });
  }, []);

  const check = useCallback(async () => {
    setStep("check");
    setProblem(null);
    try {
      setPass(await getVideoCallToken(bookingId));
      setStep("lobby");
    } catch (err) {
      setProblem({ message: err.message, code: err.code || (err.status === 404 ? "NOT_FOUND" : null) });
      setStep("problem");
    }
  }, [bookingId]);

  useEffect(() => {
    check();
  }, [check]);

  const join = async (values) => {
    setChoices(values);
    setStep("joining");
    try {
      setPass(await getVideoCallToken(bookingId)); // fresh pass
      setStep("call");
    } catch (err) {
      setProblem({ message: err.message, code: err.code });
      setStep("problem");
    }
  };

  const inCall = step === "call";

  return (
    <div className={`call-screen${inCall ? " call-screen--live" : ""}`} data-lk-theme="default">
      {!inCall && (
        <header className="call-screen__bar">
          <IconButton icon={<MdArrowBack />} label="Back" onClick={leave} />
          <div className="call-screen__title">
            <h1>Video call</h1>
            {pass?.booking_reference && <p>{pass.booking_reference}</p>}
          </div>
        </header>
      )}

      <main className="call-screen__body">
        {step === "check" && (
          <p className="call-screen__note" role="status">
            Checking your call…
          </p>
        )}

        {step === "problem" && (
          <div className="call-card" role="alert">
            {problem?.code === "TOO_EARLY" ? <MdSchedule aria-hidden="true" /> : <MdBlock aria-hidden="true" />}
            <h2>{problem?.code === "TOO_EARLY" ? "It's not time yet" : "You can't join this call"}</h2>
            <p>{problem?.message}</p>
            <div className="call-card__actions">
              {RETRY_CODES.includes(problem?.code) && (
                <Button size="lg" block onClick={check}>
                  Check again
                </Button>
              )}
              <Button variant="text" block onClick={leave}>
                Go back
              </Button>
            </div>
          </div>
        )}

        {(step === "lobby" || step === "joining") && pass && (
          <div className="call-lobby">
            <p className="call-screen__note">
              {pass.name ? `Joining as ${pass.name}. ` : ""}
              {role === "user" ? "Your technician will join you." : "Check your camera and microphone, then join."}
            </p>
            <PreJoin
              defaults={{ username: pass.name, videoEnabled: true, audioEnabled: true }}
              joinLabel={step === "joining" ? "Joining…" : "Join call"}
              micLabel="Microphone"
              camLabel="Camera"
              onSubmit={join}
              onError={() => setProblem({ message: MEDIA_HELP, code: "MEDIA" })}
            />
            {problem?.code === "MEDIA" && (
              <p className="call-screen__warn" role="alert">
                {problem.message}
              </p>
            )}
          </div>
        )}

        {inCall && pass && (
          <LiveKitRoom
            className="call-screen__room"
            serverUrl={pass.url}
            token={pass.token}
            connect
            video={choices?.videoEnabled ? { deviceId: choices.videoDeviceId || undefined } : false}
            audio={choices?.audioEnabled ? { deviceId: choices.audioDeviceId || undefined } : false}
            onDisconnected={() => setStep("left")}
            onMediaDeviceFailure={() => setProblem({ message: MEDIA_HELP, code: "MEDIA" })}
            onError={(err) => {
              setProblem({ message: err?.message || "The call dropped. Check your connection and rejoin.", code: "DROPPED" });
              setStep("left");
            }}>
            <VideoConference />
          </LiveKitRoom>
        )}

        {step === "left" && (
          <div className="call-card" role="status">
            <MdVideocam aria-hidden="true" />
            <h2>You've left the call</h2>
            {problem?.code === "DROPPED" && <p>{problem.message}</p>}
            <div className="call-card__actions">
              <Button size="lg" block onClick={check}>
                Rejoin
              </Button>
              <Button variant="text" block onClick={leave}>
                Done
              </Button>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
