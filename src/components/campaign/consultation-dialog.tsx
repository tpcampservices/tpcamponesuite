import { useState, type FormEvent, type ReactNode } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { submitConsultationRequest } from "@/lib/campaign.functions";
import { consultationSchema, readUtm } from "@/lib/campaign.core";

type Plan = "pro" | "institutional";
type RequestType = "request_call" | "book_consultation" | "request_meeting" | "contact_team";
const TITLES: Record<RequestType, string> = { request_call: "Request a Call", book_consultation: "Book a Consultation", request_meeting: "Request a Meeting", contact_team: "Contact Our Team" };
const field = "w-full rounded-lg border border-input bg-surface px-3 py-2.5 text-sm outline-hidden focus:border-primary";

export function ConsultationDialog({ plan, requestType, children }: { plan: Plan; requestType: RequestType; children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const submit = useServerFn(submitConsultationRequest);
  const m = useMutation({ mutationFn: submit });

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);
    const f = new FormData(e.currentTarget);
    const g = (k: string) => String(f.get(k) ?? "");
    const parsed = consultationSchema.safeParse({
      fullName: g("fullName"), email: g("email"), phone: g("phone"), country: g("country"), company: g("company"),
      musicRole: g("musicRole"), planInterest: g("planInterest"), requestType, preferredContactMethod: g("preferredContactMethod"),
      meetingPreference: g("meetingPreference"), requirements: g("requirements"), utm: readUtm(window.location.search),
    });
    if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? "Please check the form."); return; }
    m.mutate({ data: parsed.data }, {
      onSuccess: (r) => { if (!r.ok) setError("We couldn't send your request just now. Please try again or use the contact page."); },
      onError: () => setError("We couldn't send your request just now. Please try again or use the contact page."),
    });
  }

  const done = m.data?.ok === true;
  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) { m.reset(); setError(null); } }}>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{TITLES[requestType]}</DialogTitle>
          <DialogDescription>Tell us about your organisation and we'll arrange a conversation about the right OneSuite package.</DialogDescription>
        </DialogHeader>
        {done ? (
          <div className="py-6 text-center" role="status">
            <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
            <p className="mt-4 text-lg font-semibold">Request received</p>
            <p className="mt-2 text-sm text-muted-foreground">Thank you. Our team will contact you using your preferred method.</p>
          </div>
        ) : (
          <form onSubmit={onSubmit} className="space-y-3" noValidate>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm">Full name *<input name="fullName" required maxLength={120} className={field} /></label>
              <label className="text-sm">Email *<input name="email" type="email" required maxLength={255} className={field} /></label>
              <label className="text-sm">Phone<input name="phone" maxLength={40} className={field} /></label>
              <label className="text-sm">Country<input name="country" maxLength={80} className={field} /></label>
              <label className="text-sm">Company or organisation<input name="company" maxLength={150} className={field} /></label>
              <label className="text-sm">Your role in music<input name="musicRole" maxLength={80} placeholder="e.g. Label manager" className={field} /></label>
              <label className="text-sm">Package of interest
                <select name="planInterest" defaultValue={plan} className={field}><option value="pro">Pro</option><option value="institutional">Institutional</option></select>
              </label>
              <label className="text-sm">Preferred contact method
                <select name="preferredContactMethod" defaultValue="email" className={field}><option value="email">Email</option><option value="phone">Phone</option><option value="whatsapp">WhatsApp</option><option value="video_call">Video call</option></select>
              </label>
            </div>
            <label className="block text-sm">Meeting preferences<input name="meetingPreference" maxLength={200} placeholder="Preferred days and times (AST)" className={field} /></label>
            <label className="block text-sm">Business requirements *<textarea name="requirements" required maxLength={2000} rows={4} className={field} /></label>
            {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
            <button type="submit" disabled={m.isPending} className="w-full rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-60">{m.isPending ? "Sending…" : "Send request"}</button>
            <p className="text-xs text-muted-foreground">We use these details only to respond to your request. See our <a href="/privacy" className="underline">Privacy Policy</a>.</p>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
