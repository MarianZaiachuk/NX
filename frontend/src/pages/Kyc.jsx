import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Clock } from "lucide-react";
import Layout from "../components/Layout";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { request } from "../lib/api";

export default function Kyc() {
  const { user, fetchUser } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();

  const [citizenship, setCitizenship] = useState("");
  const [fullName, setFullName] = useState("");
  const [documentNumber, setDocumentNumber] = useState("");
  const [photos, setPhotos] = useState({ front: "", back: "", selfie: "" });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const handlePhotoUpload = (e, key) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      setPhotos((prev) => ({ ...prev, [key]: String(reader.result || "") }));
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!photos.front || !photos.back || !photos.selfie) {
      setError("Please attach all 3 verification images.");
      return;
    }
    setBusy(true);
    setError("");
    try {
      await request("/api/session/kyc", {
        method: "POST",
        body: JSON.stringify({
          citizenship,
          full_name: fullName,
          document_number: documentNumber,
          front_image: photos.front,
          back_image: photos.back,
          selfie_image: photos.selfie,
        }),
      });
      await fetchUser();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Layout>
      <div className="space-y-6 max-w-2xl">
        <button
          type="button"
          onClick={() => navigate("/app/account")}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-app-muted hover:text-app-text"
        >
          <ArrowLeft size={14} />
          <span>{t.actions.back}</span>
        </button>

        <section className="bg-app-panel border border-app-border/10 rounded-3xl p-6 sm:p-8 shadow-subtle space-y-5">
          <h1 className="text-xl font-semibold text-app-text">{t.account.kycLabel}</h1>

          {user?.status === "Verified" ? (
            <div className="py-8 text-center space-y-3">
              <CheckCircle2 size={44} className="mx-auto text-nx-gain" />
              <div className="text-base font-semibold text-app-text">{t.account.kycVerified}</div>
              <p className="text-xs text-app-muted">
                All spot market orders, simulator runs, and withdrawal requests are unlocked.
              </p>
            </div>
          ) : user?.status === "Pending" ? (
            <div className="py-8 text-center space-y-3">
              <Clock size={44} className="mx-auto text-nx-warning" />
              <div className="text-base font-semibold text-app-text">{t.account.kycPending}</div>
              <p className="text-xs text-app-muted">
                Your verification packet is queued for review.
              </p>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <div className="p-3 rounded-xl bg-nx-loss/10 border border-nx-loss/20 text-nx-loss text-xs">
                  {error}
                </div>
              )}

              <div>
                <label className="block text-xs text-app-muted mb-1">Citizenship</label>
                <input
                  type="text"
                  value={citizenship}
                  onChange={(e) => setCitizenship(e.target.value)}
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text"
                  required
                />
              </div>

              <div>
                <label className="block text-xs text-app-muted mb-1">Full Legal Name</label>
                <input
                  type="text"
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text"
                  required
                />
              </div>

              <div>
                <label className="block text-xs text-app-muted mb-1">Document Number</label>
                <input
                  type="text"
                  value={documentNumber}
                  onChange={(e) => setDocumentNumber(e.target.value)}
                  className="w-full bg-app-surface border border-app-border/10 rounded-xl px-3.5 py-2.5 text-sm text-app-text"
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { key: "front", label: "Front ID" },
                  { key: "back", label: "Back ID" },
                  { key: "selfie", label: "Selfie" },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="p-4 rounded-2xl bg-app-surface border border-app-border/10 text-center text-xs cursor-pointer hover:bg-app-surfaceAlt"
                  >
                    <div className="font-semibold text-app-text mb-1">{item.label}</div>
                    <div className="text-app-muted">
                      {photos[item.key] ? "Attached" : "Upload"}
                    </div>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handlePhotoUpload(e, item.key)}
                      className="hidden"
                    />
                  </label>
                ))}
              </div>

              <button
                type="submit"
                disabled={busy}
                className="w-full bg-nx-blue text-white font-semibold py-3 rounded-xl text-sm hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "..." : "Submit KYC"}
              </button>
            </form>
          )}
        </section>
      </div>
    </Layout>
  );
}
