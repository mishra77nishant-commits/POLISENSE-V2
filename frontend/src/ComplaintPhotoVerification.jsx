import { useState } from "react";

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || "https://polisense-v2-1.onrender.com";

export default function ComplaintPhotoVerification({
  file,
  category,
  description,
  location,
  onVerificationComplete,
}) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");

  const verifyPhoto = async () => {
    if (!file) {
      setError("Please upload a complaint photograph first.");
      return;
    }

    if (!file.type.startsWith("image/")) {
      setError("AI verification supports JPG, PNG and WEBP images only.");
      return;
    }

    if (!category || !description.trim() || !location.trim()) {
      setError("Please complete the complaint details first.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    onVerificationComplete?.(null);

    try {
      const formData = new FormData();

      formData.append("category", category);
      formData.append("description", description);
      formData.append("location", location);
      formData.append("photo", file);

      const response = await fetch(
        `${API_BASE_URL}/api/complaints/verify-photo`,
        {
          method: "POST",
          body: formData,
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Photo verification failed. Please try again."
        );
      }

      const verification = data.verification || data;

      setResult(verification);
      onVerificationComplete?.(verification);

    } catch (err) {
      setError(
        err.message || "Unable to connect to the verification server."
      );
    } finally {
      setLoading(false);
    }
  };

  const decision = result?.decision;

  const statusStyles = {
    verified: {
      background: "#DCFCE7",
      color: "#166534",
      title: "Photo Verified",
    },
    rejected: {
      background: "#FEE2E2",
      color: "#991B1B",
      title: "Photo Rejected",
    },
    manual_review: {
      background: "#FEF3C7",
      color: "#92400E",
      title: "Manual Review Required",
    },
  };

  const status = statusStyles[decision];

  return (
    <div
      className="rounded-xl p-5 mt-4"
      style={{
        background: "#F8FAFC",
        border: "1px solid #CBD5E1",
      }}
    >
      <div className="flex items-center justify-between gap-3 mb-3">
        <div>
          <h3 className="font-semibold text-sm text-slate-800">
            AI Photo Verification
          </h3>

          <p className="text-xs text-slate-500 mt-1">
            Gemini AI will check whether your photo supports your complaint.
          </p>
        </div>

        <span className="text-xl">AI</span>
      </div>

      <button
        type="button"
        onClick={verifyPhoto}
        disabled={loading || !file}
        className="w-full rounded-lg py-3 px-4 font-semibold text-sm text-white disabled:opacity-50"
        style={{
          background: "#138808",
          cursor: loading || !file ? "not-allowed" : "pointer",
        }}
      >
        {loading ? "Analysing Photograph..." : "Verify Photo with AI"}
      </button>

      {loading && (
        <div className="mt-4 text-center text-sm text-slate-600">
          Gemini AI is analysing your photograph. Please wait...
        </div>
      )}

      {error && (
        <div
          role="alert"
          className="mt-4 rounded-lg p-3 text-sm"
          style={{
            background: "#FEE2E2",
            color: "#991B1B",
          }}
        >
          {error}
        </div>
      )}

      {result && status && (
        <div
          className="mt-4 rounded-lg p-4"
          style={{
            background: status.background,
            color: status.color,
          }}
        >
          <h4 className="font-bold text-sm">
            {status.title}
          </h4>

          <p className="text-sm mt-2">
            {result.message}
          </p>

          <div className="mt-3 space-y-2 text-xs">
            <p>
              <strong>Detected Issue:</strong>{" "}
              {result.detected_issue}
            </p>

            <p>
              <strong>AI Confidence:</strong>{" "}
              {typeof result.confidence === "number"
                ? `${(result.confidence * 100).toFixed(1)}%`
                : "Unavailable"}
            </p>

            <p>
              <strong>Image Quality:</strong>{" "}
              {result.image_quality}
            </p>

            <p>
              <strong>Location Verification:</strong>{" "}
              {result.location_verification === "verified"
                ? "Verified"
                : "Not independently verified"}
            </p>

            <p>
              <strong>AI Reason:</strong>{" "}
              {result.reason}
            </p>
          </div>

          {decision === "rejected" && (
            <p className="mt-3 font-semibold text-sm">
              Please upload a relevant photograph.
            </p>
          )}

          {decision === "manual_review" && (
            <p className="mt-3 text-sm">
              Your photograph needs additional human verification.
            </p>
          )}
        </div>
      )}
    </div>
  );
}