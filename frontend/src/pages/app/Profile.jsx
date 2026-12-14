import { useAuth } from "../../context/AuthContext";
import { User, Phone, Mail, MapPin, Briefcase, IdCard } from "lucide-react";

function Row({ icon: Icon, label, value }) {
  return (
    <div className="flex items-center gap-3 py-3 border-b border-surface-border last:border-0">
      <div className="w-9 h-9 rounded-lg bg-brand-50 flex items-center justify-center flex-shrink-0">
        <Icon size={16} className="text-brand-600" />
      </div>
      <div>
        <p className="text-xs text-ink-500">{label}</p>
        <p className="text-sm font-medium text-ink-900">{value || "—"}</p>
      </div>
    </div>
  );
}

export default function Profile() {
  const { asha } = useAuth();

  return (
    <div className="flex flex-col gap-6 max-w-xl">
      <div>
        <h1 className="font-display font-bold text-2xl text-ink-900">Profile</h1>
        <p className="text-ink-500 text-sm mt-1">Your ASHA worker details.</p>
      </div>

      <div className="rounded-xl2 border border-surface-border bg-white shadow-soft p-5 sm:p-6">
        <div className="flex items-center gap-4 mb-4 pb-4 border-b border-surface-border">
          <div className="w-14 h-14 rounded-full bg-brand-100 text-brand-700 flex items-center justify-center font-display font-bold text-xl">
            {asha?.name?.[0] || "A"}
          </div>
          <div>
            <p className="font-display font-semibold text-lg text-ink-900">{asha?.name || "ASHA Worker"}</p>
            <p className="text-sm text-ink-500">{asha?.asha_id}</p>
          </div>
        </div>

        <Row icon={IdCard} label="ASHA ID" value={asha?.asha_id} />
        <Row icon={Phone} label="Phone" value={asha?.phone} />
        <Row icon={Mail} label="Email" value={asha?.email} />
        <Row icon={MapPin} label="State / District" value={asha?.state && `${asha.state}, ${asha.district}`} />
        <Row icon={Briefcase} label="Assigned Area" value={asha?.assigned_area} />
      </div>
    </div>
  );
}
